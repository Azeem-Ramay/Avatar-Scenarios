#!/usr/bin/env python3
"""
Demo setup script for Offline Avatar Scenario System
Creates sample personas and scenarios for testing
"""

import asyncio
import sys
import os
from datetime import datetime
from pathlib import Path
import uuid

# Get the project root directory (two levels up from this script)
script_dir = Path(__file__).parent
backend_dir = script_dir.parent
project_root = backend_dir.parent

# Add the backend directory to Python path
sys.path.insert(0, str(backend_dir))

# Change to project root to ensure relative paths work
os.chdir(project_root)

print(f"📁 Script directory: {script_dir}")
print(f"📁 Backend directory: {backend_dir}")
print(f"📁 Project root: {project_root}")
print(f"📁 Current working directory: {os.getcwd()}")

try:
    from app.models.database import init_db, get_db
    from app.models.models import Persona, Scenario, Memory
    from app.schemas.schemas import PersonaCreate, ScenarioCreate, MemoryCreate
    from app.services.memory_service import MemoryService
    from sqlalchemy import select
    print("✅ Successfully imported required modules")
except ImportError as e:
    print(f"❌ Import error: {e}")
    print("🔍 Make sure you're running this from the project root directory")
    sys.exit(1)


async def create_demo_personas(db):
    """Create demo personas"""
    print("Creating demo personas...")
    
    # Check if personas already exist
    existing_personas_result = await db.execute(select(Persona))
    existing_personas = existing_personas_result.scalars().first()
    if existing_personas:
        print("✅ Demo personas already exist, skipping creation")
        result = await db.execute(select(Persona))
        return result.scalars().all()
    
    # Create demo personas
    personas = [
        Persona(
            id=str(uuid.uuid4()),
            name="Sarah Chen",
            description="Experienced customer service representative with a calm and empathetic approach",
            avatar_url="/static/avatars/sarah_chen.png",
            traits={
                "empathy_level": "high",
                "experience_years": "5",
                "communication_style": "patient",
                "problem_solving": "analytical",
                "stress_tolerance": "high",
                "cultural_sensitivity": "excellent"
            },
            preferences={
                "resolution_priority": "customer_satisfaction",
                "escalation_threshold": "moderate",
                "follow_up_frequency": "immediate"
            },
            background="Sarah has worked in customer service for 5 years, specializing in handling difficult customer situations. She has a background in psychology and is known for her ability to de-escalate tense situations while maintaining professionalism."
        ),
        Persona(
            id=str(uuid.uuid4()),
            name="Marcus Rodriguez",
            description="Technical support specialist with deep technical knowledge and systematic troubleshooting approach",
            avatar_url="/static/avatars/marcus_rodriguez.png",
            traits={
                "technical_expertise": "expert",
                "troubleshooting_method": "systematic",
                "patience_level": "moderate",
                "explanation_style": "detailed",
                "problem_escalation": "efficient",
                "documentation_quality": "excellent"
            },
            preferences={
                "solution_approach": "step_by_step",
                "technical_detail_level": "adaptive",
                "escalation_criteria": "technical_complexity"
            },
            background="Marcus has 8 years of experience in technical support, with certifications in multiple technologies. He excels at breaking down complex technical issues into understandable steps for customers."
        )
    ]
    
    db.add_all(personas)
    await db.commit()
    print(f"✅ Created {len(personas)} demo personas")
    return personas


