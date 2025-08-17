from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from typing import List
import logging

from app.models.database import get_db
from app.schemas.schemas import (
    PersonaCreate, PersonaUpdate, PersonaResponse,
    MemoryCreate, MemoryResponse
)
from app.services.memory_service import MemoryService
from app.models.models import Persona
from sqlalchemy import select

logger = logging.getLogger(__name__)

router = APIRouter()


@router.post("", response_model=PersonaResponse, status_code=status.HTTP_201_CREATED)
async def create_persona(
    persona_data: PersonaCreate,
    db: AsyncSession = Depends(get_db)
):
    """Create a new AI persona"""
    try:
        # Check if persona with same name already exists
        stmt = select(Persona).where(Persona.name == persona_data.name)
        result = await db.execute(stmt)
        existing_persona = result.scalar_one_or_none()
        
        if existing_persona:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Persona with name '{persona_data.name}' already exists"
            )
        
        # Create persona
        persona = Persona(
            name=persona_data.name,
            description=persona_data.description,
            avatar_url=persona_data.avatar_url,
            traits=persona_data.traits,
            preferences=persona_data.preferences,
            background=persona_data.background
        )
        
        db.add(persona)
        await db.commit()
        await db.refresh(persona)
        
        logger.info(f"Created persona: {persona.name}")
        return PersonaResponse.from_orm(persona)
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to create persona: {e}")
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to create persona"
        )


@router.get("", response_model=List[PersonaResponse])
async def list_personas(
    db: AsyncSession = Depends(get_db),
    limit: int = 100,
    offset: int = 0
):
    """List all available personas"""
    try:
        from sqlalchemy import select
        
        stmt = select(Persona).order_by(Persona.created_at.desc()).limit(limit).offset(offset)
        result = await db.execute(stmt)
        personas = result.scalars().all()
        
        return [PersonaResponse.from_orm(persona) for persona in personas]
        
    except Exception as e:
        logger.error(f"Failed to list personas: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to list personas"
        )


@router.get("/{persona_id}", response_model=PersonaResponse)
async def get_persona(
    persona_id: str,
    db: AsyncSession = Depends(get_db)
):
    """Get a specific persona by ID"""
    try:
        stmt = select(Persona).where(Persona.id == persona_id)
        result = await db.execute(stmt)
        persona = result.scalar_one_or_none()
        
        if not persona:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Persona not found"
            )
        
        return PersonaResponse.from_orm(persona)
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to get persona: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to get persona"
        )


@router.put("/{persona_id}", response_model=PersonaResponse)
async def update_persona(
    persona_id: str,
    persona_data: PersonaUpdate,
    db: AsyncSession = Depends(get_db)
):
    """Update an existing persona"""
    try:
        stmt = select(Persona).where(Persona.id == persona_id)
        result = await db.execute(stmt)
        persona = result.scalar_one_or_none()
        
        if persona is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Persona not found"
            )
        
        # Update fields
        update_data = persona_data.dict(exclude_unset=True)
        for field, value in update_data.items():
            setattr(persona, field, value)
        
        await db.commit()
        await db.refresh(persona)
        
        logger.info(f"Updated persona: {persona.name}")
        return PersonaResponse.from_orm(persona)
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to update persona: {e}")
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to update persona"
        )


@router.delete("/{persona_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_persona(
    persona_id: str,
    db: AsyncSession = Depends(get_db)
):
    """Delete a persona"""
    try:
        stmt = select(Persona).where(Persona.id == persona_id)
        result = await db.execute(stmt)
        persona = result.scalar_one_or_none()
        
        if persona is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Persona not found"
            )
        
        # Check if persona is being used in any sessions
        from app.models.models import Session
        session_stmt = select(Session).where(Session.persona_id == persona_id)
        session_result = await db.execute(session_stmt)
        active_sessions = session_result.scalars().all()
        
        if active_sessions:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Cannot delete persona: {len(active_sessions)} active sessions"
            )
        
        await db.delete(persona)
        await db.commit()
        
        logger.info(f"Deleted persona: {persona.name}")
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to delete persona: {e}")
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to delete persona"
        )


@router.get("/{persona_id}/memories", response_model=List[MemoryResponse])
async def get_persona_memories(
    persona_id: str,
    db: AsyncSession = Depends(get_db),
    limit: int = 20
):
    """Get all memories for a specific persona"""
    try:
        # Verify persona exists
        stmt = select(Persona).where(Persona.id == persona_id)
        result = await db.execute(stmt)
        persona = result.scalar_one_or_none()
        
        if persona is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Persona not found"
            )
        
        # Get memories using memory service
        memory_service = MemoryService()
        memories = await memory_service.get_persona_memories(db, persona_id, limit)
        
        return memories
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to get persona memories: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to get persona memories"
        )


@router.post("/{persona_id}/memories", response_model=MemoryResponse, status_code=status.HTTP_201_CREATED)
async def create_persona_memory(
    persona_id: str,
    memory_data: MemoryCreate,
    db: AsyncSession = Depends(get_db)
):
    """Create a new memory for a persona"""
    try:
        # Verify persona exists
        stmt = select(Persona).where(Persona.id == persona_id)
        result = await db.execute(stmt)
        persona = result.scalar_one_or_none()
        
        if persona is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Persona not found"
            )
        
        # Ensure memory is associated with this persona
        memory_data.persona_id = persona_id
        
        # Create memory using memory service
        memory_service = MemoryService()
        memory = await memory_service.create_memory(db, memory_data)
        
        logger.info(f"Created memory for persona: {persona.name}")
        return memory
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to create persona memory: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to create persona memory"
        )


@router.get("/{persona_id}/traits")
async def get_persona_traits(
    persona_id: str,
    db: AsyncSession = Depends(get_db)
):
    """Get the traits of a specific persona"""
    try:
        stmt = select(Persona).where(Persona.id == persona_id)
        result = await db.execute(stmt)
        persona = result.scalar_one_or_none()
        
        if persona is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Persona not found"
            )
        
        return {
            "persona_id": persona.id,
            "name": persona.name,
            "traits": persona.traits,
            "preferences": persona.preferences
        }
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to get persona traits: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to get persona traits"
        )


@router.patch("/{persona_id}/traits")
async def update_persona_traits(
    persona_id: str,
    traits_update: dict,
    db: AsyncSession = Depends(get_db)
):
    """Update specific traits of a persona"""
    try:
        stmt = select(Persona).where(Persona.id == persona_id)
        result = await db.execute(stmt)
        persona = result.scalar_one_or_none()
        
        if persona is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Persona not found"
            )
        
        # Update traits
        if "traits" in traits_update:
            persona.traits.update(traits_update["traits"])
        
        if "preferences" in traits_update:
            persona.preferences.update(traits_update["preferences"])
        
        await db.commit()
        await db.refresh(persona)
        
        logger.info(f"Updated traits for persona: {persona.name}")
        return {
            "persona_id": persona.id,
            "name": persona.name,
            "traits": persona.traits,
            "preferences": persona.preferences
        }
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to update persona traits: {e}")
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to update persona traits"
        )
