# Offline Avatar Scenario System - Architecture Document

## System Overview

The Offline Avatar Scenario System is a self-contained, private AI-powered scenario simulation platform that runs completely offline using local LLMs and memory systems. The system enables users to create and interact with AI personas in configurable scenarios with deterministic state transitions.

## Architecture Principles

1. **Complete Offline Operation**: No external API dependencies after initial setup
2. **Privacy First**: All data processed and stored locally
3. **Modular Design**: Loosely coupled services with clear interfaces
4. **Scalable Memory**: Hybrid SQLite + vector database for efficient retrieval
5. **Deterministic Behavior**: JSON-based state machine with predictable transitions

## System Architecture

### High-Level Components

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Web Frontend  │    │   Mobile View   │    │   Admin Panel   │
│   (React)       │    │   (QR Sync)     │    │   (Dashboard)   │
└─────────┬───────┘    └─────────┬───────┘    └─────────┬───────┘
          │                      │                      │
          └──────────────────────┼──────────────────────┘
                                 │
                    ┌─────────────▼─────────────┐
                    │      Backend API          │
                    │      (FastAPI)            │
                    └─────────────┬─────────────┘
                                  │
          ┌───────────────────────┼───────────────────────┐
          │                       │                       │
┌─────────▼─────────┐  ┌─────────▼─────────┐  ┌─────────▼─────────┐
│   Ollama LLM      │  │   Vector DB       │  │   SQLite DB       │
│   (Local Models)  │  │   (Qdrant)        │  │   (Persona Data)  │
└───────────────────┘  └───────────────────┘  └───────────────────┘
```

## Service Architecture

### 1. Ollama LLM Service
- **Purpose**: Local LLM inference using downloaded models
- **Models**: Llama2:7B, Mistral:7B (configurable)
- **API**: RESTful interface on port 11434
- **Memory**: 4-8GB RAM per model
- **Storage**: 15-20GB for model files

### 2. Backend API Service
- **Framework**: FastAPI with async support
- **Port**: 8000
- **Responsibilities**:
  - Scenario state management
  - Persona interaction logic
  - Memory retrieval and storage
  - Admin operations
  - Real-time monitoring

### 3. Vector Database (Qdrant)
- **Purpose**: Semantic search and similarity matching
- **Port**: 6333
- **Usage**: Store persona embeddings, session memories
- **Index**: FAISS-based for fast similarity search

### 4. SQLite Database
- **Purpose**: Structured data storage
- **Schema**:
  - Personas (traits, preferences, history)
  - Scenarios (states, transitions, rules)
  - Sessions (interactions, outcomes)
  - Memory entries (context, timestamps)

### 5. Frontend Web UI
- **Framework**: React with TypeScript
- **Port**: 3000
- **Features**:
  - Avatar selection interface
  - Scenario control panel
  - Real-time interaction display
  - Admin dashboard

### 6. Mobile QR Sync
- **Technology**: Progressive Web App (PWA)
- **Sync Method**: QR code generation/scanning
- **Features**: Trait editing, session continuation

## Data Flow Architecture

### Scenario Execution Flow

```
1. User selects persona + scenario
   ↓
2. System initializes state machine
   ↓
3. LLM generates response based on:
   - Current state
   - Persona traits
   - Session memory
   - User input
   ↓
4. State transition evaluation
   ↓
5. Memory storage (persona + session)
   ↓
6. Response delivery + metrics logging
```

### Memory Retrieval Flow

```
1. User input received
   ↓
2. Generate embedding for input
   ↓
3. Vector similarity search in Qdrant
   ↓
4. Retrieve relevant memories from SQLite
   ↓
5. Rank and filter memories by relevance
   ↓
6. Inject into LLM context
```

## State Machine Architecture

### JSON Configuration Structure

```json
{
  "scenario_id": "customer_service_escalation",
  "name": "Customer Service Escalation",
  "description": "Handle customer complaints with escalation path",
  "states": [
    {
      "id": "initial_contact",
      "name": "Initial Contact",
      "description": "First customer interaction",
      "transitions": [
        {
          "to": "investigation",
          "condition": "customer_upset",
          "probability": 0.8
        },
        {
          "to": "resolution",
          "condition": "simple_request",
          "probability": 0.2
        }
      ]
    }
  ],
  "persona_influences": {
    "empathy_level": "affects_response_tone",
    "experience_years": "affects_solution_complexity"
  }
}
```

### State Transition Logic

- **Deterministic**: Same input + state always produces same transition
- **Condition-based**: Transitions triggered by specific conditions
- **Probability-weighted**: Multiple valid transitions with weights
- **Memory-aware**: Previous interactions influence transition choice

## Memory System Architecture

### Memory Types

1. **Persona Memory**
   - Core traits and preferences
   - Long-term behavioral patterns
   - Relationship history with user

2. **Session Memory**
   - Current interaction context
   - Temporary emotional state
   - Recent conversation flow

3. **Semantic Memory**
   - Vector-encoded knowledge
   - Similarity-based retrieval
   - Context-aware associations

### Memory Storage Strategy

```
┌─────────────────┐    ┌─────────────────┐
│   Short-term    │    │   Long-term     │
│   (Redis)       │    │   (SQLite)      │
│   - Session     │    │   - Persona     │
│   - Context     │    │   - History     │
└─────────────────┘    └─────────────────┘
         │                       │
         └───────────┬───────────┘
                     │
         ┌───────────▼───────────┐
         │   Vector Index        │
         │   (Qdrant)            │
         │   - Embeddings        │
         │   - Similarity        │
         └───────────────────────┘
