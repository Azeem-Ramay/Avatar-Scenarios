from fastapi import FastAPI, WebSocket, WebSocketDisconnect, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from contextlib import asynccontextmanager
import structlog
import logging
from datetime import datetime
import time

from app.core.config import settings
from app.core.database import init_db, get_db
from app.api import personas, scenarios, sessions, qr_codes, admin
from app.services.llm_service import LLMService

# Configure logging
structlog.configure(
    processors=[
        structlog.stdlib.filter_by_level,
        structlog.stdlib.add_logger_name,
        structlog.stdlib.add_log_level,
        structlog.stdlib.PositionalArgumentsFormatter(),
        structlog.processors.TimeStamper(fmt="iso"),
        structlog.processors.StackInfoRenderer(),
        structlog.processors.format_exc_info,
        structlog.processors.UnicodeDecoder(),
        structlog.processors.JSONRenderer()
    ],
    context_class=dict,
    logger_factory=structlog.stdlib.LoggerFactory(),
    wrapper_class=structlog.stdlib.BoundLogger,
    cache_logger_on_first_use=True,
)

logger = structlog.get_logger()

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    logger.info("Starting Avatar Scenario System")
    await init_db()
    logger.info("Database initialized")
    
    # Check Ollama health
    try:
        llm_service = LLMService()
        health_status = await llm_service.health_check()
        logger.info(f"Ollama health check: {health_status}")
    except Exception as e:
        logger.warning(f"Ollama health check failed: {e}")
    
    yield
    
    # Shutdown
    logger.info("Shutting down Avatar Scenario System")

app = FastAPI(
    title="Avatar Scenario System",
    description="Private LLM Avatar System with Memory and State Management",
    version="1.0.0",
    lifespan=lifespan
)

# CORS middleware - Enhanced configuration for development
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000", 
        "http://localhost:3001", 
        "http://127.0.0.1:3000", 
        "http://127.0.0.1:3001",
        "http://localhost:80",
        "http://127.0.0.1:80"
    ],
    allow_credentials=False,  # Set to False for CORS compatibility
    allow_methods=[
        "GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH", "HEAD"
    ],
    allow_headers=[
        "Accept",
        "Accept-Language", 
        "Content-Language",
        "Content-Type",
        "Authorization",
        "X-Requested-With",
        "Origin",
        "Access-Control-Request-Method",
        "Access-Control-Request-Headers",
        "Cache-Control"
    ],
    expose_headers=[
        "Content-Length",
        "Content-Type",
        "Content-Disposition"
    ],
    max_age=86400  # Cache preflight for 24 hours
)

# Add CORS debugging middleware
@app.middleware("http")
async def cors_debug_middleware(request, call_next):
    logger.info(f"CORS Debug: {request.method} {request.url}")
    logger.info(f"CORS Debug: Origin: {request.headers.get('origin')}")
    
    response = await call_next(request)
    
    # Log CORS headers in response
    cors_headers = [
        "Access-Control-Allow-Origin",
        "Access-Control-Allow-Methods",
        "Access-Control-Allow-Headers"
    ]
    
    for header in cors_headers:
        if header in response.headers:
            logger.info(f"CORS Debug: {header}: {response.headers[header]}")
    
    return response

# Include routers
app.include_router(personas.router, prefix="/api/personas", tags=["personas"])
app.include_router(scenarios.router, prefix="/api/scenarios", tags=["scenarios"])
app.include_router(sessions.router, prefix="/api/sessions", tags=["sessions"])
app.include_router(qr_codes.router, prefix="/api/qr-codes", tags=["qr-codes"])
app.include_router(admin.router, prefix="/api/admin", tags=["admin"])

# WebSocket endpoints
@app.websocket("/ws/{session_id}")
async def websocket_endpoint(websocket: WebSocket, session_id: str):
    await websocket.accept()
    try:
        while True:
            data = await websocket.receive_text()
            # Handle WebSocket messages
            await websocket.send_text(f"Message received: {data}")
    except WebSocketDisconnect:
        logger.info(f"WebSocket disconnected for session {session_id}")

# Health check endpoints
@app.get("/health")
async def health_check():
    return {"status": "healthy", "service": "avatar-scenario-system"}

@app.get("/health/cors")
async def cors_test():
    """Test endpoint to verify CORS is working"""
    return {
        "status": "cors-test",
        "message": "CORS is working if you can see this from frontend",
        "timestamp": datetime.utcnow().isoformat(),
        "cors_headers": "Check browser network tab for CORS headers"
    }

@app.get("/health/ollama")
async def ollama_health_check():
    try:
        llm_service = LLMService()
        health_status = await llm_service.health_check()
        return {"status": "healthy", "ollama": health_status}
    except Exception as e:
        raise HTTPException(status_code=503, detail=f"Ollama service unavailable: {str(e)}")

# Global exception handler
@app.exception_handler(Exception)
async def global_exception_handler(request, exc):
    logger.error(f"Global exception handler caught: {exc}")
    return JSONResponse(
        status_code=500,
        content={
            "detail": "Internal server error",
            "error": str(exc),
            "timestamp": datetime.utcnow().isoformat()
        }
    )

# Request logging middleware
@app.middleware("http")
async def log_requests(request, call_next):
    start_time = time.time()
    
    # Log request
    logger.info(f"Request: {request.method} {request.url}")
    
    try:
        response = await call_next(request)
        
        # Log response
        process_time = time.time() - start_time
        logger.info(f"Response: {response.status_code} - {process_time:.3f}s")
        
        return response
        
    except Exception as e:
        # Log errors
        process_time = time.time() - start_time
        logger.error(f"Request failed: {e} - {process_time:.3f}s")
        raise

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
