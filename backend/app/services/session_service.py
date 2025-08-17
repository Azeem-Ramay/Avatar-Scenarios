from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, update, delete
from sqlalchemy.orm import selectinload
from typing import List, Optional
from datetime import datetime
import logging

from ..models.models import Session as SessionModel, Turn, Persona, Scenario
from ..schemas.schemas import SessionCreate, SessionUpdate, SessionResponse, TurnResponse

logger = logging.getLogger(__name__)

class SessionService:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def create_session(self, session_data: SessionCreate) -> SessionResponse:
        """Create a new session"""
        try:
            # Get persona and scenario with proper error handling
            result = await self.db.execute(select(Persona).where(Persona.id == session_data.persona_id))
            persona = result.scalar_one_or_none()
            if not persona:
                raise ValueError(f"Persona not found with ID: {session_data.persona_id}")

            result = await self.db.execute(select(Scenario).where(Scenario.id == session_data.scenario_id))
            scenario = result.scalar_one_or_none()
            if not scenario:
                raise ValueError(f"Scenario not found with ID: {session_data.scenario_id}")

            # Determine initial state from scenario with robust fallback
            initial_state = self._get_initial_state(scenario)
            
            # Create session
            session = SessionModel(
                persona_id=session_data.persona_id,
                scenario_id=session_data.scenario_id,
                current_state=initial_state,
                status="active",
                session_metadata=session_data.session_metadata or {},
                created_at=datetime.utcnow(),
                updated_at=datetime.utcnow()
            )

            self.db.add(session)
            await self.db.commit()
            await self.db.refresh(session)

            logger.info(f"Created session {session.id} with initial state: {initial_state}")
            return self._to_response(session)

        except Exception as e:
            await self.db.rollback()
            logger.error(f"Failed to create session: {e}")
            raise

    def _get_initial_state(self, scenario) -> str:
        """Get initial state from scenario with multiple fallback strategies"""
        try:
            # Strategy 1: Check for explicit initial_state field
            if hasattr(scenario, 'initial_state') and scenario.initial_state:
                return scenario.initial_state
            
            # Strategy 2: Check for states dictionary
            if hasattr(scenario, 'states') and scenario.states:
                if isinstance(scenario.states, dict):
                    # Use first key as initial state
                    first_state = list(scenario.states.keys())[0]
                    logger.info(f"Using first state as initial: {first_state}")
                    return first_state
                elif isinstance(scenario.states, list) and scenario.states:
                    # Use first state from list
                    first_state = scenario.states[0]
                    if isinstance(first_state, dict) and 'id' in first_state:
                        return first_state['id']
                    elif isinstance(first_state, str):
                        return first_state
            
            # Strategy 3: Default fallback
            logger.warning(f"No initial state found for scenario {scenario.id}, using default")
            return "initial"
            
        except Exception as e:
            logger.error(f"Error determining initial state: {e}")
            return "initial"

    async def get_session(self, session_id: str) -> Optional[SessionResponse]:
        """Get a session by ID with proper error handling"""
        try:
            result = await self.db.execute(
                select(SessionModel)
                .options(selectinload(SessionModel.persona), selectinload(SessionModel.scenario))
                .where(SessionModel.id == session_id)
            )
            session = result.scalar_one_or_none()
            if not session:
                logger.warning(f"Session not found: {session_id}")
                return None

            return self._to_response(session)

        except Exception as e:
            logger.error(f"Failed to get session {session_id}: {e}")
            raise

    async def get_sessions(self, status: Optional[str] = None) -> List[SessionResponse]:
        """Get all sessions with optional status filter"""
        try:
            query = select(SessionModel).options(
                selectinload(SessionModel.persona), 
                selectinload(SessionModel.scenario)
            )
            
            if status:
                query = query.where(SessionModel.status == status)

            query = query.order_by(SessionModel.created_at.desc())
            result = await self.db.execute(query)
            sessions = result.scalars().all()
            
            logger.info(f"Retrieved {len(sessions)} sessions")
            return [self._to_response(session) for session in sessions]

        except Exception as e:
            logger.error(f"Failed to get sessions: {e}")
            raise

    async def update_session(self, session_id: str, session_data: SessionUpdate) -> SessionResponse:
        """Update a session with validation"""
        try:
            result = await self.db.execute(select(SessionModel).where(SessionModel.id == session_id))
            session = result.scalar_one_or_none()
            if not session:
                raise ValueError(f"Session not found: {session_id}")

            # Update fields safely
            update_data = session_data.dict(exclude_unset=True)
            for field, value in update_data.items():
                if hasattr(session, field):
                    setattr(session, field, value)
                else:
                    logger.warning(f"Attempted to update non-existent field: {field}")

            session.updated_at = datetime.utcnow()
            await self.db.commit()
            await self.db.refresh(session)

            logger.info(f"Updated session {session_id}")
            return self._to_response(session)

        except Exception as e:
            await self.db.rollback()
            logger.error(f"Failed to update session {session_id}: {e}")
            raise

    async def delete_session(self, session_id: str) -> bool:
        """Delete a session with cleanup"""
        try:
            result = await self.db.execute(select(SessionModel).where(SessionModel.id == session_id))
            session = result.scalar_one_or_none()
            if not session:
                raise ValueError(f"Session not found: {session_id}")

            # Delete associated turns first
            await self.db.execute(delete(Turn).where(Turn.session_id == session_id))

            # Delete session
            await self.db.delete(session)
            await self.db.commit()

            logger.info(f"Deleted session {session_id}")
            return True

        except Exception as e:
            await self.db.rollback()
            logger.error(f"Failed to delete session {session_id}: {e}")
            raise

    async def pause_session(self, session_id: str) -> bool:
        """Pause an active session"""
        try:
            result = await self.db.execute(select(SessionModel).where(SessionModel.id == session_id))
            session = result.scalar_one_or_none()
            if not session:
                raise ValueError(f"Session not found: {session_id}")

            if session.status != "active":
                raise ValueError(f"Cannot pause session in {session.status} status")

            session.status = "paused"
            session.updated_at = datetime.utcnow()
            await self.db.commit()

            logger.info(f"Paused session {session_id}")
            return True

        except Exception as e:
            await self.db.rollback()
            logger.error(f"Failed to pause session {session_id}: {e}")
            raise

    async def resume_session(self, session_id: str) -> bool:
        """Resume a paused session"""
        try:
            result = await self.db.execute(select(SessionModel).where(SessionModel.id == session_id))
            session = result.scalar_one_or_none()
            if not session:
                raise ValueError(f"Session not found: {session_id}")

            if session.status != "paused":
                raise ValueError(f"Cannot resume session in {session.status} status")

            session.status = "active"
            session.updated_at = datetime.utcnow()
            await self.db.commit()

            logger.info(f"Resumed session {session_id}")
            return True

        except Exception as e:
            await self.db.rollback()
            logger.error(f"Failed to resume session {session_id}: {e}")
            raise

    async def complete_session(self, session_id: str) -> bool:
        """Complete a session"""
        try:
            result = await self.db.execute(select(SessionModel).where(SessionModel.id == session_id))
            session = result.scalar_one_or_none()
            if not session:
                raise ValueError(f"Session not found: {session_id}")

            if session.status == "completed":
                raise ValueError("Session is already completed")

            session.status = "completed"
            session.updated_at = datetime.utcnow()
            await self.db.commit()

            logger.info(f"Completed session {session_id}")
            return True

        except Exception as e:
            await self.db.rollback()
            logger.error(f"Failed to complete session {session_id}: {e}")
            raise

    async def get_session_turns(self, session_id: str) -> List[TurnResponse]:
        """Get all turns for a session"""
        try:
            result = await self.db.execute(
                select(Turn).where(Turn.session_id == session_id).order_by(Turn.turn_number)
            )
            turns = result.scalars().all()
            logger.info(f"Retrieved {len(turns)} turns for session {session_id}")
            return [self._turn_to_response(turn) for turn in turns]

        except Exception as e:
            logger.error(f"Failed to get turns for session {session_id}: {e}")
            raise

    def _to_response(self, session: SessionModel) -> SessionResponse:
        """Convert session model to response schema with safe attribute access"""
        try:
            return SessionResponse(
                id=session.id,
                persona_id=session.persona_id,
                scenario_id=session.scenario_id,
                current_state=session.current_state,
                status=session.status,
                session_metadata=session.session_metadata or {},
                created_at=session.created_at,
                updated_at=session.updated_at,
                persona=getattr(session, 'persona', None),
                scenario=getattr(session, 'scenario', None)
            )
        except Exception as e:
            logger.error(f"Error converting session to response: {e}")
            # Return minimal response if conversion fails
            return SessionResponse(
                id=session.id,
                persona_id=session.persona_id,
                scenario_id=session.scenario_id,
                current_state=session.current_state,
                status=session.status,
                session_metadata=session.session_metadata or {},
                created_at=session.created_at,
                updated_at=session.updated_at,
                persona=None,
                scenario=None
            )

    def _turn_to_response(self, turn: Turn) -> TurnResponse:
        """Convert turn model to response schema"""
        try:
            return TurnResponse(
                id=turn.id,
                session_id=turn.session_id,
                turn_number=turn.turn_number,
                user_input=turn.user_input,
                ai_response=turn.ai_response,
                state_before=turn.state_before,
                state_after=turn.state_after,
                transition_condition=turn.transition_condition,
                tokens_used=turn.tokens_used,
                latency_ms=turn.latency_ms,
                memory_hits=turn.memory_hits,
                created_at=turn.created_at
            )
        except Exception as e:
            logger.error(f"Error converting turn to response: {e}")
            raise
