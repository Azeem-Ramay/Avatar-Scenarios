#!/usr/bin/env python3
"""
Embeddings setup script for Offline Avatar Scenario System
Initializes the vector database with demo data embeddings
"""

import asyncio
import sys
import os
from datetime import datetime

# Add the parent directory to the Python path
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.models.database import init_db, get_db
from app.models.models import Persona, Scenario, Memory
from app.services.memory_service import MemoryService
from sqlalchemy import select


async def setup_embeddings():
    """Set up embeddings for demo data"""
    print("🔧 Setting up embeddings for demo data...")
    
    try:
        # Initialize database
        await init_db()
        print("✅ Database initialized")
        
        # Get database session
        async for db in get_db():
            # Initialize memory service
            memory_service = MemoryService()
            print("✅ Memory service initialized")
            
            # Get all personas
            persona_stmt = select(Persona)
            persona_result = await db.execute(persona_stmt)
            personas = persona_result.scalars().all()
            
            print(f"📝 Processing {len(personas)} personas...")
            
            # Create embeddings for persona descriptions and backgrounds
            for persona in personas:
                # Create memory for persona description
                description_memory = {
                    "persona_id": persona.id,
                    "memory_type": "persona",
                    "content": f"Persona: {persona.name} - {persona.description}",
                    "relevance_score": 0.9
                }
                
                await memory_service.create_memory(db, description_memory)
                
                # Create memory for persona background if available
                if persona.background:
                    background_memory = {
                        "persona_id": persona.id,
                        "memory_type": "persona",
                        "content": f"Background: {persona.background}",
                        "relevance_score": 0.8
                    }
                    
                    await memory_service.create_memory(db, background_memory)
                
                # Create memories for persona traits
                for trait_name, trait_value in persona.traits.items():
                    trait_memory = {
                        "persona_id": persona.id,
                        "memory_type": "persona",
                        "content": f"Trait: {persona.name} has {trait_name}: {trait_value}",
                        "relevance_score": 0.7
                    }
                    
                    await memory_service.create_memory(db, trait_memory)
                
                # Create memories for persona preferences
                for pref_name, pref_value in persona.preferences.items():
                    pref_memory = {
                        "persona_id": persona.id,
                        "memory_type": "persona",
                        "content": f"Preference: {persona.name} prefers {pref_name}: {pref_value}",
                        "relevance_score": 0.6
                    }
                    
                    await memory_service.create_memory(db, pref_memory)
            
            print("✅ Persona embeddings created")
            
            # Get all scenarios
            scenario_stmt = select(Scenario)
            scenario_result = await db.execute(scenario_stmt)
            scenarios = scenario_result.scalars().all()
            
            print(f"🎭 Processing {len(scenarios)} scenarios...")
            
            # Create embeddings for scenario descriptions and states
            for scenario in scenarios:
                # Create memory for scenario description
                scenario_memory = {
                    "persona_id": personas[0].id,  # Associate with first persona for demo
                    "memory_type": "semantic",
                    "content": f"Scenario: {scenario.name} - {scenario.description}",
                    "relevance_score": 0.9
                }
                
                await memory_service.create_memory(db, scenario_memory)
                
                # Create memories for scenario states
                for state in scenario.states:
                    state_memory = {
                        "persona_id": personas[0].id,  # Associate with first persona for demo
                        "memory_type": "semantic",
                        "content": f"State: {scenario.name} - {state['name']}: {state['description']}",
                        "relevance_score": 0.8
                    }
                    
                    await memory_service.create_memory(db, state_memory)
                    
                    # Create memories for state transitions
                    for transition in state.get('transitions', []):
                        transition_memory = {
                            "persona_id": personas[0].id,  # Associate with first persona for demo
                            "memory_type": "semantic",
                            "content": f"Transition: {scenario.name} - {state['name']} -> {transition['to']} when {transition['condition']}",
                            "relevance_score": 0.7
                        }
                        
                        await memory_service.create_memory(db, transition_memory)
                
                # Create memories for persona influences
                for influence, description in scenario.persona_influences.items():
                    influence_memory = {
                        "persona_id": personas[0].id,  # Associate with first persona for demo
                        "memory_type": "semantic",
                        "content": f"Influence: In {scenario.name}, {influence} {description}",
                        "relevance_score": 0.6
                    }
                    
                    await memory_service.create_memory(db, influence_memory)
            
            print("✅ Scenario embeddings created")
            
            # Get all existing memories
            memory_stmt = select(Memory)
            memory_result = await db.execute(memory_stmt)
            memories = memory_result.scalars().all()
            
            print(f"🧠 Total memories in system: {len(memories)}")
            
            # Get vector database stats
            vector_stats = memory_service.get_index_stats()
            print(f"📊 Vector database stats: {vector_stats}")
            
            print("\n" + "=" * 50)
            print("🎉 Embeddings setup completed successfully!")
            print("The vector database is now ready for semantic search and memory retrieval.")
            print("\nYou can now:")
            print("1. Test memory search functionality")
            print("2. Create sessions and see memory influence on responses")
            print("3. Monitor memory performance in the admin dashboard")
            
            break
    
    except Exception as e:
        print(f"❌ Embeddings setup failed: {e}")
        import traceback
        traceback.print_exc()
        sys.exit(1)


async def test_embeddings():
    """Test the embeddings functionality"""
    print("\n🧪 Testing embeddings functionality...")
    
    try:
        async for db in get_db():
            memory_service = MemoryService()
            
            # Test search for a customer service related query
            test_query = "customer is upset about delivery"
            print(f"🔍 Testing search for: '{test_query}'")
            
            # Search memories for first persona
            persona_stmt = select(Persona).limit(1)
            persona_result = await db.execute(persona_stmt)
            persona = persona_result.scalar_one_or_none()
            
            if persona:
                memories = await memory_service.search_memories(
                    db, test_query, persona.id, limit=3
                )
                
                print(f"✅ Found {len(memories)} relevant memories:")
                for i, memory in enumerate(memories, 1):
                    print(f"   {i}. {memory['content'][:100]}... (Score: {memory['similarity_score']:.3f})")
            else:
                print("❌ No personas found for testing")
            
            break
    
    except Exception as e:
        print(f"❌ Embeddings test failed: {e}")


async def main():
    """Main function"""
    print("🚀 Setting up Embeddings for Offline Avatar Scenario System")
    print("=" * 60)
    
    await setup_embeddings()
    await test_embeddings()


if __name__ == "__main__":
    asyncio.run(main())
