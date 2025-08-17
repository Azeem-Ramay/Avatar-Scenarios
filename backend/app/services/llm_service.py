import httpx
import asyncio
import time
import logging
from typing import Dict, Any, Optional, List
from app.core.config import settings
from app.schemas.schemas import PersonaResponse, ScenarioResponse

logger = logging.getLogger(__name__)


class LLMService:
    """Service for interacting with Ollama LLM models"""
    
    def __init__(self):
        self.base_url = settings.ollama_base_url
        self.model = settings.ollama_model
        self.timeout = settings.ollama_timeout
        self.client = httpx.AsyncClient(timeout=self.timeout)
    
    async def __aenter__(self):
        return self
    
    async def __aexit__(self, exc_type, exc_val, exc_tb):
        await self.client.aclose()
    
    async def health_check(self) -> bool:
        """Check if Ollama service is healthy"""
        try:
            response = await self.client.get(f"{self.base_url}/api/tags", timeout=10.0)
            if response.status_code == 200:
                logger.info("Ollama health check successful")
                return True
            else:
                logger.warning(f"Ollama health check failed with status: {response.status_code}")
                return False
        except httpx.ConnectError as e:
            logger.error(f"Ollama connection failed - service may not be running: {e}")
            return False
        except httpx.TimeoutException as e:
            logger.error(f"Ollama health check timeout: {e}")
            return False
        except Exception as e:
            logger.error(f"Ollama health check failed: {e}")
            return False
    
    async def list_models(self) -> List[Dict[str, Any]]:
        """List available models"""
        try:
            response = await self.client.get(f"{self.base_url}/api/tags")
            if response.status_code == 200:
                data = response.json()
                return data.get("models", [])
            return []
        except Exception as e:
            logger.error(f"Failed to list models: {e}")
            return []
    
    async def generate_response(
        self,
        prompt: str,
        persona: PersonaResponse,
        scenario: ScenarioResponse,
        current_state: str,
        session_memories: List[Dict[str, Any]] = None,
        system_context: str = None
    ) -> Dict[str, Any]:
        """Generate AI response using the LLM"""
        start_time = time.time()
        
        logger.info(f"Starting LLM response generation for persona: {persona.name if persona else 'None'}")
        logger.info(f"Scenario: {scenario.name if scenario else 'None'}")
        logger.info(f"Current state: {current_state}")
        logger.info(f"User prompt: {prompt[:100]}...")
        
        # Temporarily disable health check to debug the issue
        # if not await self.health_check():
        #     logger.error("Ollama health check failed before generating response")
        #     return {
        #         "response": "I apologize, but the AI service is currently unavailable. Please check if Ollama is running and try again.",
        #         "tokens_used": 0,
        #         "latency_ms": 0,
        #         "model": self.model,
        #         "error": "Ollama health check failed"
        #     }
        
        # Retry logic for Ollama requests
        for attempt in range(settings.ollama_retry_attempts):
            try:
                # Build the prompt with context
                full_prompt = self._build_prompt(
                    prompt, persona, scenario, current_state, 
                    session_memories, system_context
                )
                
                logger.info(f"Built full prompt length: {len(full_prompt)} characters")
                logger.debug(f"Full prompt preview: {full_prompt[:200]}...")
                
                # Prepare the request payload
                payload = {
                    "model": self.model,
                    "prompt": full_prompt,
                    "stream": False,
                    "options": {
                        "temperature": 0.5,  # Reduced for more focused responses
                        "top_p": 0.8,        # Reduced for faster generation
                        "max_tokens": 200,    # Reduced from 500 for faster response
                        "top_k": 20,         # Added for faster generation
                        "repeat_penalty": 1.1 # Prevent repetition
                    }
                }
                
                logger.info(f"Making Ollama request (attempt {attempt + 1}/{settings.ollama_retry_attempts})")
                logger.debug(f"Request URL: {self.base_url}/api/generate")
                logger.debug(f"Request payload: {payload}")
                
                # Make the request to Ollama
                response = await self.client.post(
                    f"{self.base_url}/api/generate",
                    json=payload,
                    timeout=self.timeout
                )
                
                logger.info(f"Ollama response status: {response.status_code}")
                
                if response.status_code != 200:
                    error_detail = f"Ollama API error: {response.status_code}"
                    try:
                        error_body = response.json()
                        if "error" in error_body:
                            error_detail += f" - {error_body['error']}"
                    except:
                        pass
                    raise Exception(error_detail)
                
                result = response.json()
                end_time = time.time()
                latency_ms = (end_time - start_time) * 1000
                
                # Extract response and metrics
                ai_response = result.get("response", "")
                tokens_used = len(result.get("response", "").split())
                
                logger.info(f"LLM response generated in {latency_ms:.2f}ms, tokens: {tokens_used}")
                logger.debug(f"AI response: {ai_response[:100]}...")
                
                return {
                    "response": ai_response,
                    "tokens_used": tokens_used,
                    "latency_ms": latency_ms,
                    "model": self.model,
                    "prompt_tokens": len(full_prompt.split()),
                    "total_tokens": tokens_used + len(full_prompt.split())
                }
                
            except httpx.ConnectError as e:
                logger.error(f"Ollama connection error (attempt {attempt + 1}/{settings.ollama_retry_attempts}): {e}")
                if attempt < settings.ollama_retry_attempts - 1:
                    await asyncio.sleep(settings.ollama_retry_delay)
                    continue
                else:
                    logger.error("All retry attempts failed for Ollama connection")
                    break
            except httpx.TimeoutException as e:
                logger.error(f"Ollama timeout error (attempt {attempt + 1}/{settings.ollama_retry_attempts}): {e}")
                if attempt < settings.ollama_retry_attempts - 1:
                    await asyncio.sleep(settings.ollama_retry_delay)
                    continue
                else:
                    logger.error("All retry attempts failed for Ollama timeout")
                    break
            except Exception as e:
                logger.error(f"Ollama error (attempt {attempt + 1}/{settings.ollama_retry_attempts}): {e}")
                if attempt < settings.ollama_retry_attempts - 1:
                    await asyncio.sleep(settings.ollama_retry_delay)
                    continue
                else:
                    logger.error("All retry attempts failed for Ollama")
                    break
        
        # If we get here, all retry attempts failed
        end_time = time.time()
        latency_ms = (end_time - start_time) * 1000
        
        logger.error(f"All {settings.ollama_retry_attempts} retry attempts failed for Ollama")
        
        return {
            "response": "I apologize, but I'm experiencing technical difficulties. Please check if Ollama is running and try again.",
            "tokens_used": 0,
            "latency_ms": latency_ms,
            "model": self.model,
            "error": "All retry attempts failed"
        }
    
    def _build_prompt(
        self,
        user_input: str,
        persona: PersonaResponse,
        scenario: ScenarioResponse,
        current_state: str,
        session_memories: List[Dict[str, Any]] = None,
        system_context: str = None
    ) -> str:
        """Build the complete prompt with all context"""
        
        # Base system prompt
        prompt_parts = [
            f"You are {persona.name or 'an AI assistant'}, a {persona.description or 'helpful AI'}.",
            f"Current scenario: {scenario.name or 'general conversation'}",
            f"Current state: {current_state or 'conversation'}",
            "",
        ]
        
        # Add persona traits if available
        if persona.traits and isinstance(persona.traits, dict) and len(persona.traits) > 0:
            prompt_parts.append("Persona traits:")
            for trait, value in persona.traits.items():
                prompt_parts.append(f"- {trait}: {value}")
            prompt_parts.append("")
        
        # Add persona background if available
        if persona.background:
            prompt_parts.extend([
                "Background:",
                persona.background,
                ""
            ])
        
        # Add current state description - handle both dict and list formats
        current_state_description = ""
        if hasattr(scenario, 'states') and scenario.states:
            if isinstance(scenario.states, dict):
                # Dictionary format
                current_state_description = scenario.states.get(current_state, f"State: {current_state}")
            elif isinstance(scenario.states, list):
                # List format
                current_state_obj = next(
                    (s for s in scenario.states if hasattr(s, 'id') and s.id == current_state), 
                    None
                )
                if current_state_obj and hasattr(current_state_obj, 'description'):
                    current_state_description = current_state_obj.description
        
        if current_state_description:
            prompt_parts.extend([
                f"Current state context: {current_state_description}",
                ""
            ])
        
        # Add session memories if available
        if session_memories and isinstance(session_memories, list) and len(session_memories) > 0:
            prompt_parts.extend([
                "Recent context and memories:",
                *[f"- {mem.get('content', 'No content')} (relevance: {mem.get('relevance_score', 0.8):.2f})" for mem in session_memories[:3] if isinstance(mem, dict)],
                "",
                "Use these memories to inform your response and maintain consistency with previous interactions."
            ])
        
        # Add persona influence based on current state - handle both formats
        if hasattr(scenario, 'persona_influences') and scenario.persona_influences and isinstance(scenario.persona_influences, dict) and len(scenario.persona_influences) > 0:
            prompt_parts.extend([
                "Persona influences:",
                *[f"- {trait}: {influence}" for trait, influence in scenario.persona_influences.items()],
                "Adapt your response based on these influences.",
                ""
            ])
        
        # Add system context if provided
        if system_context:
            prompt_parts.extend([
                "System context:",
                system_context,
                ""
            ])
        
        # Add user input
        prompt_parts.extend([
            "User input:",
            user_input,
            "",
            "Response:"
        ])
        
        return "\n".join(prompt_parts)
    
    async def evaluate_state_transition(
        self,
        user_input: str,
        ai_response: str,
        current_state: str,
        scenario: ScenarioResponse,
        persona: PersonaResponse
    ) -> Dict[str, Any]:
        """Evaluate which state transition should occur"""
        
        try:
            # First, verify Ollama is healthy
            if not await self.health_check():
                logger.error("Ollama health check failed before state transition evaluation")
                return {
                    "new_state": current_state,
                    "transition_condition": "ollama_unavailable",
                    "confidence": 0.0
                }
            
            # Build transition evaluation prompt
            transition_prompt = self._build_transition_prompt(
                user_input, ai_response, current_state, scenario, persona
            )
            
            payload = {
                "model": self.model,
                "prompt": transition_prompt,
                "stream": False,
                "options": {
                    "temperature": 0.3,  # Lower temperature for more deterministic decisions
                    "top_p": 0.8,
                    "max_tokens": 200
                }
            }
            
            logger.info(f"Evaluating state transition for state: {current_state}")
            logger.debug(f"Transition prompt: {transition_prompt[:200]}...")
            
            response = await self.client.post(
                f"{self.base_url}/api/generate",
                json=payload,
                timeout=self.timeout
            )
            
            logger.info(f"State transition evaluation response status: {response.status_code}")
            
            if response.status_code != 200:
                error_detail = f"Ollama API error: {response.status_code}"
                try:
                    error_body = response.json()
                    if "error" in error_body:
                        error_detail += f" - {error_body['error']}"
                except:
                    pass
                raise Exception(error_detail)
            
            result = response.json()
            transition_text = result.get("response", "").strip()
            
            logger.debug(f"State transition response: {transition_text}")
            
            # Parse the transition decision
            transition_info = self._parse_transition_response(
                transition_text, current_state, scenario
            )
            
            logger.info(f"State transition: {current_state} -> {transition_info['new_state']} (confidence: {transition_info['confidence']})")
            
            return transition_info
            
        except Exception as e:
            logger.error(f"State transition evaluation failed: {e}")
            # Default to staying in current state
            return {
                "new_state": current_state,
                "transition_condition": "error_fallback",
                "confidence": 0.0
            }
    
    def _build_transition_prompt(
        self,
        user_input: str,
        ai_response: str,
        current_state: str,
        scenario: ScenarioResponse,
        persona: PersonaResponse
    ) -> str:
        """Build prompt for state transition evaluation"""
        
        current_state_obj = next(
            (s for s in scenario.states if s.id == current_state), 
            None
        )
        
        if not current_state_obj:
            return ""
        
        prompt_parts = [
            "You are evaluating a state transition in a conversation scenario.",
            f"Current state: {current_state} - {current_state_obj.description}",
            "",
            "Available transitions:"
        ]
        
        for transition in current_state_obj.transitions:
            target_state = next(
                (s for s in scenario.states if s.id == transition.to), 
                None
            )
            if target_state:
                prompt_parts.append(
                    f"- To: {target_state.name} ({transition.to}) - Condition: {transition.condition}"
                )
        
        prompt_parts.extend([
            "",
            "Conversation context:",
            f"User: {user_input}",
            f"AI ({persona.name}): {ai_response}",
            "",
            "Based on this conversation, determine the next state.",
            "Respond with only: STATE_ID|CONDITION|CONFIDENCE_SCORE",
            "Example: investigation|customer_upset|0.85"
        ])
        
        return "\n".join(prompt_parts)
    
    def _parse_transition_response(
        self,
        response: str,
        current_state: str,
        scenario: ScenarioResponse
    ) -> Dict[str, Any]:
        """Parse the LLM's transition decision"""
        
        try:
            # Expected format: STATE_ID|CONDITION|CONFIDENCE
            parts = response.split("|")
            if len(parts) >= 2:
                new_state = parts[0].strip()
                condition = parts[1].strip()
                confidence = float(parts[2].strip()) if len(parts) > 2 else 0.8
                
                # Validate the new state exists
                valid_states = [s.id for s in scenario.states]
                if new_state not in valid_states:
                    logger.warning(f"Invalid state transition to: {new_state}")
                    return {
                        "new_state": current_state,
                        "transition_condition": "invalid_state",
                        "confidence": 0.0
                    }
                
                return {
                    "new_state": new_state,
                    "transition_condition": condition,
                    "confidence": confidence
                }
            
            # Fallback if parsing fails
            return {
                "new_state": current_state,
                "transition_condition": "parse_error",
                "confidence": 0.0
            }
            
        except Exception as e:
            logger.error(f"Failed to parse transition response: {e}")
            return {
                "new_state": current_state,
                "transition_condition": "parse_error",
                "confidence": 0.0
            }
    


    async def close(self):
        """Close the HTTP client"""
        await self.client.aclose()