async def create_demo_scenarios(db):
    """Create demo scenarios"""
    print("Creating demo scenarios...")
    
    # Check if scenarios already exist
    existing_scenarios_result = await db.execute(select(Scenario))
    existing_scenarios = existing_scenarios_result.scalars().first()
    if existing_scenarios:
        print("✅ Demo scenarios already exist, skipping creation")
        result = await db.execute(select(Scenario))
        return result.scalars().all()
    
    # Scenario 1: Customer Service Escalation
    escalation_scenario = ScenarioCreate(
        name="Customer Service Escalation",
        description="Handle escalated customer service issues with empathy and problem-solving skills",
        states=[
            {
                "id": "initial",
                "name": "Initial Contact",
                "description": "Customer contacts with escalated issue",
                "transitions": [
                    {"to": "investigation", "condition": "customer_upset", "probability": 0.7},
                    {"to": "escalation", "condition": "complex_issue", "probability": 0.3}
                ],
                "persona_influences": {
                    "empathy_level": "affects_response_tone",
                    "experience_years": "affects_solution_complexity"
                }
            },
            {
                "id": "investigation",
                "name": "Investigation",
                "description": "Gather information about the issue",
                "transitions": [
                    {"to": "resolution", "condition": "issue_understood", "probability": 0.6},
                    {"to": "escalation", "condition": "requires_specialist", "probability": 0.4}
                ],
                "persona_influences": {
                    "communication_style": "affects_question_approach",
                    "problem_solving": "affects_investigation_depth"
                }
            },
            {
                "id": "resolution",
                "name": "Resolution",
                "description": "Provide solution to the customer",
                "transitions": [
                    {"to": "follow_up", "condition": "solution_accepted", "probability": 0.8},
                    {"to": "escalation", "condition": "solution_rejected", "probability": 0.2}
                ],
                "persona_influences": {
                    "stress_tolerance": "affects_escalation_timing",
                    "cultural_sensitivity": "affects_solution_presentation"
                }
            },
            {
                "id": "follow_up",
                "name": "Follow Up",
                "description": "Ensure customer satisfaction and document",
                "transitions": [
                    {"to": "complete", "condition": "customer_satisfied", "probability": 0.9},
                    {"to": "escalation", "condition": "customer_unsatisfied", "probability": 0.1}
                ],
                "persona_influences": {
                    "follow_up_frequency": "affects_timing",
                    "resolution_priority": "affects_approach"
                }
            },
            {
                "id": "escalation",
                "name": "Escalation",
                "description": "Escalate to supervisor or specialist",
                "transitions": [
                    {"to": "complete", "condition": "escalation_complete", "probability": 1.0}
                ],
                "persona_influences": {
                    "escalation_threshold": "affects_timing",
                    "stress_tolerance": "affects_approach"
                }
            },
            {
                "id": "complete",
                "name": "Complete",
                "description": "Session completed",
                "transitions": [],
                "persona_influences": {
                    "documentation_quality": "affects_case_closure"
                }
            }
        ],
        persona_influences={
            "empathy_level": "affects_response_tone",
            "experience_years": "affects_solution_complexity",
            "stress_tolerance": "affects_escalation_timing"
        }
    )
    
    # Scenario 2: Technical Issue Resolution
    tech_scenario = ScenarioCreate(
        name="Technical Issue Resolution",
        description="Resolve technical support issues with systematic troubleshooting approach",
        states=[
            {
                "id": "initial",
                "name": "Initial Contact",
                "description": "Customer reports technical issue",
                "transitions": [
                    {"to": "diagnosis", "condition": "issue_described", "probability": 0.8},
                    {"to": "escalation", "condition": "complex_issue", "probability": 0.2}
                ],
                "persona_influences": {
                    "technical_expertise": "affects_initial_assessment",
                    "patience_level": "affects_approach"
                }
            },
            {
                "id": "diagnosis",
                "name": "Diagnosis",
                "description": "Analyze and diagnose the technical issue",
                "transitions": [
                    {"to": "troubleshooting", "condition": "issue_identified", "probability": 0.7},
                    {"to": "escalation", "condition": "requires_specialist", "probability": 0.3}
                ],
                "persona_influences": {
                    "troubleshooting_method": "affects_diagnosis_approach",
                    "technical_expertise": "affects_diagnosis_depth"
                }
            },
            {
                "id": "troubleshooting",
                "name": "Troubleshooting",
                "description": "Guide customer through troubleshooting steps",
                "transitions": [
                    {"to": "resolution", "condition": "issue_resolved", "probability": 0.6},
                    {"to": "escalation", "condition": "requires_advanced_help", "probability": 0.4}
                ],
                "persona_influences": {
                    "explanation_style": "affects_customer_understanding",
                    "patience_level": "affects_approach"
                }
            },
            {
                "id": "resolution",
                "name": "Resolution",
                "description": "Resolve the technical issue",
                "transitions": [
                    {"to": "verification", "condition": "solution_implemented", "probability": 0.8},
                    {"to": "escalation", "condition": "solution_failed", "probability": 0.2}
                ],
                "persona_influences": {
                    "problem_escalation": "affects_timing",
                    "documentation_quality": "affects_solution_recording"
                }
            },
            {
                "id": "verification",
                "name": "Verification",
                "description": "Verify the issue is resolved",
                "transitions": [
                    {"to": "complete", "condition": "issue_resolved", "probability": 0.9},
                    {"to": "troubleshooting", "condition": "issue_persists", "probability": 0.1}
                ],
                "persona_influences": {
                    "documentation_quality": "affects_verification_process"
                }
            },
            {
                "id": "escalation",
                "name": "Escalation",
                "description": "Escalate complex technical issues",
                "transitions": [
                    {"to": "complete", "condition": "escalation_complete", "probability": 1.0}
                ],
                "persona_influences": {
                    "escalation_criteria": "affects_timing",
                    "problem_escalation": "affects_approach"
                }
            },
            {
                "id": "complete",
                "name": "Complete",
                "description": "Session completed",
                "transitions": [],
                "persona_influences": {
                    "documentation_quality": "affects_case_closure"
                }
            }
        ],
        persona_influences={
            "technical_expertise": "affects_troubleshooting_depth",
            "explanation_style": "affects_customer_education",
            "documentation_quality": "affects_case_closure"
        }
    )
    
    # Create scenarios in database
    scenarios = []
    for scenario_data in [escalation_scenario, tech_scenario]:
        # Convert Pydantic objects to dictionaries for JSON storage
        states_dict = [state.model_dump() for state in scenario_data.states]
        persona_influences_dict = scenario_data.persona_influences.model_dump() if hasattr(scenario_data.persona_influences, 'model_dump') else scenario_data.persona_influences
        
        scenario = Scenario(
            name=scenario_data.name,
            description=scenario_data.description,
            states=states_dict,
            persona_influences=persona_influences_dict
        )
        db.add(scenario)
        scenarios.append(scenario)
    
    await db.commit()
    
    # Refresh to get IDs
    for scenario in scenarios:
        await db.refresh(scenario)
    
    print(f"✅ Created {len(scenarios)} scenarios:")
    for scenario in scenarios:
        print(f"   - {scenario.name} (ID: {scenario.id}) with {len(scenario.states)} states")
    
    return scenarios


