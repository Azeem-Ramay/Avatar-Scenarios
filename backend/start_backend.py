#!/usr/bin/env python3
"""
Startup script for the Avatar Scenario System backend
Handles import issues gracefully and provides fallbacks
"""

import sys
import os
import uvicorn
from pathlib import Path

# Add the current directory to Python path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

def check_dependencies():
    """Check if all required dependencies are available"""
    print("🔍 Checking dependencies...")
    
    # Core dependencies
    try:
        import fastapi
        print("  ✅ FastAPI")
    except ImportError:
        print("  ❌ FastAPI not found")
        return False
    
    try:
        import sqlalchemy
        print("  ✅ SQLAlchemy")
    except ImportError:
        print("  ❌ SQLAlchemy not found")
        return False
    
    try:
        import aiosqlite
        print("  ✅ aiosqlite")
    except ImportError:
        print("  ❌ aiosqlite not found")
        return False
    
    # Optional dependencies
    try:
        import sentence_transformers
        print("  ✅ sentence-transformers")
    except ImportError:
        print("  ⚠️  sentence-transformers not available - memory features will be limited")
    
    try:
        import faiss
        print("  ✅ FAISS")
    except ImportError:
        print("  ⚠️  FAISS not available - vector search will be limited")
    
    return True

def create_minimal_app():
    """Create a minimal FastAPI app if the main app fails to import"""
    from fastapi import FastAPI
    from fastapi.middleware.cors import CORSMiddleware
    
    app = FastAPI(
        title="Avatar Scenario System (Minimal Mode)",
        description="Basic backend running with limited features",
        version="1.0.0"
    )
    
    # CORS middleware
    app.add_middleware(
        CORSMiddleware,
        allow_origins=["http://localhost:3000", "http://localhost:3001"],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    
    @app.get("/")
    async def root():
        return {"message": "Avatar Scenario System Backend (Minimal Mode)"}
    
    @app.get("/health")
    async def health_check():
        return {"status": "healthy", "mode": "minimal"}
    
    @app.get("/health/ollama")
    async def ollama_health_check():
        return {"status": "unknown", "mode": "minimal", "note": "Ollama check not available"}
    
    return app

def main():
    """Main startup function"""
    print("🚀 Starting Avatar Scenario System Backend...")
    
    # Check dependencies
    if not check_dependencies():
        print("❌ Critical dependencies missing. Please install required packages.")
        return
    
    # Try to import the main app
    try:
        print("\n📦 Loading main application...")
        from main import app
        print("  ✅ Main application loaded successfully")
        app_mode = "full"
    except ImportError as e:
        print(f"  ⚠️  Main application import failed: {e}")
        print("  🔧 Falling back to minimal mode...")
        app = create_minimal_app()
        app_mode = "minimal"
    except Exception as e:
        print(f"  ❌ Unexpected error loading main app: {e}")
        print("  🔧 Falling back to minimal mode...")
        app = create_minimal_app()
        app_mode = "minimal"
    
    # Start the server
    print(f"\n🌐 Starting server in {app_mode} mode...")
    print(f"   Host: 0.0.0.0")
    print(f"   Port: 8000")
    print(f"   Mode: {app_mode}")
    
    if app_mode == "minimal":
        print("\n⚠️  Running in minimal mode:")
        print("   - Basic endpoints available")
        print("   - Database features limited")
        print("   - AI features not available")
        print("   - Check logs for import issues")
    
    try:
        uvicorn.run(app, host="0.0.0.0", port=8000, log_level="info")
    except KeyboardInterrupt:
        print("\n🛑 Server stopped by user")
    except Exception as e:
        print(f"\n❌ Server error: {e}")

if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        print("\n🛑 Startup interrupted by user")
    except Exception as e:
        print(f"\n❌ Startup failed: {e}")
        import traceback
        traceback.print_exc()
