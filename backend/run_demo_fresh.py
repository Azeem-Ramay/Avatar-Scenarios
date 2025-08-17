#!/usr/bin/env python3
"""
Run demo setup with fresh database
"""

import os
import sys
import subprocess
from pathlib import Path

def main():
    """Main function"""
    print("🚀 Running Demo Setup with Fresh Database")
    print("=" * 45)
    
    # Set environment variables for fresh database
    os.environ['USE_FRESH_DATABASE'] = 'true'
    os.environ['ENVIRONMENT'] = 'development'
    os.environ['DEBUG'] = 'true'
    
    print("🔧 Environment variables set:")
    print(f"   USE_FRESH_DATABASE: {os.environ.get('USE_FRESH_DATABASE')}")
    print(f"   ENVIRONMENT: {os.environ.get('ENVIRONMENT')}")
    print(f"   DEBUG: {os.environ.get('DEBUG')}")
    
    # Get the path to the demo script
    current_file = Path(__file__).resolve()
    demo_script = current_file.parent / "scripts" / "setup_demo.py"
    
    if not demo_script.exists():
        print(f"❌ Demo script not found: {demo_script}")
        return False
    
    print(f"📜 Running demo script: {demo_script}")
    
    try:
        # Run the demo script
        result = subprocess.run([sys.executable, str(demo_script)], 
                              env=os.environ, 
                              cwd=current_file.parent.parent,
                              check=True)
        
        print("✅ Demo setup completed successfully!")
        return True
        
    except subprocess.CalledProcessError as e:
        print(f"❌ Demo setup failed with exit code: {e.returncode}")
        return False
    except Exception as e:
        print(f"❌ Failed to run demo script: {e}")
        return False

if __name__ == "__main__":
    success = main()
    sys.exit(0 if success else 1)
