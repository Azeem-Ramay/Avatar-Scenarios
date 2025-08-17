from sqlalchemy import Column, Integer, String, Text, DateTime, Float, Boolean, JSON, ForeignKey
from sqlalchemy.orm import relationship
from app.models.base import Base
import uuid
from datetime import datetime


class Persona(Base):
    """Persona model representing AI characters"""
    __tablename__ = "personas"
    
    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    name = Column(String(100), nullable=False, unique=True)
    description = Column(Text, nullable=False)
    avatar_url = Column(String(500))
    traits = Column(JSON, nullable=False, default=dict)
    preferences = Column(JSON, nullable=False, default=dict)
    background = Column(Text)
    created_at = Column(DateTime(timezone=True), default=datetime.utcnow)
    updated_at = Column(DateTime(timezone=True), default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Relationships
    memories = relationship("Memory", back_populates="persona")
    sessions = relationship("Session", back_populates="persona")


class Scenario(Base):
    """Scenario model representing conversation flows"""
    __tablename__ = "scenarios"
    
    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    name = Column(String(100), nullable=False, unique=True)
    description = Column(Text, nullable=False)
    states = Column(JSON, nullable=False)  # State machine definition
    persona_influences = Column(JSON, nullable=False, default=dict)
    created_at = Column(DateTime(timezone=True), default=datetime.utcnow)
    updated_at = Column(DateTime(timezone=True), default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Relationships
    sessions = relationship("Session", back_populates="scenario")


class Session(Base):
    """Session model representing conversation sessions"""
    __tablename__ = "sessions"
    
    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    persona_id = Column(String, ForeignKey("personas.id"), nullable=False)
    scenario_id = Column(String, ForeignKey("scenarios.id"), nullable=False)
    current_state = Column(String(100), nullable=False)
    status = Column(String(20), default="active")  # active, paused, completed
    session_metadata = Column(JSON, nullable=False, default=dict)
    created_at = Column(DateTime(timezone=True), default=datetime.utcnow)
    updated_at = Column(DateTime(timezone=True), default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Relationships
    persona = relationship("Persona", back_populates="sessions")
    scenario = relationship("Scenario", back_populates="sessions")
    turns = relationship("Turn", back_populates="session")
    memories = relationship("Memory", back_populates="session")


class Turn(Base):
    """Turn model representing individual conversation turns"""
    __tablename__ = "turns"
    
    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    session_id = Column(String, ForeignKey("sessions.id"), nullable=False)
    turn_number = Column(Integer, nullable=False)
    user_input = Column(Text, nullable=False)
    ai_response = Column(Text, nullable=False)
    state_before = Column(String(100), nullable=False)
    state_after = Column(String(100), nullable=False)
    transition_condition = Column(String(100))
    tokens_used = Column(Integer, default=0)
    latency_ms = Column(Float, default=0.0)
    memory_hits = Column(JSON, default=list)
    created_at = Column(DateTime(timezone=True), default=datetime.utcnow)
    
    # Relationships
    session = relationship("Session", back_populates="turns")


class Memory(Base):
    """Memory model representing stored memories"""
    __tablename__ = "memories"
    
    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    persona_id = Column(String, ForeignKey("personas.id"), nullable=False)
    session_id = Column(String, ForeignKey("sessions.id"), nullable=True)
    memory_type = Column(String(50), nullable=False)  # persona, session, semantic
    content = Column(Text, nullable=False)
    embedding = Column(JSON, nullable=True)  # Vector representation
    relevance_score = Column(Float, default=1.0)
    access_count = Column(Integer, default=0)
    last_accessed = Column(DateTime(timezone=True), default=datetime.utcnow, onupdate=datetime.utcnow)
    created_at = Column(DateTime(timezone=True), default=datetime.utcnow)
    
    # Relationships
    persona = relationship("Persona", back_populates="memories")
    session = relationship("Session", back_populates="memories")


class AdminLog(Base):
    """Admin log model for audit trail"""
    __tablename__ = "admin_logs"
    
    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    action = Column(String(100), nullable=False)
    resource_type = Column(String(50), nullable=False)
    resource_id = Column(String, nullable=True)
    admin_user = Column(String(100), nullable=False)
    details = Column(JSON, nullable=False, default=dict)
    ip_address = Column(String(45))
    created_at = Column(DateTime(timezone=True), default=datetime.utcnow)


class SystemMetrics(Base):
    """System metrics model for monitoring"""
    __tablename__ = "system_metrics"
    
    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    metric_name = Column(String(100), nullable=False)
    metric_value = Column(Float, nullable=False)
    metric_unit = Column(String(20))
    tags = Column(JSON, nullable=False, default=dict)
    timestamp = Column(DateTime(timezone=True), default=datetime.utcnow)
