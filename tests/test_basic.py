#!/usr/bin/env python3
"""
Basic tests for Offline Avatar Scenario System
"""

import pytest
import asyncio
import sys
import os

# Add the parent directory to the Python path
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.core.config import settings
from app.models.database import init_db, close_db
from app.services.llm_service import LLMService
from app.services.memory_service import MemoryService
from app.services.scenario_service import ScenarioService


class TestConfiguration:
    """Test configuration settings"""
    
    def test_settings_loaded(self):
        """Test that settings are properly loaded"""
        assert settings.app_name == "Offline Avatar Scenario System"
        assert settings.app_version == "1.0.0"
        assert settings.ollama_base_url == "http://localhost:11434"
        assert settings.database_url == "sqlite:///./data/avatar_system.db"
    
    def test_environment_overrides(self):
        """Test environment variable overrides"""
        # Test that settings can be overridden
        assert hasattr(settings, 'debug')
        assert hasattr(settings, 'log_level')
        assert hasattr(settings, 'admin_token')


class TestDatabase:
    """Test database functionality"""
    
    @pytest.mark.asyncio
    async def test_database_connection(self):
        """Test database connection and initialization"""
        try:
            await init_db()
            assert True  # If we get here, connection succeeded
        except Exception as e:
            pytest.fail(f"Database connection failed: {e}")
        finally:
            await close_db()


class TestServices:
    """Test service functionality"""
    
    def test_llm_service_initialization(self):
        """Test LLM service initialization"""
        try:
            llm_service = LLMService()
            assert llm_service.base_url == settings.ollama_base_url
            assert llm_service.model == settings.ollama_model
            assert llm_service.timeout == settings.ollama_timeout
        except Exception as e:
            pytest.fail(f"LLM service initialization failed: {e}")
    
    def test_memory_service_initialization(self):
        """Test memory service initialization"""
        try:
            memory_service = MemoryService()
            # Check that the service initialized without errors
            assert memory_service is not None
        except Exception as e:
            pytest.fail(f"Memory service initialization failed: {e}")
    
    def test_scenario_service_initialization(self):
        """Test scenario service initialization"""
        try:
            llm_service = LLMService()
            memory_service = MemoryService()
            scenario_service = ScenarioService(llm_service, memory_service)
            assert scenario_service is not None
        except Exception as e:
            pytest.fail(f"Scenario service initialization failed: {e}")


class TestStateMachine:
    """Test state machine validation"""
    
    def test_valid_state_machine(self):
        """Test valid state machine structure"""
        from app.services.scenario_service import ScenarioService
        
        # Create a minimal valid state machine
        valid_states = [
            {
                "id": "start",
                "name": "Start",
                "description": "Starting state",
                "transitions": [
                    {
                        "to": "end",
                        "condition": "complete",
                        "probability": 1.0
                    }
                ]
            },
            {
                "id": "end",
                "name": "End",
                "description": "Ending state",
                "transitions": []
            }
        ]
        
        # Create service instance for testing
        llm_service = LLMService()
        memory_service = MemoryService()
        scenario_service = ScenarioService(llm_service, memory_service)
        
        # Test validation
        result = scenario_service._validate_state_machine(valid_states)
        assert result["valid"] is True
        assert "start" in result["initial_states"]
    
    def test_invalid_state_machine(self):
        """Test invalid state machine structure"""
        from app.services.scenario_service import ScenarioService
        
        # Create an invalid state machine (missing transitions)
        invalid_states = [
            {
                "id": "start",
                "name": "Start",
                "description": "Starting state",
                "transitions": []
            },
            {
                "id": "end",
                "name": "End",
                "description": "Ending state",
                "transitions": []
            }
        ]
        
        # Create service instance for testing
        llm_service = LLMService()
        memory_service = MemoryService()
        scenario_service = ScenarioService(llm_service, memory_service)
        
        # Test validation
        result = scenario_service._validate_state_machine(invalid_states)
        assert result["valid"] is False
        assert "No initial state found" in result["error"]


class TestMemorySystem:
    """Test memory system functionality"""
    
    def test_memory_service_stats(self):
        """Test memory service statistics"""
        try:
            memory_service = MemoryService()
            stats = memory_service.get_index_stats()
            assert "status" in stats
            assert stats["status"] in ["active", "not_initialized", "error"]
        except Exception as e:
            pytest.fail(f"Memory service stats failed: {e}")


if __name__ == "__main__":
    # Run basic tests
    print("🧪 Running basic tests...")
    
    # Test configuration
    test_config = TestConfiguration()
    test_config.test_settings_loaded()
    test_config.test_environment_overrides()
    print("✅ Configuration tests passed")
    
    # Test services
    test_services = TestServices()
    test_services.test_llm_service_initialization()
    test_services.test_memory_service_initialization()
    test_services.test_scenario_service_initialization()
    print("✅ Service tests passed")
    
    # Test state machine
    test_sm = TestStateMachine()
    test_sm.test_valid_state_machine()
    test_sm.test_invalid_state_machine()
    print("✅ State machine tests passed")
    
    # Test memory system
    test_memory = TestMemorySystem()
    test_memory.test_memory_service_stats()
    print("✅ Memory system tests passed")
    
    print("\n🎉 All basic tests passed!")
