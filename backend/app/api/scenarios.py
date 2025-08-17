from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from typing import List
import logging

from app.models.database import get_db
from app.schemas.schemas import (
    ScenarioCreate, ScenarioUpdate, ScenarioResponse
)
from app.services.scenario_service import ScenarioService
from app.services.llm_service import LLMService
from app.services.memory_service import MemoryService
from app.models.models import Scenario
from sqlalchemy import select

logger = logging.getLogger(__name__)

router = APIRouter()


@router.post("/", response_model=ScenarioResponse, status_code=status.HTTP_201_CREATED)
async def create_scenario(
    scenario_data: ScenarioCreate,
    db: AsyncSession = Depends(get_db)
):
    """Create a new scenario with state machine definition"""
    try:
        # Initialize services
        llm_service = LLMService()
        memory_service = MemoryService()
        scenario_service = ScenarioService(llm_service, memory_service)
        
        # Create scenario
        scenario = await scenario_service.create_scenario(db, scenario_data)
        
        logger.info(f"Created scenario: {scenario.name}")
        return scenario
        
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e)
        )
    except Exception as e:
        logger.error(f"Failed to create scenario: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to create scenario"
        )


@router.get("/", response_model=List[ScenarioResponse])
async def list_scenarios(
    db: AsyncSession = Depends(get_db),
    limit: int = 100,
    offset: int = 0
):
    """List all available scenarios"""
    try:
        # Initialize services
        llm_service = LLMService()
        memory_service = MemoryService()
        scenario_service = ScenarioService(llm_service, memory_service)
        
        scenarios = await scenario_service.list_scenarios(db)
        
        # Apply pagination
        return scenarios[offset:offset + limit]
        
    except Exception as e:
        logger.error(f"Failed to list scenarios: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to list scenarios"
        )


@router.get("/{scenario_id}", response_model=ScenarioResponse)
async def get_scenario(
    scenario_id: str,
    db: AsyncSession = Depends(get_db)
):
    """Get a specific scenario by ID"""
    try:
        # Initialize services
        llm_service = LLMService()
        memory_service = MemoryService()
        scenario_service = ScenarioService(llm_service, memory_service)
        
        scenario = await scenario_service.get_scenario(db, scenario_id)
        
        if scenario is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Scenario not found"
            )
        
        return scenario
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to get scenario: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to get scenario"
        )


@router.put("/{scenario_id}", response_model=ScenarioResponse)
async def update_scenario(
    scenario_id: str,
    scenario_data: ScenarioUpdate,
    db: AsyncSession = Depends(get_db)
):
    """Update an existing scenario"""
    try:
        # Initialize services
        llm_service = LLMService()
        memory_service = MemoryService()
        scenario_service = ScenarioService(llm_service, memory_service)
        
        scenario = await scenario_service.update_scenario(db, scenario_id, scenario_data)
        
        if scenario is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Scenario not found"
            )
        
        logger.info(f"Updated scenario: {scenario.name}")
        return scenario
        
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e)
        )
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to update scenario: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to update scenario"
        )


@router.delete("/{scenario_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_scenario(
    scenario_id: str,
    db: AsyncSession = Depends(get_db)
):
    """Delete a scenario"""
    try:
        # Initialize services
        llm_service = LLMService()
        memory_service = MemoryService()
        scenario_service = ScenarioService(llm_service, memory_service)
        
        success = await scenario_service.delete_scenario(db, scenario_id)
        
        if not success:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Scenario not found"
            )
        
        logger.info(f"Deleted scenario: {scenario_id}")
        
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e)
        )
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to delete scenario: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to delete scenario"
        )


@router.get("/{scenario_id}/states")
async def get_scenario_states(
    scenario_id: str,
    db: AsyncSession = Depends(get_db)
):
    """Get all states for a specific scenario"""
    try:
        # Initialize services
        llm_service = LLMService()
        memory_service = MemoryService()
        scenario_service = ScenarioService(llm_service, memory_service)
        
        scenario = await scenario_service.get_scenario(db, scenario_id)
        
        if scenario is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Scenario not found"
            )
        
        return {
            "scenario_id": scenario.id,
            "scenario_name": scenario.name,
            "states": scenario.states
        }
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to get scenario states: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to get scenario states"
        )


