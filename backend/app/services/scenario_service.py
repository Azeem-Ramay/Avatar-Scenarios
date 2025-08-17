import logging
from typing import List, Dict, Any, Optional, Tuple, Union
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, update, func
from sqlalchemy.orm import selectinload
from datetime import datetime
import json
import time

from app.models.models import Scenario, Session, Turn, Persona
from app.schemas.schemas import (
    ScenarioCreate, ScenarioUpdate, ScenarioResponse,
    SessionCreate, SessionUpdate, SessionResponse,
    TurnCreate, TurnResponse, InteractionResponse
)
from app.services.llm_service import LLMService
from app.services.memory_service import MemoryService

logger = logging.getLogger(__name__)


class ScenarioService:
    """
    Service for managing scenarios and processing interactions
    """
    
    def __init__(self, llm_service: LLMService, memory_service: MemoryService):
        self.llm_service = llm_service
        self.memory_service = memory_service
        self._session_cache = {}  # Simple in-memory cache for session data
        self._cache_ttl = 300  # Cache TTL in seconds (5 minutes)
    
    async def create_scenario(
        self, 
        db: AsyncSession, 
        scenario_data: ScenarioCreate
    ) -> ScenarioResponse:
        """Create a new scenario with state machine definition"""
        try:
            # Validate state machine structure
            validation_result = self._validate_state_machine(scenario_data.states)
            if not validation_result["valid"]:
                raise ValueError(f"Invalid state machine: {validation_result['error']}")
            
            # Create scenario
            scenario = Scenario(
                name=scenario_data.name,
                description=scenario_data.description,
                states=scenario_data.states,
                persona_influences=scenario_data.persona_influences
            )
            
            db.add(scenario)
            await db.commit()
            await db.refresh(scenario)
            
            logger.info(f"Created scenario: {scenario.name} with {len(scenario.states)} states")
            return ScenarioResponse.from_orm(scenario)
            
        except Exception as e:
            logger.error(f"Failed to create scenario: {e}")
            await db.rollback()
            raise
    
    def _validate_state_machine(self, states: Union[List[Dict[str, Any]], Dict[str, Any]]) -> Dict[str, Any]:
        """Validate the state machine structure"""
        try:
            if isinstance(states, dict):
                # Simple dictionary format - just check it's not empty
                if not states:
                    return {"valid": False, "error": "States dictionary cannot be empty"}
                return {"valid": True, "error": None}
            
            elif isinstance(states, list):
                # Complex list format - validate each state
                if not states:
                    return {"valid": False, "error": "At least one state is required"}
                
                # Check for required fields
                state_ids = set()
                for state in states:
                    if not state.get("id"):
                        return {"valid": False, "error": "All states must have an ID"}
                    
                    if state["id"] in state_ids:
                        return {"valid": False, "error": f"Duplicate state ID: {state['id']}"}
                    
                    state_ids.add(state["id"])
                    
                    if not state.get("name"):
                        return {"valid": False, "error": f"State {state['id']} must have a name"}
                    
                    if not state.get("description"):
                        return {"valid": False, "error": f"State {state['id']} must have a description"}
                    
                    # Validate transitions
                    for transition in state.get("transitions", []):
                        if not transition.get("to"):
                            return {"valid": False, "error": f"State {state['id']} has invalid transition"}
                        
                        if transition["to"] not in state_ids:
                            return {"valid": False, "error": f"State {state['id']} transitions to non-existent state: {transition['to']}"}
                        
                        if not transition.get("condition"):
                            return {"valid": False, "error": f"State {state['id']} transition missing condition"}
                        
                        probability = transition.get("probability", 1.0)
                        if not (0.0 <= probability <= 1.0):
                            return {"valid": False, "error": f"State {state['id']} transition probability must be between 0 and 1"}
                
                return {"valid": True, "error": None}
            else:
                return {"valid": False, "error": "States must be either a list or dictionary"}
                
        except Exception as e:
            return {"valid": False, "error": f"Validation error: {str(e)}"}
    
    async def get_scenario(self, db: AsyncSession, scenario_id: str) -> Optional[ScenarioResponse]:
        """Get a scenario by ID"""
        try:
            stmt = select(Scenario).where(Scenario.id == scenario_id)
            result = await db.execute(stmt)
            scenario = result.scalar_one_or_none()
            
            if scenario is None:
                return None
            
            return ScenarioResponse.from_orm(scenario)
            
        except Exception as e:
            logger.error(f"Failed to get scenario: {e}")
            return None
    
    async def list_scenarios(self, db: AsyncSession) -> List[ScenarioResponse]:
        """List all available scenarios"""
        try:
            stmt = select(Scenario).order_by(Scenario.created_at.desc())
            result = await db.execute(stmt)
            scenarios = result.scalars().all()
            
            return [ScenarioResponse.from_orm(scenario) for scenario in scenarios]
            
        except Exception as e:
            logger.error(f"Failed to list scenarios: {e}")
            return []
    
    async def update_scenario(
        self,
        db: AsyncSession,
        scenario_id: str,
        updates: ScenarioUpdate
    ) -> Optional[ScenarioResponse]:
        """Update an existing scenario"""
        try:
            stmt = select(Scenario).where(Scenario.id == scenario_id)
            result = await db.execute(stmt)
            scenario = result.scalar_one_or_none()
            
            if scenario is None:
                return None
            
            # Update fields
            update_data = updates.dict(exclude_unset=True)
            
            # Validate state machine if states are being updated
            if "states" in update_data:
                validation_result = self._validate_state_machine(update_data["states"])
                if not validation_result["valid"]:
                    raise ValueError(f"Invalid state machine: {validation_result['error']}")
            
            for field, value in update_data.items():
                setattr(scenario, field, value)
            
            scenario.updated_at = datetime.now()
            await db.commit()
            await db.refresh(scenario)
            
            logger.info(f"Updated scenario: {scenario.name}")
            return ScenarioResponse.from_orm(scenario)
            
        except Exception as e:
            logger.error(f"Failed to update scenario: {e}")
            await db.rollback()
            return None
    
    async def delete_scenario(self, db: AsyncSession, scenario_id: str) -> bool:
        """Delete a scenario"""
        try:
            # Check if scenario is being used in any sessions
            stmt = select(Session).where(Session.scenario_id == scenario_id)
            result = await db.execute(stmt)
            active_sessions = result.scalars().all()
            
            if active_sessions:
                raise ValueError(f"Cannot delete scenario {scenario_id}: {len(active_sessions)} active sessions")
            
            stmt = select(Scenario).where(Scenario.id == scenario_id)
            result = await db.execute(stmt)
            scenario = result.scalar_one_or_none()
            
            if scenario is None:
                return False
            
            await db.delete(scenario)
            await db.commit()
            
            logger.info(f"Deleted scenario: {scenario.name}")
            return True
            
        except Exception as e:
            logger.error(f"Failed to delete scenario: {e}")
            await db.rollback()
            return False
    
    async def create_session(
        self,
        db: AsyncSession,
        session_data: SessionCreate
    ) -> SessionResponse:
        """Create a new session for a persona and scenario"""
        try:
            # Validate that persona and scenario exist
            persona_stmt = select(Persona).where(Persona.id == session_data.persona_id)
            persona_result = await db.execute(persona_stmt)
            persona = persona_result.scalar_one_or_none()
            
            if persona is None:
                raise ValueError(f"Persona not found: {session_data.persona_id}")
            
            scenario_stmt = select(Scenario).where(Scenario.id == session_data.scenario_id)
            scenario_result = await db.execute(scenario_stmt)
            scenario = scenario_result.scalar_one_or_none()
            
            if scenario is None:
                raise ValueError(f"Scenario not found: {session_data.scenario_id}")
            
            # Validate initial state
            if session_data.current_state not in [s["id"] for s in scenario.states]:
                raise ValueError(f"Invalid initial state: {session_data.current_state}")
            
            # Create session
            session = Session(
                persona_id=session_data.persona_id,
                scenario_id=session_data.scenario_id,
                current_state=session_data.current_state,
                status=session_data.status,
                session_metadata=session_data.session_metadata
            )
            
            db.add(session)
            await db.commit()
            await db.refresh(session)
            
            # Load relationships for response
            session.persona = persona
            session.scenario = scenario
            
            logger.info(f"Created session {session.id} for persona {persona.name} in scenario {scenario.name}")
            return SessionResponse.from_orm(session)
            
        except Exception as e:
            logger.error(f"Failed to create session: {e}")
            await db.rollback()
            raise
    
    async def get_session(
        self,
        db: AsyncSession,
        session_id: str
    ) -> Optional[SessionResponse]:
        """Get a session by ID with full details"""
        try:
            stmt = (
                select(Session)
                .options(selectinload(Session.persona), selectinload(Session.scenario))
                .where(Session.id == session_id)
            )
            result = await db.execute(stmt)
            session = result.scalar_one_or_none()
            
            if session is None:
                logger.error(f"Session not found in database: {session_id}")
                return None
            
            logger.info(f"Loaded session: {session.id}")
            logger.info(f"Session persona: {session.persona.name if session.persona else 'None'}")
            logger.info(f"Session scenario: {session.scenario.name if session.scenario else 'None'}")
            logger.info(f"Session current_state: {session.current_state}")
            
            # Check if relationships are loaded
            if not session.persona:
                logger.error(f"Persona relationship not loaded for session {session_id}")
                return None
            
            if not session.scenario:
                logger.error(f"Scenario relationship not loaded for session {session_id}")
                return None
            
            return SessionResponse.from_orm(session)
            
        except Exception as e:
            logger.error(f"Failed to get session: {e}")
            return None
    
    async def update_session(
        self,
        db: AsyncSession,
        session_id: str,
        updates: SessionUpdate
    ) -> Optional[SessionResponse]:
        """Update an existing session"""
        try:
            stmt = select(Session).where(Session.id == session_id)
            result = await db.execute(stmt)
            session = result.scalar_one_or_none()
            
            if session is None:
                return None
            
            # Update fields
            update_data = updates.dict(exclude_unset=True)
            
            # Validate state if being updated
            if "current_state" in update_data:
                scenario_stmt = select(Scenario).where(Scenario.id == session.scenario_id)
                scenario_result = await db.execute(scenario_stmt)
                scenario = scenario_result.scalar_one_or_none()
                
                if scenario and update_data["current_state"] not in [s["id"] for s in scenario.states]:
                    raise ValueError(f"Invalid state: {update_data['current_state']}")
            
            for field, value in update_data.items():
                setattr(session, field, value)
            
            session.updated_at = datetime.now()
            await db.commit()
            await db.refresh(session)
            
            logger.info(f"Updated session {session_id}")
            return SessionResponse.from_orm(session)
            
        except Exception as e:
            logger.error(f"Failed to update session: {e}")
            await db.rollback()
            return None
    
    async def process_interaction(
        self, 
        session_id: str, 
        user_input: str, 
        db: AsyncSession
    ) -> InteractionResponse:
        """Process user interaction with comprehensive logging and performance optimization"""
        start_time = time.time()
        
        try:
            # Get session with persona and scenario (optimized query)
            session = await self._get_session_with_context(db, session_id)
            if not session:
                raise ValueError(f"Session {session_id} not found")
            
            # Get current state information
            current_state = session.current_state
            scenario = session.scenario
            persona = session.persona
            
            # Log interaction start
            logger.info(
                f"INTERACTION_START | Session: {session_id} | "
                f"Persona: {persona.name} | Scenario: {scenario.name} | "
                f"Current State: {current_state} | User Input: {user_input[:100]}..."
            )
            
            # Optimized memory search with reduced limit for faster response
            memory_hits = await self.memory_service.search_memories(
                db, user_input, persona.id, session_id, limit=5, threshold=0.5
            )
            
            # Log memory search results
            logger.info(
                f"MEMORY_SEARCH | Query: {user_input[:50]}... | "
                f"Found {len(memory_hits)} relevant memories"
            )
            
            # Generate AI response with optimized parameters for speed
            llm_response = await self.llm_service.generate_response(
                prompt=user_input,
                persona=persona,
                scenario=scenario,
                current_state=current_state,
                session_memories=memory_hits[:3],  # Limit to top 3 memories for speed
                system_context=f"Current scenario state: {current_state}"
            )
            
            # Determine next state based on response and state machine
            next_state = await self._determine_next_state(
                db, session, current_state, user_input, llm_response, memory_hits
            )
            
            # Create turn record
            turn = Turn(
                session_id=session_id,
                turn_number=await self._get_next_turn_number(db, session_id),
                user_input=user_input,
                ai_response=llm_response.get("response", ""),
                state_before=current_state,
                state_after=next_state,
                transition_condition=self._get_transition_condition(
                    current_state, next_state, user_input, llm_response
                ),
                tokens_used=llm_response.get("tokens_used", 0),
                latency_ms=0,  # Will be updated by log_turn_metrics
                memory_hits=[memory.get("id") for memory in memory_hits],
                created_at=datetime.utcnow()
            )
            
            db.add(turn)
            
            # Update session state
            session.current_state = next_state
            session.updated_at = datetime.utcnow()
            
            # Log comprehensive turn metrics
            await self.log_turn_metrics(db, turn, session, llm_response, memory_hits)
            
            # Create new memories based on this interaction
            await self._create_interaction_memories(db, session, turn, memory_hits)
            
            # Log interaction completion
            total_time = (time.time() - start_time) * 1000
            logger.info(
                f"INTERACTION_COMPLETE | Session: {session_id} | "
                f"Total Time: {total_time:.2f}ms | "
                f"State: {current_state} → {next_state} | "
                f"Tokens: {turn.tokens_used} | Memory Hits: {len(memory_hits)}"
            )
            
            return InteractionResponse(
                session_id=session_id,
                turn_id=turn.id,
                ai_response=turn.ai_response,
                current_state=next_state,
                state_transition=f"{current_state} → {next_state}",
                tokens_used=turn.tokens_used,
                latency_ms=turn.latency_ms,
                memory_hits_count=len(memory_hits),
                next_available_states=self._get_available_states(scenario, next_state)
            )
            
        except Exception as e:
            total_time = (time.time() - start_time) * 1000
            logger.error(
                f"INTERACTION_FAILED | Session: {session_id} | "
                f"Error: {str(e)} | Time: {total_time:.2f}ms"
            )
            raise
    
    async def _create_interaction_memories(
        self, 
        db: AsyncSession, 
        session: Session, 
        turn: Turn, 
        memory_hits: List[Dict[str, Any]]
    ):
        """Create new memories based on the interaction"""
        try:
            # Create session memory
            session_memory = {
                "type": "session_interaction",
                "content": f"User: {turn.user_input} | AI: {turn.ai_response}",
                "relevance_score": 0.8,
                "metadata": {
                    "turn_number": turn.turn_number,
                    "state_before": turn.state_before,
                    "state_after": turn.state_after,
                    "tokens_used": turn.tokens_used
                }
            }
            
            await self.memory_service.create_memory(
                db, session_memory, session.id, turn.id
            )
            
            # Create persona memory if significant
            if turn.tokens_used > 100 or len(turn.user_input) > 50:
                persona_memory = {
                    "type": "persona_interaction",
                    "content": f"User input: {turn.user_input[:200]}...",
                    "relevance_score": 0.6,
                    "metadata": {
                        "scenario": session.scenario.name,
                        "state": turn.state_after,
                        "interaction_quality": "high" if turn.tokens_used > 150 else "medium"
                    }
                }
                
                await self.memory_service.create_memory(
                    db, persona_memory, session.persona_id, turn.id
                )
            
            logger.info(
                f"MEMORY_CREATED | Session: {session.id} | Turn: {turn.turn_number} | "
                f"New memories: {2 if turn.tokens_used > 100 else 1}"
            )
            
        except Exception as e:
            logger.error(f"Failed to create interaction memories: {e}")
            # Don't fail the main operation if memory creation fails
    
    async def log_turn_metrics(
        self, 
        db: AsyncSession, 
        turn: Turn, 
        session: Session, 
        llm_response: Dict[str, Any], 
        memory_hits: List[Dict[str, Any]]
    ):
        """Log comprehensive turn metrics for observability"""
        try:
            # Calculate actual latency
            if hasattr(turn, 'created_at') and turn.created_at:
                latency = (datetime.utcnow() - turn.created_at).total_seconds() * 1000
                turn.latency_ms = latency
            else:
                turn.latency_ms = 0
            
            # Update turn with metrics
            await db.commit()
            
            # Log comprehensive metrics
            logger.info(
                f"TURN_METRICS | Session: {session.id} | Turn: {turn.turn_number} | "
                f"State: {turn.state_before} → {turn.state_after} | "
                f"Tokens: {turn.tokens_used} | Latency: {turn.latency_ms:.2f}ms | "
                f"Memory Hits: {len(memory_hits)} | "
                f"Condition: {turn.transition_condition}"
            )
            
            # Log memory details if available
            if memory_hits:
                memory_details = [f"{m.get('id', 'unknown')}:{m.get('relevance_score', 0):.2f}" for m in memory_hits]
                logger.info(f"Memory Details: {', '.join(memory_details)}")
            
        except Exception as e:
            logger.error(f"Failed to log turn metrics: {e}")
            # Don't fail the main operation if logging fails
    
    def _get_transition_condition(
        self, 
        state_before: str, 
        state_after: str, 
        user_input: str, 
        llm_response: Dict[str, Any]
    ) -> str:
        """Determine the condition that triggered the state transition"""
        if state_before == state_after:
            return "no_transition"
        
        # Analyze user input and AI response to determine transition reason
        user_input_lower = user_input.lower()
        ai_response_lower = llm_response.get("response", "").lower()
        
        # Check for specific keywords that might indicate transitions
        if any(word in user_input_lower for word in ["escalate", "escalation", "manager", "supervisor"]):
            return "user_requested_escalation"
        elif any(word in user_input_lower for word in ["resolve", "solved", "fixed", "working"]):
            return "user_indicated_resolution"
        elif any(word in ai_response_lower for word in ["escalate", "escalation", "specialist", "advanced"]):
            return "ai_determined_escalation_needed"
        elif any(word in ai_response_lower for word in ["resolved", "complete", "finished", "done"]):
            return "ai_determined_resolution"
        else:
            return "automatic_progression"
    
    def _get_available_states(self, scenario: Scenario, current_state: str) -> List[str]:
        """Get available next states from current state"""
        try:
            if isinstance(scenario.states, dict):
                # Simple dictionary format
                return list(scenario.states.keys())
            elif isinstance(scenario.states, list):
                # Complex list format
                for state in scenario.states:
                    if state.get("id") == current_state:
                        return [transition.get("to") for transition in state.get("transitions", [])]
            
            return []
        except Exception as e:
            logger.error(f"Failed to get available states: {e}")
            return []
    
    async def get_session_turns(
        self,
        db: AsyncSession,
        session_id: str,
        limit: int = 50
    ) -> List[TurnResponse]:
        """Get all turns for a session"""
        try:
            stmt = (
                select(Turn)
                .where(Turn.session_id == session_id)
                .order_by(Turn.turn_number.asc())
                .limit(limit)
            )
            
            result = await db.execute(stmt)
            turns = result.scalars().all()
            
            return [TurnResponse.from_orm(turn) for turn in turns]
            
        except Exception as e:
            logger.error(f"Failed to get session turns: {e}")
            return []
    
    async def pause_session(self, db: AsyncSession, session_id: str) -> bool:
        """Pause an active session"""
        try:
            stmt = (
                update(Session)
                .where(Session.id == session_id)
                .values(status="paused", updated_at=datetime.now())
            )
            
            result = await db.execute(stmt)
            await db.commit()
            
            if result.rowcount > 0:
                logger.info(f"Paused session {session_id}")
                return True
            return False
            
        except Exception as e:
            logger.error(f"Failed to pause session: {e}")
            await db.rollback()
            return False
    
    async def resume_session(self, db: AsyncSession, session_id: str) -> bool:
        """Resume a paused session"""
        try:
            stmt = (
                update(Session)
                .where(Session.id == session_id)
                .values(status="active", updated_at=datetime.now())
            )
            
            result = await db.execute(stmt)
            await db.commit()
            
            if result.rowcount > 0:
                logger.info(f"Resumed session {session_id}")
                return True
            return False
            
        except Exception as e:
            logger.error(f"Failed to resume session: {e}")
            await db.rollback()
            return False
    
    async def complete_session(self, db: AsyncSession, session_id: str) -> bool:
        """Mark a session as completed"""
        try:
            stmt = (
                update(Session)
                .where(Session.id == session_id)
                .values(status="completed", updated_at=datetime.now())
            )
            
            result = await db.execute(stmt)
            await db.commit()
            
            if result.rowcount > 0:
                logger.info(f"Completed session {session_id}")
                return True
            return False
            
        except Exception as e:
            logger.error(f"Failed to complete session: {e}")
            await db.rollback()
            return False
    
    def get_available_transitions(
        self,
        scenario: ScenarioResponse,
        current_state: str
    ) -> List[Dict[str, Any]]:
        """Get available transitions from current state"""
        try:
            current_state_obj = next(
                (s for s in scenario.states if s.id == current_state), 
                None
            )
            
            if current_state_obj is None:
                return []
            
            return [
                {
                    "to": transition.to,
                    "condition": transition.condition,
                    "probability": transition.probability
                }
                for transition in current_state_obj.transitions
            ]
            
        except Exception as e:
            logger.error(f"Failed to get available transitions: {e}")
            return []
    
    async def get_scenario_analytics(
        self,
        db: AsyncSession,
        scenario_id: str
    ) -> Dict[str, Any]:
        """Get analytics for a specific scenario"""
        try:
            # Get all sessions for this scenario
            session_stmt = select(Session).where(Session.scenario_id == scenario_id)
            session_result = await db.execute(session_stmt)
            sessions = session_result.scalars().all()
            
            # Get all turns for these sessions
            session_ids = [s.id for s in sessions]
            turn_stmt = select(Turn).where(Turn.session_id.in_(session_ids))
            turn_result = await db.execute(turn_stmt)
            turns = turn_result.scalars().all()
            
            # Calculate analytics
            total_sessions = len(sessions)
            active_sessions = len([s for s in sessions if s.status == "active"])
            completed_sessions = len([s for s in sessions if s.status == "completed"])
            
            total_turns = len(turns)
            avg_turns_per_session = total_turns / total_sessions if total_sessions > 0 else 0
            
            # State transition analytics
            state_transitions = {}
            for turn in turns:
                transition_key = f"{turn.state_before} -> {turn.state_after}"
                state_transitions[transition_key] = state_transitions.get(transition_key, 0) + 1
            
            # Token usage analytics
            total_tokens = sum(turn.tokens_used for turn in turns)
            avg_tokens_per_turn = total_tokens / total_turns if total_turns > 0 else 0
            
            # Latency analytics
            total_latency = sum(turn.latency_ms for turn in turns)
            avg_latency = total_latency / total_turns if total_turns > 0 else 0
            
            return {
                "scenario_id": scenario_id,
                "total_sessions": total_sessions,
                "active_sessions": active_sessions,
                "completed_sessions": completed_sessions,
                "total_turns": total_turns,
                "avg_turns_per_session": round(avg_turns_per_session, 2),
                "state_transitions": state_transitions,
                "total_tokens": total_tokens,
                "avg_tokens_per_turn": round(avg_tokens_per_turn, 2),
                "total_latency_ms": total_latency,
                "avg_latency_ms": round(avg_latency, 2)
            }
            
        except Exception as e:
            logger.error(f"Failed to get scenario analytics: {e}")
            return {}

    async def delete_session(self, db: AsyncSession, session_id: str) -> bool:
        """Delete a session and all associated data"""
        try:
            # Get session to verify it exists
            session = await self.get_session(db, session_id)
            if session is None:
                return False
            
            # Check if session is active (prevent deletion of active sessions)
            if session.status == 'active':
                raise ValueError("Cannot delete active session. Please complete or pause it first.")
            
            # Delete all turns associated with this session
            from app.models.models import Turn
            turn_stmt = select(Turn).where(Turn.session_id == session_id)
            turn_result = await db.execute(turn_stmt)
            turns = turn_result.scalars().all()
            
            for turn in turns:
                await db.delete(turn)
            
            # Delete all memories associated with this session
            from app.models.models import Memory
            memory_stmt = select(Memory).where(Memory.session_id == session_id)
            memory_result = await db.execute(memory_stmt)
            memories = memory_result.scalars().all()
            
            for memory in memories:
                await db.delete(memory)
            
            # Delete the session itself
            session_stmt = select(Session).where(Session.id == session_id)
            session_result = await db.execute(session_stmt)
            session_obj = session_result.scalar_one_or_none()
            
            if session_obj:
                await db.delete(session_obj)
            
            await db.commit()
            logger.info(f"Deleted session {session_id} and all associated data")
            return True
            
        except Exception as e:
            logger.error(f"Failed to delete session: {e}")
            await db.rollback()
            return False

    async def inject_event(self, session_id: str, event: str, db: AsyncSession) -> InteractionResponse:
        """Inject an external event into a session"""
        try:
            session = await self.get_session(db, session_id)
            if session is None:
                raise ValueError("Session not found")

            if session.status != "active":
                raise ValueError("Session is not active")

            # Create a turn for the injected event
            turn_number = len(await self.get_session_turns(db, session_id)) + 1
            
            # Process the event through the LLM to get a response
            event_prompt = f"External event injected: {event}\n\nPlease respond to this event in character as {session.persona.name}."
            
            start_time = time.time()
            ai_response = await self.llm_service.generate_response(
                prompt=event_prompt,
                persona=session.persona,
                scenario=session.scenario,
                current_state=session.current_state,
                session_memories=[],
                system_context=None
            )
            end_time = time.time()
            
            # Create turn record
            turn = Turn(
                session_id=session_id,
                turn_number=turn_number,
                user_input=f"[INJECTED EVENT] {event}",
                ai_response=ai_response["response"],
                state_before=session.current_state,
                state_after=session.current_state,  # Event injection doesn't change state by default
                transition_condition="Event injection",
                tokens_used=ai_response["tokens_used"],
                latency_ms=ai_response["latency_ms"],
                memory_hits=[],
                created_at=datetime.now()
            )
            
            db.add(turn)
            await db.commit()
            
            logger.info(f"Injected event into session {session_id}: {event}")
            
            return InteractionResponse(
                session_id=session_id,
                turn_id=turn.id,
                ai_response=ai_response["response"],
                new_state=session.current_state,
                transition_condition="Event injection",
                tokens_used=turn.tokens_used,
                latency_ms=turn.latency_ms,
                memory_hits=[],
                timestamp=turn.created_at
            )
            
        except Exception as e:
            logger.error(f"Failed to inject event into session {session_id}: {e}")
            raise

    async def _get_session_with_context(self, db: AsyncSession, session_id: str) -> Optional[Session]:
        """Get session with persona and scenario, using cache for performance"""
        try:
            # Check cache first
            cache_key = f"session_{session_id}"
            if cache_key in self._session_cache:
                cache_entry = self._session_cache[cache_key]
                if time.time() - cache_entry['timestamp'] < self._cache_ttl:
                    logger.debug(f"Session {session_id} retrieved from cache")
                    return cache_entry['data']
                else:
                    # Cache expired, remove it
                    del self._session_cache[cache_key]
            
            # Query database if not in cache
            stmt = select(Session).options(
                selectinload(Session.persona),
                selectinload(Session.scenario)
            ).where(Session.id == session_id)
            
            result = await db.execute(stmt)
            session = result.scalar_one_or_none()
            
            if session:
                # Cache the result
                self._session_cache[cache_key] = {
                    'data': session,
                    'timestamp': time.time()
                }
                logger.debug(f"Session {session_id} cached for future requests")
            
            return session
            
        except Exception as e:
            logger.error(f"Failed to get session with context: {e}")
            return None
    
    async def _get_next_turn_number(self, db: AsyncSession, session_id: str) -> int:
        """Get the next turn number for a session"""
        try:
            stmt = select(func.max(Turn.turn_number)).where(Turn.session_id == session_id)
            result = await db.execute(stmt)
            max_turn = result.scalar()
            return (max_turn or 0) + 1
            
        except Exception as e:
            logger.error(f"Failed to get next turn number: {e}")
            return 1
    
    async def _determine_next_state(
        self, 
        db: AsyncSession, 
        session: Session, 
        current_state: str, 
        user_input: str, 
        llm_response: Dict[str, Any], 
        memory_hits: List[Dict[str, Any]]
    ) -> str:
        """Determine the next state based on state machine rules and interaction"""
        try:
            scenario = session.scenario
            if not scenario or not scenario.states:
                return current_state
            
            # Check if we should transition based on state machine rules
            next_state = self._check_state_machine_transition(
                scenario.states, current_state, user_input, llm_response
            )
            
            if next_state and next_state != current_state:
                logger.info(
                    f"STATE_TRANSITION_DETECTED | From: {current_state} | To: {next_state} | "
                    f"Session: {session.id}"
                )
                return next_state
            
            # Check if we should transition based on memory influence
            memory_influenced_state = self._check_memory_influenced_transition(
                scenario.states, current_state, memory_hits
            )
            
            if memory_influenced_state and memory_influenced_state != current_state:
                logger.info(
                    f"MEMORY_INFLUENCED_TRANSITION | From: {current_state} | To: {memory_influenced_state} | "
                    f"Session: {session.id} | Memory Hits: {len(memory_hits)}"
                )
                return memory_influenced_state
            
            # No transition needed
            return current_state
            
        except Exception as e:
            logger.error(f"Failed to determine next state: {e}")
            return current_state
    
    def _check_state_machine_transition(
        self, 
        states: Union[List[Dict[str, Any]], Dict[str, Any]], 
        current_state: str, 
        user_input: str, 
        llm_response: Dict[str, Any]
    ) -> Optional[str]:
        """Check if state machine rules indicate a transition"""
        try:
            if isinstance(states, dict):
                # Simple dictionary format - check if next state exists
                state_list = list(states.keys())
                current_index = state_list.index(current_state) if current_state in state_list else -1
                if current_index >= 0 and current_index < len(state_list) - 1:
                    return state_list[current_index + 1]
                return None
            
            elif isinstance(states, list):
                # Complex list format - check transition rules
                for state in states:
                    if state.get("id") == current_state:
                        transitions = state.get("transitions", [])
                        
                        # Check each transition condition
                        for transition in transitions:
                            if self._evaluate_transition_condition(
                                transition, user_input, llm_response
                            ):
                                return transition.get("to")
                
                return None
            
            return None
            
        except Exception as e:
            logger.error(f"Failed to check state machine transition: {e}")
            return None
    
    def _evaluate_transition_condition(
        self, 
        transition: Dict[str, Any], 
        user_input: str, 
        llm_response: Dict[str, Any]
    ) -> bool:
        """Evaluate if a transition condition is met"""
        try:
            condition = transition.get("condition", "")
            if not condition:
                return False
            
            # Simple keyword-based condition evaluation
            user_input_lower = user_input.lower()
            ai_response_lower = llm_response.get("response", "").lower()
            
            # Check various condition types
            if condition == "issue_described":
                return len(user_input) > 20  # User provided detailed description
            elif condition == "complex_issue":
                return any(word in user_input_lower for word in ["complex", "difficult", "advanced", "technical"])
            elif condition == "issue_identified":
                return any(word in ai_response_lower for word in ["identified", "found", "diagnosed", "problem is"])
            elif condition == "requires_specialist":
                return any(word in ai_response_lower for word in ["specialist", "escalate", "advanced", "expert"])
            elif condition == "issue_resolved":
                return any(word in user_input_lower for word in ["fixed", "resolved", "working", "solved"])
            elif condition == "requires_advanced_help":
                return any(word in ai_response_lower for word in ["escalate", "specialist", "advanced support"])
            elif condition == "solution_implemented":
                return any(word in ai_response_lower for word in ["implemented", "applied", "solution", "fixed"])
            elif condition == "solution_failed":
                return any(word in user_input_lower for word in ["not working", "still broken", "didn't work", "failed"])
            elif condition == "issue_persists":
                return any(word in user_input_lower for word in ["still", "persists", "continues", "ongoing"])
            elif condition == "escalation_complete":
                return any(word in ai_response_lower for word in ["escalated", "transferred", "specialist", "complete"])
            
            return False
            
        except Exception as e:
            logger.error(f"Failed to evaluate transition condition: {e}")
            return False
    
    def _check_memory_influenced_transition(
        self, 
        states: Union[List[Dict[str, Any]], Dict[str, Any]], 
        current_state: str, 
        memory_hits: List[Dict[str, Any]]
    ) -> Optional[str]:
        """Check if memories should influence state transition"""
        try:
            if not memory_hits:
                return None
            
            # Check if any high-relevance memories suggest a transition
            high_relevance_memories = [
                memory for memory in memory_hits 
                if memory.get("relevance_score", 0) > 0.8
            ]
            
            if not high_relevance_memories:
                return None
            
            # Look for escalation-related memories
            escalation_memories = [
                memory for memory in high_relevance_memories
                if any(word in memory.get("content", "").lower() 
                      for word in ["escalate", "escalation", "specialist", "advanced"])
            ]
            
            if escalation_memories and current_state != "escalation":
                return "escalation"
            
            # Look for resolution-related memories
            resolution_memories = [
                memory for memory in high_relevance_memories
                if any(word in memory.get("content", "").lower() 
                      for word in ["resolve", "resolved", "complete", "finished"])
            ]
            
            if resolution_memories and current_state != "complete":
                return "complete"
            
            return None
            
        except Exception as e:
            logger.error(f"Failed to check memory influenced transition: {e}")
            return None
