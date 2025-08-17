import asyncio
import json
import logging
from typing import Dict, Set, Any, Optional
from datetime import datetime
from fastapi import WebSocket, WebSocketDisconnect
from app.models.models import Session, Turn, Memory

logger = logging.getLogger(__name__)


class ConnectionManager:
    """Manages WebSocket connections for real-time updates"""
    
    def __init__(self):
        self.active_connections: Dict[str, Set[WebSocket]] = {
            "global": set(),
            "sessions": {}
        }
    
    async def connect(self, websocket: WebSocket, connection_type: str = "global", session_id: str = None):
        """Connect a new WebSocket client"""
        await websocket.accept()
        
        if connection_type == "session" and session_id:
            if session_id not in self.active_connections["sessions"]:
                self.active_connections["sessions"][session_id] = set()
            self.active_connections["sessions"][session_id].add(websocket)
        else:
            self.active_connections["global"].add(websocket)
        
        logger.info(f"WebSocket connected: {connection_type} - {session_id or 'global'}")
    
    def disconnect(self, websocket: WebSocket, connection_type: str = "global", session_id: str = None):
        """Disconnect a WebSocket client"""
        if connection_type == "session" and session_id:
            if session_id in self.active_connections["sessions"]:
                self.active_connections["sessions"][session_id].discard(websocket)
                if not self.active_connections["sessions"][session_id]:
                    del self.active_connections["sessions"][session_id]
        else:
            self.active_connections["global"].discard(websocket)
        
        logger.info(f"WebSocket disconnected: {connection_type} - {session_id or 'global'}")
    
    async def send_personal_message(self, message: str, websocket: WebSocket):
        """Send a message to a specific WebSocket client"""
        try:
            await websocket.send_text(message)
        except Exception as e:
            logger.error(f"Failed to send personal message: {e}")
            self.disconnect(websocket)
    
    async def broadcast_to_global(self, message: Dict[str, Any]):
        """Broadcast a message to all global connections"""
        if not self.active_connections["global"]:
            return
        
        message_text = json.dumps(message)
        disconnected = set()
        
        for connection in self.active_connections["global"]:
            try:
                await connection.send_text(message_text)
            except Exception as e:
                logger.error(f"Failed to broadcast to global connection: {e}")
                disconnected.add(connection)
        
        # Remove disconnected connections
        for connection in disconnected:
            self.disconnect(connection)
    
    async def broadcast_to_session(self, session_id: str, message: Dict[str, Any]):
        """Broadcast a message to all connections for a specific session"""
        if session_id not in self.active_connections["sessions"]:
            return
        
        message_text = json.dumps(message)
        disconnected = set()
        
        for connection in self.active_connections["sessions"][session_id]:
            try:
                await connection.send_text(message_text)
            except Exception as e:
                logger.error(f"Failed to broadcast to session connection: {e}")
                disconnected.add(connection)
        
        # Remove disconnected connections
        for connection in disconnected:
            self.disconnect(connection, "session", session_id)
    
    async def send_session_update(self, session: Session):
        """Send session update to all session subscribers"""
        message = {
            "type": "session_update",
            "data": {
                "session_id": session.id,
                "status": session.status,
                "current_state": session.current_state,
                "turn_count": session.turn_count,
                "updated_at": session.updated_at.isoformat()
            },
            "timestamp": datetime.utcnow().isoformat()
        }
        
        await self.broadcast_to_session(session.id, message)
        await self.broadcast_to_global({
            "type": "session_summary_update",
            "data": {
                "session_id": session.id,
                "status": session.status,
                "current_state": session.current_state
            },
            "timestamp": datetime.utcnow().isoformat()
        })
    
    async def send_turn_update(self, turn: Turn):
        """Send turn update to session subscribers"""
        message = {
            "type": "turn_update",
            "data": {
                "turn_id": turn.id,
                "session_id": turn.session_id,
                "turn_number": turn.turn_number,
                "user_input": turn.user_input,
                "ai_response": turn.ai_response,
                "state_before": turn.state_before,
                "state_after": turn.state_after,
                "transition_condition": turn.transition_condition,
                "tokens_used": turn.tokens_used,
                "latency_ms": turn.latency_ms,
                "created_at": turn.created_at.isoformat()
            },
            "timestamp": datetime.utcnow().isoformat()
        }
        
        await self.broadcast_to_session(turn.session_id, message)
    
    async def send_state_transition(self, session_id: str, old_state: str, new_state: str, condition: str):
        """Send state transition notification"""
        message = {
            "type": "state_transition",
            "data": {
                "session_id": session_id,
                "from": old_state,
                "to": new_state,
                "condition": condition,
                "timestamp": datetime.utcnow().isoformat()
            },
            "timestamp": datetime.utcnow().isoformat()
        }
        
        await self.broadcast_to_session(session_id, message)
        await self.broadcast_to_global({
            "type": "state_transition_summary",
            "data": {
                "session_id": session_id,
                "from": old_state,
                "to": new_state
            },
            "timestamp": datetime.utcnow().isoformat()
        })
    
    async def send_memory_update(self, memory: Memory):
        """Send memory update notification"""
        message = {
            "type": "memory_update",
            "data": {
                "memory_id": memory.id,
                "persona_id": memory.persona_id,
                "session_id": memory.session_id,
                "memory_type": memory.memory_type,
                "content": memory.content,
                "relevance_score": memory.relevance_score,
                "created_at": memory.created_at.isoformat()
            },
            "timestamp": datetime.utcnow().isoformat()
        }
        
        if memory.session_id:
            await self.broadcast_to_session(memory.session_id, message)
        
        await self.broadcast_to_global({
            "type": "memory_summary_update",
            "data": {
                "memory_id": memory.id,
                "memory_type": memory.memory_type,
                "relevance_score": memory.relevance_score
            },
            "timestamp": datetime.utcnow().isoformat()
        })
    
    async def send_error(self, session_id: str, error_message: str):
        """Send error notification"""
        message = {
            "type": "error",
            "data": {
                "message": error_message,
                "session_id": session_id
            },
            "timestamp": datetime.utcnow().isoformat()
        }
        
        if session_id:
            await self.broadcast_to_session(session_id, message)
        
        await self.broadcast_to_global(message)
    
    def get_connection_stats(self) -> Dict[str, Any]:
        """Get current connection statistics"""
        global_count = len(self.active_connections["global"])
        session_count = sum(len(connections) for connections in self.active_connections["sessions"].values())
        total_sessions = len(self.active_connections["sessions"])
        
        return {
            "global_connections": global_count,
            "session_connections": session_count,
            "active_sessions": total_sessions,
            "total_connections": global_count + session_count
        }


