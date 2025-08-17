from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from typing import Optional
import logging
import qrcode
import io
import base64
from datetime import datetime, timedelta
import json

from app.models.database import get_db
from app.schemas.schemas import QRCodeRequest, QRCodeResponse
from app.models.models import Session
from sqlalchemy import select
from fastapi.responses import Response

logger = logging.getLogger(__name__)

router = APIRouter()


@router.post("/generate", response_model=QRCodeResponse)
async def generate_qr_code(
    qr_request: QRCodeRequest,
    db: AsyncSession = Depends(get_db)
):
    """Generate a QR code for mobile sync"""
    try:
        # Verify session exists
        stmt = select(Session).where(Session.id == qr_request.session_id)
        result = await db.execute(stmt)
        session = result.scalar_one_or_none()
        
        if session is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Session not found"
            )
        
        # Create QR code data
        qr_data = {
            "session_id": qr_request.session_id,
            "mobile_features": qr_request.mobile_features,
            "generated_at": datetime.now().isoformat(),
            "expires_at": (datetime.now() + timedelta(hours=24)).isoformat()
        }
        
        # Generate QR code
        qr = qrcode.QRCode(
            version=1,
            error_correction=qrcode.constants.ERROR_CORRECT_L,
            box_size=10,
            border=4,
        )
        
        qr.add_data(json.dumps(qr_data))
        qr.make(fit=True)
        
        # Create image
        img = qr.make_image(fill_color="black", back_color="white")
        
        # Convert to base64
        img_buffer = io.BytesIO()
        img.save(img_buffer, format='PNG')
        img_str = base64.b64encode(img_buffer.getvalue()).decode()
        
        # Create QR code URL for mobile access
        qr_code_url = f"data:image/png;base64,{img_str}"
        
        return QRCodeResponse(
            qr_code_url=qr_code_url,
            session_id=qr_request.session_id,
            expires_at=datetime.fromisoformat(qr_data["expires_at"])
        )
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to generate QR code: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to generate QR code"
        )


@router.get("/{session_id}/mobile-data")
async def get_mobile_session_data(
    session_id: str,
    db: AsyncSession = Depends(get_db)
):
    """Get session data optimized for mobile view"""
    try:
        # Get session with basic info
        stmt = select(Session).where(Session.id == session_id)
        result = await db.execute(stmt)
        session = result.scalar_one_or_none()
        
        if session is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Session not found"
            )
        
        # Get persona traits for mobile editing
        from app.models.models import Persona
        persona_stmt = select(Persona).where(Persona.id == session.persona_id)
        persona_result = await db.execute(persona_stmt)
        persona = persona_result.scalar_one_or_none()
        
        if persona is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Persona not found"
            )
        
        # Get current state info
        from app.models.models import Scenario
        scenario_stmt = select(Scenario).where(Scenario.id == session.scenario_id)
        scenario_result = await db.execute(scenario_stmt)
        scenario = scenario_result.scalar_one_or_none()
        
        if scenario is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Scenario not found"
            )
        
        current_state_obj = next(
            (s for s in scenario.states if s.id == session.current_state), 
            None
        )
        
        return {
            "session_id": session.id,
            "session_status": session.status,
            "persona": {
                "id": persona.id,
                "name": persona.name,
                "traits": persona.traits,
                "preferences": persona.preferences
            },
            "scenario": {
                "id": scenario.id,
                "name": scenario.name,
                "current_state": {
                    "id": current_state_obj.id if current_state_obj else session.current_state,
                    "name": current_state_obj.name if current_state_obj else "Unknown",
                    "description": current_state_obj.description if current_state_obj else ""
                }
            },
            "last_updated": session.updated_at.isoformat()
        }
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to get mobile session data: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to get mobile session data"
        )


@router.patch("/{session_id}/mobile-update")
async def update_session_from_mobile(
    session_id: str,
    updates: dict,
    db: AsyncSession = Depends(get_db)
):
    """Update session data from mobile device"""
    try:
        # Verify session exists
        stmt = select(Session).where(Session.id == session_id)
        result = await db.execute(stmt)
        session = result.scalar_one_or_none()
        
        if session is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Session not found"
            )
        
        # Update session metadata if provided
        if "metadata" in updates:
            session.session_metadata.update(updates["metadata"])
            session.updated_at = datetime.now()
        
        # Update persona traits if provided
        if "persona_traits" in updates:
            from app.models.models import Persona
            persona_stmt = select(Persona).where(Persona.id == session.persona_id)
            persona_result = await db.execute(persona_stmt)
            persona = persona_result.scalar_one_or_none()
            
            if persona:
                persona.traits.update(updates["persona_traits"])
                persona.updated_at = datetime.now()
        
        await db.commit()
        
        logger.info(f"Updated session {session_id} from mobile")
        
        return {
            "message": "Session updated successfully",
            "session_id": session_id,
            "updated_at": session.updated_at.isoformat()
        }
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to update session from mobile: {e}")
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to update session"
        )


