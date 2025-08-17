from pydantic_settings import BaseSettings
from typing import Optional
import os
from pathlib import Path


class Settings(BaseSettings):
    # Application settings
    app_name: str = "Offline Avatar Scenario System"
    app_version: str = "1.0.0"
    debug: bool = False
    
    # Server settings
    host: str = "0.0.0.0"
    port: int = 8000
    
    # Database settings - Use absolute path to ensure it works from any directory
    # Get the backend directory (where main.py is located)
    backend_dir: Path = Path(__file__).parent.parent.parent
    database_url: str = f"sqlite:///{Path(__file__).parent.parent.parent / 'data' / 'avatar_system.db'}"
    
    # Option to use fresh database (useful for development/testing)
    use_fresh_database: bool = False
    
    # Ollama LLM settings
    ollama_base_url: str = "http://localhost:11434"
    ollama_model: str = "llama2:7b"
    ollama_timeout: int = 120
    ollama_retry_attempts: int = 3
    ollama_retry_delay: int = 2
    
    # Vector database settings - Use absolute path
    vector_db_path: str = str(Path(__file__).parent.parent.parent / "data" / "faiss_index")
    vector_db_host: str = "localhost"
    vector_db_port: int = 6333
    
    # Redis settings
    redis_host: str = "localhost"
    redis_port: int = 6379
    redis_db: int = 0
    
    # Security settings
    admin_token: str = "admin-secret-token-change-in-production"
    secret_key: str = "your-secret-key-change-in-production"
    algorithm: str = "HS256"
    access_token_expire_minutes: int = 30
    
    # Logging settings
    log_level: str = "INFO"
    log_format: str = "json"
    
    # Memory settings
    max_memory_entries: int = 1000
    memory_similarity_threshold: float = 0.7
    
    # Scenario settings
    max_scenario_states: int = 10
    max_session_turns: int = 100
    
    # Monitoring settings
    metrics_enabled: bool = True
    health_check_interval: int = 30
    
    class Config:
        env_file = ".env"
        case_sensitive = False


# Global settings instance
settings = Settings()

# Environment-specific overrides
if os.getenv("ENVIRONMENT") == "production":
    settings.debug = False
    settings.log_level = "WARNING"
elif os.getenv("ENVIRONMENT") == "development":
    settings.debug = True
    settings.log_level = "DEBUG"

# Handle fresh database option
if settings.use_fresh_database:
    db_path = Path(settings.database_url.replace("sqlite:///", ""))
    if db_path.exists():
        # Create backup
        backup_path = db_path.with_suffix('.db.backup')
        import shutil
        shutil.copy2(db_path, backup_path)
        print(f"📁 Database backed up to: {backup_path}")
        # Remove old database
        db_path.unlink()
        print(f"🗑️  Old database removed: {db_path}")
