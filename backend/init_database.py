#!/usr/bin/env python3
"""
Database initialization script for Avatar Scenario System
Creates sample personas, scenarios, and initial data
"""

import sys
import os
import asyncio
from pathlib import Path

# Add the current directory to Python path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

async def init_database():
    """Initialize database with sample data"""
    try:
        print("🗄️  Initializing database...")
        
        # Import database components
        from app.core.database import init_db, get_db
        from app.models.models import Persona, Scenario, Session, Turn, Memory
        from sqlalchemy import select
        
        # Initialize database tables
        await init_db()
        print("  ✅ Database tables created")
        
        # Get database session
        async for db in get_db():
            try:
                # Check if data already exists
                result = await db.execute(select(Persona))
                existing_personas = result.scalars().all()
                
                if existing_personas:
                    print("  ℹ️  Database already has data, skipping initialization")
                    return
                
                print("  📝 Creating sample personas...")
                
                # Create sample personas
                personas = [
                    Persona(
                        name="Dr. Sarah Chen",
                        description="A brilliant neuroscientist specializing in memory research",
                        avatar_url="/avatars/sarah-chen.jpg",
                        traits={
                            "intelligence": "high",
                            "curiosity": "very high",
                            "patience": "medium",
                            "empathy": "high"
                        },
                        preferences={
                            "communication_style": "professional",
                            "detail_level": "comprehensive",
                            "interaction_frequency": "moderate"
                        },
                        background="Leading researcher at Stanford Neuroscience Institute"
                    ),
                    Persona(
                        name="Marcus Rodriguez",
                        description="A charismatic startup founder and tech innovator",
                        avatar_url="/avatars/marcus-rodriguez.jpg",
                        traits={
                            "leadership": "high",
                            "creativity": "very high",
                            "risk_tolerance": "high",
                            "optimism": "very high"
                        },
                        preferences={
                            "communication_style": "casual",
                            "detail_level": "overview",
                            "interaction_frequency": "frequent"
                        },
                        background="Serial entrepreneur with 3 successful exits"
                    ),
                    Persona(
                        name="Professor Elena Petrov",
                        description="A wise philosophy professor with deep insights into human nature",
                        avatar_url="/avatars/elena-petrov.jpg",
                        traits={
                            "wisdom": "very high",
                            "reflection": "high",
                            "openness": "high",
                            "compassion": "very high"
                        },
                        preferences={
                            "communication_style": "contemplative",
                            "detail_level": "philosophical",
                            "interaction_frequency": "thoughtful"
                        },
                        background="Distinguished professor at Oxford University"
                    )
                ]
                
                for persona in personas:
                    db.add(persona)
                
                print("  📝 Creating sample scenarios...")
                
                # Create sample scenarios
                scenarios = [
                    Scenario(
                        name="Memory Research Collaboration",
                        description="A collaborative research project exploring new memory enhancement techniques",
                        states={
                            "initial": "Project kickoff meeting",
                            "planning": "Research methodology discussion",
                            "execution": "Data collection and analysis",
                            "review": "Results evaluation and next steps"
                        },
                        persona_influences={
                            "Dr. Sarah Chen": "Expertise in neuroscience",
                            "Marcus Rodriguez": "Innovation and funding",
                            "Professor Elena Petrov": "Ethical considerations"
                        }
                    ),
                    Scenario(
                        name="Startup Mentorship",
                        description="A mentorship session for early-stage startup founders",
                        states={
                            "initial": "Founder introduction and pitch",
                            "analysis": "Business model evaluation",
                            "guidance": "Strategic advice and recommendations",
                            "planning": "Action plan development"
                        },
                        persona_influences={
                            "Marcus Rodriguez": "Entrepreneurial experience",
                            "Dr. Sarah Chen": "Research methodology",
                            "Professor Elena Petrov": "Ethical business practices"
                        }
                    ),
                    Scenario(
                        name="Philosophical Discussion",
                        description="A deep philosophical conversation about consciousness and AI",
                        states={
                            "initial": "Topic introduction and context",
                            "exploration": "Deep dive into philosophical concepts",
                            "debate": "Multiple perspectives and arguments",
                            "synthesis": "Finding common ground and insights"
                        },
                        persona_influences={
                            "Professor Elena Petrov": "Philosophical expertise",
                            "Dr. Sarah Chen": "Scientific perspective",
                            "Marcus Rodriguez": "Practical applications"
                        }
                    )
                ]
                
                for scenario in scenarios:
                    db.add(scenario)
                
                # Commit all changes
                await db.commit()
                print("  ✅ Sample data created successfully")
                
                # Verify data
                result = await db.execute(select(Persona))
                personas_count = len(result.scalars().all())
                result = await db.execute(select(Scenario))
                scenarios_count = len(result.scalars().all())
                
                print(f"  📊 Database now contains:")
                print(f"     - {personas_count} personas")
                print(f"     - {scenarios_count} scenarios")
                
            except Exception as e:
                await db.rollback()
                print(f"  ❌ Error creating sample data: {e}")
                raise
            finally:
                await db.close()
                
    except Exception as e:
        print(f"❌ Database initialization failed: {e}")
        import traceback
        traceback.print_exc()
        return False
    
    return True

if __name__ == "__main__":
    print("🚀 Avatar Scenario System - Database Initialization")
    print("=" * 50)
    
    try:
        success = asyncio.run(init_database())
        if success:
            print("\n🎉 Database initialization completed successfully!")
            print("You can now start the backend and frontend.")
        else:
            print("\n❌ Database initialization failed!")
            sys.exit(1)
    except KeyboardInterrupt:
        print("\n🛑 Initialization interrupted by user")
        sys.exit(1)
    except Exception as e:
        print(f"\n❌ Unexpected error: {e}")
        sys.exit(1)