@router.get("/{session_id}/qr-code.png")
async def get_qr_code_image(
    session_id: str,
    db: AsyncSession = Depends(get_db)
):
    """Get QR code as PNG image"""
    try:
        # Verify session exists
        stmt = select(Session).where(Session.id == session_id)
        result = await db.execute(stmt)
        session = result.scalar_one_or_none()
        
        if session is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Session not found"
            )
        
        # Create QR code data
        qr_data = {
            "session_id": session_id,
            "mobile_features": ["trait_editing", "session_control"],
            "generated_at": datetime.now().isoformat(),
            "expires_at": (datetime.now() + timedelta(hours=24)).isoformat()
        }
        
        # Generate QR code
        qr = qrcode.QRCode(
            version=1,
            error_correction=qrcode.constants.ERROR_CORRECT_L,
            box_size=10,
            border=4,
        )
        
        qr.add_data(json.dumps(qr_data))
        qr.make(fit=True)
        
        # Create image
        img = qr.make_image(fill_color="black", back_color="white")
        
        # Convert to bytes
        img_buffer = io.BytesIO()
        img.save(img_buffer, format='PNG')
        img_bytes = img_buffer.getvalue()
        
        return Response(
            content=img_bytes,
            media_type="image/png",
            headers={
                "Content-Disposition": f"inline; filename=qr_code_{session_id}.png"
            }
        )
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to generate QR code image: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to generate QR code image"
        )


@router.get("/{session_id}/mobile-url")
async def get_mobile_url(
    session_id: str,
    db: AsyncSession = Depends(get_db)
):
    """Get mobile-optimized URL for the session"""
    try:
        # Verify session exists
        stmt = select(Session).where(Session.id == session_id)
        result = await db.execute(stmt)
        session = result.scalar_one_or_none()
        
        if session is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Session not found"
            )
        
        # Create mobile URL
        mobile_url = f"/mobile/session/{session_id}"
        
        return {
            "session_id": session_id,
            "mobile_url": mobile_url,
            "qr_code_url": f"/api/qr/{session_id}/qr-code.png",
            "expires_at": (datetime.now() + timedelta(hours=24)).isoformat()
        }
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to get mobile URL: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to get mobile URL"
        )


@router.post("/{session_id}/sync-status")
async def update_sync_status(
    session_id: str,
    sync_data: dict,
    db: AsyncSession = Depends(get_db)
):
    """Update mobile sync status"""
    try:
        # Verify session exists
        stmt = select(Session).where(Session.id == session_id)
        result = await db.execute(stmt)
        session = result.scalar_one_or_none()
        
        if session is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Session not found"
            )
        
        # Update sync metadata
        if "sync_metadata" not in session.session_metadata:
            session.session_metadata["sync_metadata"] = {}
        
        session.session_metadata["sync_metadata"].update({
            "last_sync": datetime.now().isoformat(),
            "mobile_device": sync_data.get("device_info", "unknown"),
            "sync_features": sync_data.get("features", []),
            "sync_status": sync_data.get("status", "completed")
        })
        
        session.updated_at = datetime.now()
        await db.commit()
        
        logger.info(f"Updated sync status for session {session_id}")
        
        return {
            "message": "Sync status updated",
            "session_id": session_id,
            "sync_status": session.session_metadata["sync_metadata"]["sync_status"],
            "last_sync": session.session_metadata["sync_metadata"]["last_sync"]
        }
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to update sync status: {e}")
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to update sync status"
        )


@router.get("/{session_id}/sync-history")
async def get_sync_history(
    session_id: str,
    db: AsyncSession = Depends(get_db)
):
    """Get mobile sync history for a session"""
    try:
        # Verify session exists
        stmt = select(Session).where(Session.id == session_id)
        result = await db.execute(stmt)
        session = result.scalar_one_or_none()
        
        if session is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Session not found"
            )
        
        # Get sync history from metadata
        sync_history = session.session_metadata.get("sync_metadata", {})
        
        return {
            "session_id": session_id,
            "sync_history": sync_history,
            "total_syncs": len(sync_history.get("sync_features", [])),
            "last_sync": sync_history.get("last_sync"),
            "mobile_device": sync_history.get("mobile_device")
        }
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to get sync history: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to get sync history"
        )