async def create_demo_memories(db, personas):
    """Create demo memories for personas"""
    print("Creating demo memories...")
    
    # Check if memories already exist
    existing_memories_result = await db.execute(select(Memory))
    existing_memories = existing_memories_result.scalars().first()
    if existing_memories:
        print("✅ Demo memories already exist, skipping creation")
        result = await db.execute(select(Memory))
        return len(result.scalars().all())
    
    memory_service = MemoryService()
    
    # Memories for Sarah Chen (CSR)
    sarah_memories = [
        {
            "persona_id": personas[0].id,
            "memory_type": "persona",
            "content": "Customer was very patient during troubleshooting",
            "relevance_score": 0.8
        },
        {
            "persona_id": personas[0].id,
            "memory_type": "persona",
            "content": "Successfully de-escalated angry customer about billing issue",
            "relevance_score": 0.9
        },
        {
            "persona_id": personas[0].id,
            "memory_type": "persona",
            "content": "Customer appreciated detailed explanation of refund process",
            "relevance_score": 0.7
        }
    ]
    
    # Memories for Marcus Rodriguez (Tech Support)
    marcus_memories = [
        {
            "persona_id": personas[1].id,
            "memory_type": "persona",
            "content": "Resolved network connectivity issue by checking DNS settings",
            "relevance_score": 0.8
        },
        {
            "persona_id": personas[1].id,
            "memory_type": "persona",
            "content": "Escalated complex database corruption issue to DBA team",
            "relevance_score": 0.9
        },
        {
            "persona_id": personas[1].id,
            "memory_type": "persona",
            "content": "Customer learned to prevent future software conflicts",
            "relevance_score": 0.6
        }
    ]
    
    # Create memories in database
    all_memories = sarah_memories + marcus_memories
    memories_created = 0
    
    for memory_data in all_memories:
        # Create memory using the service
        memory_create = MemoryCreate(
            persona_id=memory_data["persona_id"],
            memory_type=memory_data["memory_type"],
            content=memory_data["content"],
            relevance_score=memory_data["relevance_score"]
        )
        
        await memory_service.create_memory(db, memory_create)
        memories_created += 1
    
    print(f"✅ Created {memories_created} demo memories")
    return memories_created


