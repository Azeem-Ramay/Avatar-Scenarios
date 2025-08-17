#!/usr/bin/env python3
"""
Simple database test script to check what data exists
"""

import asyncio
import sys
import os

# Add the backend directory to the Python path
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from app.core.database import AsyncSessionLocal
from app.models.models import Session, Persona, Scenario
from sqlalchemy import select

async def test_database():
    """Test the database connection and check for data"""
    async with AsyncSessionLocal() as db:
        try:
            print("🔍 Testing database connection...")
            
            # Check if we can connect
            result = await db.execute(select(1))
            print("✅ Database connection successful")
            
            # Check for personas
            print("\n🔍 Checking for personas...")
            persona_result = await db.execute(select(Persona))
            personas = persona_result.scalars().all()
            print(f"Found {len(personas)} personas:")
            for persona in personas:
                print(f"  - {persona.name}: {persona.description}")
                print(f"    Traits: {persona.traits}")
            
            # Check for scenarios
            print("\n🔍 Checking for scenarios...")
            scenario_result = await db.execute(select(Scenario))
            scenarios = scenario_result.scalars().all()
            print(f"Found {len(scenarios)} scenarios:")
            for scenario in scenarios:
                print(f"  - {scenario.name}: {scenario.description}")
                print(f"    States: {scenario.states}")
            
            # Check for sessions
            print("\n🔍 Checking for sessions...")
            session_result = await db.execute(select(Session))
            sessions = session_result.scalars().all()
            print(f"Found {len(sessions)} sessions:")
            for session in sessions:
                print(f"  - Session {session.id}")
                print(f"    Persona ID: {session.persona_id}")
                print(f"    Scenario ID: {session.scenario_id}")
                print(f"    Current State: {session.current_state}")
                print(f"    Status: {session.status}")
            
            if not personas:
                print("\n⚠️  No personas found in database!")
                print("You need to create at least one persona first.")
            
            if not scenarios:
                print("\n⚠️  No scenarios found in database!")
                print("You need to create at least one scenario first.")
            
            if not sessions:
                print("\n⚠️  No sessions found in database!")
                print("You need to create a session first.")
            
        except Exception as e:
            print(f"❌ Database test failed: {e}")
            import traceback
            traceback.print_exc()

if __name__ == "__main__":
    asyncio.run(test_database())
