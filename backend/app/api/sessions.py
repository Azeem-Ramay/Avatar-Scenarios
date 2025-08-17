from fastapi import APIRouter, HTTPException, Depends, WebSocket, WebSocketDisconnect
from fastapi.responses import Response
from typing import List, Optional
from sqlalchemy.ext.asyncio import AsyncSession
from datetime import datetime
import json

from ..core.database import get_db
from ..schemas.schemas import (
    SessionCreate, SessionResponse, SessionUpdate, 
    InteractionRequest, InteractionResponse, TurnResponse,
    EventInjectionRequest
)
from ..services.scenario_service import ScenarioService
from ..services.session_service import SessionService
from ..services.llm_service import LLMService
from ..services.memory_service import MemoryService

router = APIRouter(tags=["sessions"])

# CORS preflight handler for sessions
@router.options("/{session_id}/interact")
async def options_interact_with_session(session_id: str):
    """Handle CORS preflight for session interaction"""
    return Response(
        status_code=200,
        headers={
            "Access-Control-Allow-Origin": "*",
            "Access-Control-Allow-Methods": "POST, OPTIONS",
            "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Requested-With, Origin",
            "Access-Control-Max-Age": "86400"
        }
    )

@router.post("/", response_model=SessionResponse)
async def create_session(
    session_data: SessionCreate,
    db: AsyncSession = Depends(get_db)
):
    """Create a new session"""
    session_service = SessionService(db)
    return await session_service.create_session(session_data)

@router.get("/", response_model=List[SessionResponse])
async def get_sessions(
    status: Optional[str] = None,
    db: AsyncSession = Depends(get_db)
):
    """Get all sessions with optional status filter"""
    session_service = SessionService(db)
    return await session_service.get_sessions(status=status)

@router.get("/{session_id}", response_model=SessionResponse)
async def get_session(
    session_id: str,
    db: AsyncSession = Depends(get_db)
):
    """Get a specific session by ID"""
    session_service = SessionService(db)
    session = await session_service.get_session(session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    return session

@router.put("/{session_id}", response_model=SessionResponse)
async def update_session(
    session_id: str,
    session_data: SessionUpdate,
    db: AsyncSession = Depends(get_db)
):
    """Update a session"""
    session_service = SessionService(db)
    return await session_service.update_session(session_id, session_data)

@router.delete("/{session_id}")
async def delete_session(
    session_id: str,
    db: AsyncSession = Depends(get_db)
):
    """Delete a session"""
    session_service = SessionService(db)
    await session_service.delete_session(session_id)
    return {"message": "Session deleted successfully"}

@router.post("/{session_id}/interact", response_model=InteractionResponse)
async def interact_with_session(
    session_id: str,
    interaction: InteractionRequest,
    db: AsyncSession = Depends(get_db)
):
    """Process user interaction with a session"""
    try:
        llm_service = LLMService()
        memory_service = MemoryService()
        scenario_service = ScenarioService(llm_service, memory_service)
        return await scenario_service.process_interaction(session_id, interaction.user_input, db)
    except Exception as e:
        # Log the error for debugging
        import logging
        logger = logging.getLogger(__name__)
        logger.error(f"Error in interact_with_session: {e}")
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")

@router.post("/{session_id}/inject-event", response_model=InteractionResponse)
async def inject_event(
    session_id: str,
    event_data: EventInjectionRequest,
    db: AsyncSession = Depends(get_db)
):
    """Inject an external event into a session"""
    llm_service = LLMService()
    memory_service = MemoryService()
    scenario_service = ScenarioService(llm_service, memory_service)
    return await scenario_service.inject_event(session_id, event_data.event, db)

@router.post("/{session_id}/pause")
async def pause_session(
    session_id: str,
    db: AsyncSession = Depends(get_db)
):
    """Pause a session"""
    session_service = SessionService(db)
    return await session_service.pause_session(session_id)

@router.post("/{session_id}/resume")
async def resume_session(
    session_id: str,
    db: AsyncSession = Depends(get_db)
):
    """Resume a paused session"""
    session_service = SessionService(db)
    return await session_service.resume_session(session_id)

@router.post("/{session_id}/complete")
async def complete_session(
    session_id: str,
    db: AsyncSession = Depends(get_db)
):
    """Complete a session"""
    session_service = SessionService(db)
    return await session_service.complete_session(session_id)

@router.get("/{session_id}/turns", response_model=List[TurnResponse])
async def get_session_turns(
    session_id: str,
    db: AsyncSession = Depends(get_db)
):
    """Get all turns for a session"""
    session_service = SessionService(db)
    return await session_service.get_session_turns(session_id)

@router.websocket("/{session_id}/ws")
async def websocket_endpoint(
    websocket: WebSocket,
    session_id: str,
    db: AsyncSession = Depends(get_db)
):
    """WebSocket endpoint for real-time session updates"""
    await websocket.accept()
    try:
        while True:
            data = await websocket.receive_text()
            message = json.loads(data)
            
            # Handle different message types
            if message.get("type") == "ping":
                await websocket.send_text(json.dumps({"type": "pong"}))
            elif message.get("type") == "message":
                # Process message through scenario service
                llm_service = LLMService()
                memory_service = MemoryService()
                scenario_service = ScenarioService(llm_service, memory_service)
                response = await scenario_service.process_interaction(
                    session_id, message.get("content", "")
                )
                await websocket.send_text(json.dumps({
                    "type": "response",
                    "data": response.model_dump()
                }))
    except WebSocketDisconnect:
        pass
