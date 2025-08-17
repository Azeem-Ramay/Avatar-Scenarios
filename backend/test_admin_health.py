import asyncio
import sys
sys.path.append('.')

from app.models.database import get_db
from app.models.models import Session, Turn, Persona, Scenario
from sqlalchemy import select, func
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

async def test_admin_health():
    """Test the admin health check functionality"""
    try:
        async for db in get_db():
            print("✅ Database connection successful")
            
            # Test each table
            try:
                session_count = await db.execute(select(func.count(Session.id)))
                total_sessions = session_count.scalar()
                print(f"✅ Sessions table: {total_sessions} records")
            except Exception as e:
                print(f"❌ Sessions table error: {e}")
            
            try:
                turn_count = await db.execute(select(func.count(Turn.id)))
                total_turns = turn_count.scalar()
                print(f"✅ Turns table: {total_turns} records")
            except Exception as e:
                print(f"❌ Turns table error: {e}")
            
            try:
                persona_count = await db.execute(select(func.count(Persona.id)))
                total_personas = persona_count.scalar()
                print(f"✅ Personas table: {total_personas} records")
            except Exception as e:
                print(f"❌ Personas table error: {e}")
            
            try:
                scenario_count = await db.execute(select(func.count(Scenario.id)))
                total_scenarios = scenario_count.scalar()
                print(f"✅ Scenarios table: {total_scenarios} records")
            except Exception as e:
                print(f"❌ Scenarios table error: {e}")
            
            # Test memory service
            try:
                from app.services.memory_service import MemoryService
                memory_service = MemoryService()
                memory_stats = memory_service.get_index_stats()
                print(f"✅ Memory service: {memory_stats}")
            except Exception as e:
                print(f"❌ Memory service error: {e}")
            
            break  # Only test the first db session
            
    except Exception as e:
        print(f"❌ Database connection error: {e}")
        logger.error(f"Database connection failed: {e}")

if __name__ == "__main__":
    asyncio.run(test_admin_health())