```

## Security Architecture

### Access Control

- **Admin Token**: Required for sensitive operations
- **Session Isolation**: Each user session is isolated
- **No PII Logging**: Personal data excluded from logs
- **Local Secrets**: All secrets stored in environment variables

### Data Protection

- **Encryption**: SQLite database encryption (optional)
- **Access Logs**: All admin operations logged
- **Input Validation**: Strict input sanitization
- **Rate Limiting**: API request throttling

## Deployment Architecture

### Local Development

```
┌─────────────────────────────────────────────────────────────┐
│                    Docker Compose                          │
│  ┌─────────────┐ ┌─────────────┐ ┌─────────────┐         │
│  │   Frontend  │ │   Backend   │ │   Ollama    │         │
│  │   :3000     │ │   :8000     │ │   :11434    │         │
│  └─────────────┘ └─────────────┘ └─────────────┘         │
│  ┌─────────────┐ ┌─────────────┐ ┌─────────────┐         │
│  │   Qdrant    │ │   Redis     │ │   Nginx     │         │
│  │   :6333     │ │   :6379     │ │   :80/:443  │         │
│  └─────────────┘ └─────────────┘ └─────────────┘         │
└─────────────────────────────────────────────────────────────┘
```

### Production Deployment

```
┌─────────────────────────────────────────────────────────────┐
│                    On-Premises Server                      │
│  ┌─────────────────────────────────────────────────────┐   │
│  │              Load Balancer                          │   │
│  │         (Nginx + SSL Termination)                   │   │
│  └─────────────────────────────────────────────────────┘   │
│  ┌─────────────┐ ┌─────────────┐ ┌─────────────┐         │
│  │   Frontend  │ │   Backend   │ │   Ollama    │         │
│  │   (Static)  │ │   (API)     │ │   (LLM)     │         │
│  └─────────────┘ └─────────────┘ └─────────────┘         │
│  ┌─────────────┐ ┌─────────────┐ ┌─────────────┐         │
│  │   Qdrant    │ │   Redis     │ │   SQLite    │         │
│  │   (Vector)  │ │   (Cache)   │ │   (Data)    │         │
│  └─────────────┘ └─────────────┘ └─────────────┘         │
└─────────────────────────────────────────────────────────────┘
```

## Performance Characteristics

### Latency Expectations

- **Model Loading**: 2-3 minutes (first run)
- **Per-turn Response**: 2-5 seconds
- **Memory Retrieval**: 100-500ms
- **State Transitions**: 50-200ms

### Resource Requirements

- **Minimum RAM**: 8GB
- **Recommended RAM**: 16GB
- **Storage**: 20GB (models + data)
- **CPU**: 4+ cores recommended

### Scalability Considerations

- **Concurrent Users**: 10-50 users per instance
- **Memory Growth**: Linear with session count
- **Model Scaling**: Multiple Ollama instances possible
- **Database**: SQLite suitable for single-server deployment

## Monitoring & Observability

### Metrics Collection

- **Per-turn Metrics**: Tokens, latency, memory hits
- **State Transitions**: Transition frequency and patterns
- **Memory Performance**: Retrieval speed and relevance
- **System Health**: Service status and resource usage

### Logging Strategy

- **Structured Logs**: JSON format for easy parsing
- **Log Levels**: DEBUG, INFO, WARNING, ERROR
- **No PII**: Personal data excluded from logs
- **Rotation**: Daily log rotation with compression

### Health Checks

- **Service Health**: HTTP endpoints for each service
- **Dependency Health**: Database and external service status
- **Resource Monitoring**: CPU, memory, and disk usage
- **Alerting**: Email/Slack notifications for failures

## Future Enhancements

### Planned Features

1. **Multi-modal Support**: Image and audio processing
2. **Advanced Memory**: Hierarchical memory structures
3. **Scenario Templates**: Pre-built scenario libraries
4. **Collaborative Scenarios**: Multi-user interactions
5. **Advanced Analytics**: Deep learning insights

### Scalability Improvements

1. **Microservices**: Break down monolithic backend
2. **Distributed Memory**: Redis Cluster for session sharing
3. **Model Serving**: Dedicated model serving infrastructure
4. **Horizontal Scaling**: Multiple backend instances
5. **CDN Integration**: Static asset distribution

## Conclusion

The Offline Avatar Scenario System provides a robust, scalable foundation for private AI-powered scenario simulation. The architecture ensures complete offline operation while maintaining high performance and extensibility for future enhancements.