async def main():
    """Main demo setup function"""
    print("🚀 Setting up Offline Avatar Scenario System Demo")
    print("=" * 50)
    
    try:
        # Check database file accessibility
        db_path = Path("data/avatar_system.db")
        print(f"🗄️  Database path: {db_path.absolute()}")
        
        # Check if data directory exists and is writable
        data_dir = db_path.parent
        if not data_dir.exists():
            print(f"📁 Creating data directory: {data_dir}")
            data_dir.mkdir(parents=True, exist_ok=True)
        
        # Check if we can write to the data directory
        try:
            test_file = data_dir / "test_write.tmp"
            test_file.write_text("test")
            test_file.unlink()  # Clean up
            print("✅ Data directory is writable")
        except Exception as e:
            print(f"❌ Data directory is not writable: {e}")
            sys.exit(1)
        
        # Check database file
        if db_path.exists():
            print(f"✅ Database file exists: {db_path}")
            # Check if it's readable
            try:
                with open(db_path, 'rb') as f:
                    f.read(1)
                print("✅ Database file is readable")
            except Exception as e:
                print(f"❌ Database file is not readable: {e}")
                sys.exit(1)
        else:
            print(f"📝 Database file will be created: {db_path}")
        
        # Initialize database
        print("🔧 Initializing database...")
        await init_db()
        print("✅ Database initialized")
        
        # Get database session
        print("🔌 Getting database session...")
        async for db in get_db():
            # Create demo personas
            print("👥 Creating demo personas...")
            personas = await create_demo_personas(db)
            
            # Create demo scenarios
            print("🎭 Creating demo scenarios...")
            scenarios = await create_demo_scenarios(db)
            
            # Create demo memories
            print("🧠 Creating demo memories...")
            memories = await create_demo_memories(db, personas)
            
            print("\n" + "=" * 50)
            print("🎉 Demo setup completed successfully!")
            print(f"📊 Created {len(personas)} personas, {len(scenarios)} scenarios, and {memories} memories")
            print("\nYou can now:")
            print("1. Start the backend server: python main.py")
            print("2. Access the API documentation: http://localhost:8000/docs")
            print("3. Test the personas and scenarios endpoints")
            print("4. Create sessions and interact with the system")
            
            break
    
    except Exception as e:
        print(f"❌ Demo setup failed: {e}")
        print(f"🔍 Error type: {type(e).__name__}")
        print(f"📝 Error details: {str(e)}")
        
        # Print additional debugging info
        import traceback
        print("\n📋 Full traceback:")
        traceback.print_exc()
        
        sys.exit(1)


if __name__ == "__main__":
    asyncio.run(main())