@router.get("/{scenario_id}/transitions")
async def get_scenario_transitions(
    scenario_id: str,
    db: AsyncSession = Depends(get_db)
):
    """Get all transitions for a specific scenario"""
    try:
        # Initialize services
        llm_service = LLMService()
        memory_service = MemoryService()
        scenario_service = ScenarioService(llm_service, memory_service)
        
        scenario = await scenario_service.get_scenario(db, scenario_id)
        
        if scenario is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Scenario not found"
            )
        
        # Extract all transitions
        transitions = []
        for state in scenario.states:
            for transition in state.transitions:
                transitions.append({
                    "from_state": state.id,
                    "from_state_name": state.name,
                    "to_state": transition.to,
                    "condition": transition.condition,
                    "probability": transition.probability
                })
        
        return {
            "scenario_id": scenario.id,
            "scenario_name": scenario.name,
            "total_transitions": len(transitions),
            "transitions": transitions
        }
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to get scenario transitions: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to get scenario transitions"
        )


@router.get("/{scenario_id}/available-transitions/{state_id}")
async def get_available_transitions(
    scenario_id: str,
    state_id: str,
    db: AsyncSession = Depends(get_db)
):
    """Get available transitions from a specific state"""
    try:
        # Initialize services
        llm_service = LLMService()
        memory_service = MemoryService()
        scenario_service = ScenarioService(llm_service, memory_service)
        
        scenario = await scenario_service.get_scenario(db, scenario_id)
        
        if scenario is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Scenario not found"
            )
        
        # Get available transitions
        transitions = scenario_service.get_available_transitions(scenario, state_id)
        
        if not transitions:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"No transitions found from state: {state_id}"
            )
        
        return {
            "scenario_id": scenario.id,
            "scenario_name": scenario.name,
            "current_state": state_id,
            "available_transitions": transitions
        }
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to get available transitions: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to get available transitions"
        )


@router.get("/{scenario_id}/analytics")
async def get_scenario_analytics(
    scenario_id: str,
    db: AsyncSession = Depends(get_db)
):
    """Get analytics for a specific scenario"""
    try:
        # Initialize services
        llm_service = LLMService()
        memory_service = MemoryService()
        scenario_service = ScenarioService(llm_service, memory_service)
        
        analytics = await scenario_service.get_scenario_analytics(db, scenario_id)
        
        if not analytics:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Scenario not found or no analytics available"
            )
        
        return analytics
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to get scenario analytics: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to get scenario analytics"
        )


@router.post("/{scenario_id}/validate")
async def validate_scenario(
    scenario_id: str,
    db: AsyncSession = Depends(get_db)
):
    """Validate a scenario's state machine structure"""
    try:
        # Initialize services
        llm_service = LLMService()
        memory_service = MemoryService()
        scenario_service = ScenarioService(llm_service, memory_service)
        
        scenario = await scenario_service.get_scenario(db, scenario_id)
        
        if scenario is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Scenario not found"
            )
        
        # Validate state machine
        validation_result = scenario_service._validate_state_machine(scenario.states)
        
        return {
            "scenario_id": scenario.id,
            "scenario_name": scenario.name,
            "validation_result": validation_result,
            "is_valid": validation_result["valid"]
        }
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to validate scenario: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to validate scenario"
        )


@router.get("/{scenario_id}/persona-influences")
async def get_persona_influences(
    scenario_id: str,
    db: AsyncSession = Depends(get_db)
):
    """Get persona influences for a specific scenario"""
    try:
        # Initialize services
        llm_service = LLMService()
        memory_service = MemoryService()
        scenario_service = ScenarioService(llm_service, memory_service)
        
        scenario = await scenario_service.get_scenario(db, scenario_id)
        
        if scenario is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Scenario not found"
            )
        
        return {
            "scenario_id": scenario.id,
            "scenario_name": scenario.name,
            "persona_influences": scenario.persona_influences
        }
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to get persona influences: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to get persona influences"
        )


@router.patch("/{scenario_id}/persona-influences")
async def update_persona_influences(
    scenario_id: str,
    influences_update: dict,
    db: AsyncSession = Depends(get_db)
):
    """Update persona influences for a specific scenario"""
    try:
        # Initialize services
        llm_service = LLMService()
        memory_service = MemoryService()
        scenario_service = ScenarioService(llm_service, memory_service)
        
        scenario = await scenario_service.get_scenario(db, scenario_id)
        
        if scenario is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Scenario not found"
            )
        
        # Update persona influences
        if "persona_influences" in influences_update:
            scenario.persona_influences.update(influences_update["persona_influences"])
        
        await db.commit()
        await db.refresh(scenario)
        
        logger.info(f"Updated persona influences for scenario: {scenario.name}")
        return {
            "scenario_id": scenario.id,
            "scenario_name": scenario.name,
            "persona_influences": scenario.persona_influences
        }
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to update persona influences: {e}")
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to update persona influences"
        )