# Global connection manager instance
manager = ConnectionManager()


async def websocket_endpoint(websocket: WebSocket, connection_type: str = "global", session_id: str = None):
    """WebSocket endpoint for real-time updates"""
    await manager.connect(websocket, connection_type, session_id)
    
    try:
        # Send initial connection confirmation
        await manager.send_personal_message(
            json.dumps({
                "type": "connection_established",
                "data": {
                    "connection_type": connection_type,
                    "session_id": session_id,
                    "timestamp": datetime.utcnow().isoformat()
                }
            }),
            websocket
        )
        
        # Keep connection alive and handle incoming messages
        while True:
            try:
                # Wait for any message from client (ping/pong for keep-alive)
                data = await websocket.receive_text()
                
                # Parse message
                try:
                    message = json.loads(data)
                    message_type = message.get("type", "unknown")
                    
                    if message_type == "ping":
                        # Respond to ping with pong
                        await manager.send_personal_message(
                            json.dumps({
                                "type": "pong",
                                "timestamp": datetime.utcnow().isoformat()
                            }),
                            websocket
                        )
                    elif message_type == "subscribe_session":
                        # Handle session subscription
                        target_session_id = message.get("data", {}).get("session_id")
                        if target_session_id:
                            # Move connection to session-specific group
                            manager.disconnect(websocket, connection_type, session_id)
                            await manager.connect(websocket, "session", target_session_id)
                            connection_type = "session"
                            session_id = target_session_id
                            
                            await manager.send_personal_message(
                                json.dumps({
                                    "type": "subscription_confirmed",
                                    "data": {
                                        "session_id": target_session_id,
                                        "timestamp": datetime.utcnow().isoformat()
                                    }
                                }),
                                websocket
                            )
                    
                except json.JSONDecodeError:
                    logger.warning(f"Received invalid JSON from WebSocket: {data}")
                    continue
                    
            except WebSocketDisconnect:
                break
                
    except Exception as e:
        logger.error(f"WebSocket error: {e}")
    finally:
        manager.disconnect(websocket, connection_type, session_id)


async def websocket_session_endpoint(websocket: WebSocket, session_id: str):
    """WebSocket endpoint for session-specific updates"""
    await websocket_endpoint(websocket, "session", session_id)
