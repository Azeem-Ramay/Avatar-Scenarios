from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any, Union
from datetime import datetime
import uuid


# Base schemas
class BaseSchema(BaseModel):
    class Config:
        from_attributes = True
        json_encoders = {
            datetime: lambda v: v.isoformat(),
            uuid.UUID: lambda v: str(v)
        }


# Persona schemas
class PersonaBase(BaseSchema):
    name: str = Field(..., min_length=1, max_length=100)
    description: str = Field(..., min_length=1)
    avatar_url: Optional[str] = None
    traits: Dict[str, Any] = Field(default_factory=dict)
    preferences: Dict[str, Any] = Field(default_factory=dict)
    background: Optional[str] = None


class PersonaCreate(PersonaBase):
    pass


class PersonaUpdate(BaseSchema):
    name: Optional[str] = Field(None, min_length=1, max_length=100)
    description: Optional[str] = Field(None, min_length=1)
    avatar_url: Optional[str] = None
    traits: Optional[Dict[str, Any]] = None
    preferences: Optional[Dict[str, Any]] = None
    background: Optional[str] = None


class PersonaResponse(PersonaBase):
    id: str
    created_at: datetime
    updated_at: Optional[datetime] = None


# Scenario schemas
class StateTransition(BaseSchema):
    to: str = Field(..., description="Target state ID")
    condition: str = Field(..., description="Transition condition")
    probability: float = Field(..., ge=0.0, le=1.0, description="Transition probability")


class ScenarioState(BaseSchema):
    id: str = Field(..., description="Unique state identifier")
    name: str = Field(..., description="Human-readable state name")
    description: str = Field(..., description="State description")
    transitions: List[StateTransition] = Field(default_factory=list)
    persona_influences: Dict[str, str] = Field(default_factory=dict)


class ScenarioBase(BaseSchema):
    name: str = Field(..., min_length=1, max_length=100)
    description: str = Field(..., min_length=1)
    states: Union[List[ScenarioState], Dict[str, Any]] = Field(..., description="State machine definition - can be list of states or simple JSON")
    persona_influences: Dict[str, str] = Field(default_factory=dict)


class ScenarioCreate(ScenarioBase):
    pass


class ScenarioUpdate(BaseSchema):
    name: Optional[str] = Field(None, min_length=1, max_length=100)
    description: Optional[str] = Field(None, min_length=1)
    states: Optional[List[ScenarioState]] = None
    persona_influences: Optional[Dict[str, str]] = None


class ScenarioResponse(ScenarioBase):
    id: str
    created_at: datetime
    updated_at: Optional[datetime] = None


# Session schemas
class SessionBase(BaseSchema):
    persona_id: str
    scenario_id: str
    current_state: str
    status: str = Field(default="active", pattern="^(active|paused|completed)$")
    session_metadata: Dict[str, Any] = Field(default_factory=dict)


class SessionCreate(SessionBase):
    pass


class SessionUpdate(BaseSchema):
    current_state: Optional[str] = None
    status: Optional[str] = Field(None, pattern="^(active|paused|completed)$")
    session_metadata: Optional[Dict[str, Any]] = None


class SessionResponse(SessionBase):
    id: str
    created_at: datetime
    updated_at: Optional[datetime] = None
    persona: PersonaResponse
    scenario: ScenarioResponse


# Turn schemas
class TurnBase(BaseSchema):
    session_id: str
    turn_number: int = Field(..., ge=1)
    user_input: str = Field(..., min_length=1)
    ai_response: str = Field(..., min_length=1)
    state_before: str
    state_after: str
    transition_condition: Optional[str] = None
    tokens_used: int = Field(default=0, ge=0)
    latency_ms: float = Field(default=0.0, ge=0.0)
    memory_hits: List[Dict[str, Any]] = Field(default_factory=list)


class TurnCreate(TurnBase):
    pass


class TurnResponse(TurnBase):
    id: str
    created_at: datetime


# Memory schemas
class MemoryBase(BaseSchema):
    persona_id: str
    session_id: Optional[str] = None
    memory_type: str = Field(..., pattern="^(persona|session|semantic)$")
    content: str = Field(..., min_length=1)
    embedding: Optional[List[float]] = None
    relevance_score: float = Field(default=1.0, ge=0.0, le=1.0)


class MemoryCreate(MemoryBase):
    pass


class MemoryUpdate(BaseSchema):
    content: Optional[str] = Field(None, min_length=1)
    embedding: Optional[List[float]] = None
    relevance_score: Optional[float] = Field(None, ge=0.0, le=1.0)


class MemoryResponse(MemoryBase):
    id: str
    access_count: int
    last_accessed: Optional[datetime] = None
    created_at: datetime


# Interaction schemas
class InteractionRequest(BaseSchema):
    session_id: Optional[str] = None  # Optional since it's in the URL path
    user_input: str = Field(..., min_length=1, max_length=1000)
    inject_event: Optional[str] = None


class InteractionResponse(BaseSchema):
    session_id: str
    turn_id: str
    ai_response: str
    new_state: str
    transition_condition: Optional[str] = None
    tokens_used: int
    latency_ms: float
    memory_hits: List[Dict[str, Any]]
    timestamp: datetime


# Admin schemas
class AdminLogBase(BaseSchema):
    action: str = Field(..., min_length=1, max_length=100)
    resource_type: str = Field(..., min_length=1, max_length=50)
    resource_id: Optional[str] = None
    admin_user: str = Field(..., min_length=1, max_length=100)
    details: Dict[str, Any] = Field(default_factory=dict)
    ip_address: Optional[str] = None


class AdminLogResponse(BaseSchema):
    id: str
    action: str
    resource_type: str
    created_at: datetime
    details: Optional[Dict[str, Any]] = None


class SystemMetricsBase(BaseSchema):
    metric_name: str = Field(..., min_length=1, max_length=100)
    metric_value: float
    metric_unit: Optional[str] = Field(None, max_length=20)
    tags: Dict[str, Any] = Field(default_factory=dict)


class SystemMetricsResponse(BaseSchema):
    active_sessions: int
    total_sessions: int
    total_interactions: int
    avg_response_time: float
    system_status: str
    ollama_status: str
    database_status: str
    vector_db_status: str


# QR Code schemas
class QRCodeRequest(BaseSchema):
    session_id: str
    mobile_features: List[str] = Field(default_factory=list)


class QRCodeResponse(BaseSchema):
    qr_code_url: str
    session_id: str
    expires_at: datetime


# Export schemas
class ExportRequest(BaseSchema):
    session_ids: List[str] = Field(..., min_items=1)
    format: str = Field(default="csv", pattern="^(csv|json)$")
    include_metrics: bool = Field(default=True)


class ExportResponse(BaseSchema):
    download_url: str
    file_size: int
    expires_at: datetime


# Health check schemas
class HealthCheck(BaseSchema):
    status: str
    timestamp: datetime
    services: Dict[str, str]
    version: str


# Error schemas
class ErrorResponse(BaseSchema):
    error: str
    detail: Optional[str] = None
    timestamp: datetime = Field(default_factory=datetime.now)


class EventInjectionRequest(BaseModel):
    event: str
    description: Optional[str] = None
    priority: Optional[str] = "normal"  # low, normal, high, critical
