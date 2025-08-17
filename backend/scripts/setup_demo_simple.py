#!/usr/bin/env python3
"""
Simplified demo setup script for Offline Avatar Scenario System
"""

import asyncio
import sys
import os
from datetime import datetime
from pathlib import Path

def setup_environment():
    """Set up the environment for the script to run"""
    # Get the absolute path to the project root
    current_file = Path(__file__).resolve()
    backend_dir = current_file.parent
    project_root = backend_dir.parent
    
    print(f"📁 Current file: {current_file}")
    print(f"📁 Backend directory: {backend_dir}")
    print(f"📁 Project root: {project_root}")
    
    # Change to project root
    os.chdir(project_root)
    print(f"📁 Working directory: {os.getcwd()}")
    
    # Add backend to Python path
    sys.path.insert(0, str(backend_dir))
    
    return project_root, backend_dir

async def test_database_connection():
    """Test if we can connect to the database"""
    try:
        from app.core.config import settings
        print(f"✅ Config loaded successfully")
        print(f"🗄️  Database URL: {settings.database_url}")
        
        from app.models.database import init_db
        print(f"✅ Database module imported successfully")
        
        await init_db()
        print(f"✅ Database initialized successfully")
        
        return True
    except Exception as e:
        print(f"❌ Database test failed: {e}")
        return False

async def main():
    """Main function"""
    print("🚀 Simplified Demo Setup")
    print("=" * 30)
    
    try:
        # Setup environment
        project_root, backend_dir = setup_environment()
        
        # Test database connection
        if not await test_database_connection():
            print("❌ Database connection failed")
            return False
        
        print("✅ All tests passed!")
        return True
        
    except Exception as e:
        print(f"❌ Setup failed: {e}")
        import traceback
        traceback.print_exc()
        return False

if __name__ == "__main__":
    success = asyncio.run(main())
    sys.exit(0 if success else 1)
