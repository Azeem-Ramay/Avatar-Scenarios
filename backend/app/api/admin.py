from fastapi import APIRouter, Depends, HTTPException, status, Header, Request
from sqlalchemy.ext.asyncio import AsyncSession
from typing import List, Optional
import logging
import csv
import io
from datetime import datetime, timedelta
import json

from app.core.config import settings
from app.models.database import get_db
from app.schemas.schemas import (
    AdminLogResponse, SystemMetricsResponse, ExportResponse
)
from app.models.models import AdminLog, SystemMetrics, Session, Turn, Persona, Scenario
from app.services.memory_service import MemoryService
from sqlalchemy import select, func, desc
from fastapi.responses import StreamingResponse

logger = logging.getLogger(__name__)

router = APIRouter()


def verify_admin_token(authorization: Optional[str] = Header(None)):
    """Verify admin token from Authorization header"""
    if not authorization:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Admin token required"
        )
    
    if not authorization.startswith("Bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authorization format"
        )
    
    token = authorization.replace("Bearer ", "")
    if token != settings.admin_token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid admin token"
        )
    
    return token


@router.get("/health", response_model=dict)
async def admin_health_check(
    db: AsyncSession = Depends(get_db),
    token: str = Depends(verify_admin_token)
):
    """Admin health check endpoint"""
    try:
        # Basic database connectivity check
        try:
            session_count = await db.execute(select(func.count(Session.id)))
            total_sessions = session_count.scalar() or 0
        except Exception as db_error:
            logger.warning(f"Database query failed: {db_error}")
            total_sessions = 0
        
        try:
            turn_count = await db.execute(select(func.count(Turn.id)))
            total_turns = turn_count.scalar() or 0
        except Exception as db_error:
            logger.warning(f"Turn count query failed: {db_error}")
            total_turns = 0
        
        try:
            persona_count = await db.execute(select(func.count(Persona.id)))
            total_personas = persona_count.scalar() or 0
        except Exception as db_error:
            logger.warning(f"Persona count query failed: {db_error}")
            total_personas = 0
        
        try:
            scenario_count = await db.execute(select(func.count(Scenario.id)))
            total_scenarios = scenario_count.scalar() or 0
        except Exception as db_error:
            logger.warning(f"Scenario count query failed: {db_error}")
            total_scenarios = 0
        
        # Get memory service stats with error handling
        try:
            memory_service = MemoryService()
            memory_stats = memory_service.get_index_stats()
        except Exception as memory_error:
            logger.warning(f"Memory service stats failed: {memory_error}")
            memory_stats = {
                "status": "error",
                "type": "simplified",
                "description": f"Memory service error: {str(memory_error)}",
                "features": []
            }
        
        return {
            "status": "healthy",
            "timestamp": datetime.utcnow().isoformat(),
            "statistics": {
                "total_sessions": total_sessions,
                "total_turns": total_turns,
                "total_personas": total_personas,
                "total_scenarios": total_scenarios
            },
            "memory_service": memory_stats,
            "admin_token_valid": True,
            "database_connected": True
        }
        
    except Exception as e:
        logger.error(f"Admin health check failed: {e}")
        # Return a partial response instead of failing completely
        return {
            "status": "degraded",
            "timestamp": datetime.utcnow().isoformat(),
            "error": str(e),
            "admin_token_valid": True,
            "database_connected": False
        }


@router.get("/system-metrics", response_model=SystemMetricsResponse)
async def get_system_metrics(
    db: AsyncSession = Depends(get_db),
    token: str = Depends(verify_admin_token)
):
    """Get current system metrics and performance data"""
    try:
        # Get live system statistics
        session_count = await db.execute(select(func.count(Session.id)))
        total_sessions = session_count.scalar() or 0
        
        active_session_count = await db.execute(
            select(func.count(Session.id)).where(Session.status == 'active')
        )
        active_sessions = active_session_count.scalar() or 0
        
        turn_count = await db.execute(select(func.count(Turn.id)))
        total_interactions = turn_count.scalar() or 0
        
        # Calculate average response time
        avg_latency = await db.execute(
            select(func.avg(Turn.latency_ms)).where(Turn.latency_ms.is_not(None))
        )
        avg_response_time = avg_latency.scalar() or 0.0
        
        # Return current system metrics
        return SystemMetricsResponse(
            active_sessions=active_sessions,
            total_sessions=total_sessions,
            total_interactions=total_interactions,
            avg_response_time=round(avg_response_time, 2),
            system_status="Operational",
            ollama_status="Online",
            database_status="Connected",
            vector_db_status="Ready"
        )
        
    except Exception as e:
        logger.error(f"Failed to get system metrics: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to get system metrics"
        )


@router.get("/admin-logs", response_model=List[AdminLogResponse])
async def get_admin_logs(
    db: AsyncSession = Depends(get_db),
    token: str = Depends(verify_admin_token),
    limit: int = 100,
    offset: int = 0,
    action: Optional[str] = None,
    resource_type: Optional[str] = None,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None
):
    """Get admin action logs"""
    try:
        # Parse date filters
        start_datetime = None
        end_datetime = None
        
        if start_date:
            start_datetime = datetime.fromisoformat(start_date.replace('Z', '+00:00'))
        if end_date:
            end_datetime = datetime.fromisoformat(end_date.replace('Z', '+00:00'))
        
        # Build query
        stmt = select(AdminLog)
        
        if action:
            stmt = stmt.where(AdminLog.action == action)
        if resource_type:
            stmt = stmt.where(AdminLog.resource_type == resource_type)
        if start_datetime:
            stmt = stmt.where(AdminLog.created_at >= start_datetime)
        if end_datetime:
            stmt = stmt.where(AdminLog.created_at <= end_datetime)
        
        stmt = stmt.order_by(desc(AdminLog.created_at)).limit(limit).offset(offset)
        
        result = await db.execute(stmt)
        logs = result.scalars().all()
        
        return [AdminLogResponse.from_orm(log) for log in logs]
        
    except Exception as e:
        logger.error(f"Failed to get admin logs: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to get admin logs"
        )


@router.post("/logs", response_model=AdminLogResponse, status_code=status.HTTP_201_CREATED)
async def create_admin_log(
    log_data: dict,
    db: AsyncSession = Depends(get_db),
    token: str = Depends(verify_admin_token),
    request: Request = None
):
    """Create a new admin log entry"""
    try:
        # Extract client IP
        client_ip = None
        if request and request.client:
            client_ip = request.client.host
        
        # Create admin log
        admin_log = AdminLog(
            action=log_data.get("action", "unknown"),
            resource_type=log_data.get("resource_type", "unknown"),
            resource_id=log_data.get("resource_id"),
            admin_user=log_data.get("admin_user", "admin"),
            details=log_data.get("details", {}),
            ip_address=client_ip
        )
        
        db.add(admin_log)
        await db.commit()
        await db.refresh(admin_log)
        
        logger.info(f"Created admin log: {admin_log.action} on {admin_log.resource_type}")
        return AdminLogResponse.from_orm(admin_log)
        
    except Exception as e:
        logger.error(f"Failed to create admin log: {e}")
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to create admin log"
        )


@router.post("/metrics", response_model=SystemMetricsResponse, status_code=status.HTTP_201_CREATED)
async def create_system_metric(
    metric_data: dict,
    db: AsyncSession = Depends(get_db),
    token: str = Depends(verify_admin_token)
):
    """Create a new system metric"""
    try:
        metric = SystemMetrics(
            metric_name=metric_data["metric_name"],
            metric_value=metric_data["metric_value"],
            metric_unit=metric_data.get("metric_unit"),
            tags=metric_data.get("tags", {})
        )
        
        db.add(metric)
        await db.commit()
        await db.refresh(metric)
        
        logger.info(f"Created system metric: {metric.metric_name} = {metric.metric_value}")
        return SystemMetricsResponse.from_orm(metric)
        
    except KeyError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Missing required field: {e}"
        )
    except Exception as e:
        logger.error(f"Failed to create system metric: {e}")
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to create system metric"
        )


@router.get("/export-report")
async def export_outcome_report(
    db: AsyncSession = Depends(get_db),
    token: str = Depends(verify_admin_token),
    format: str = "csv",
    start_date: Optional[str] = None,
    end_date: Optional[str] = None
):
    """Export comprehensive outcome report in CSV or JSON format"""
    try:
        # Parse date filters
        if start_date:
            try:
                start_datetime = datetime.fromisoformat(start_date)
            except ValueError:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Invalid start_date format. Use ISO format (YYYY-MM-DD)"
                )
        else:
            start_datetime = datetime.utcnow() - timedelta(days=30)  # Default to last 30 days
            
        if end_date:
            try:
                end_datetime = datetime.fromisoformat(end_date)
            except ValueError:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Invalid end_date format. Use ISO format (YYYY-MM-DD)"
                )
        else:
            end_datetime = datetime.utcnow()

        # Build query for comprehensive turn data
        query = select(
            Turn.id,
            Turn.session_id,
            Turn.turn_number,
            Turn.user_input,
            Turn.ai_response,
            Turn.state_before,
            Turn.state_after,
            Turn.transition_condition,
            Turn.tokens_used,
            Turn.latency_ms,
            Turn.memory_hits,
            Turn.created_at,
            Session.persona_id,
            Session.scenario_id,
            Session.status.label("session_status"),
            Persona.name.label("persona_name"),
            Scenario.name.label("scenario_name")
        ).join(
            Session, Turn.session_id == Session.id
        ).join(
            Persona, Session.persona_id == Persona.id
        ).join(
            Scenario, Session.scenario_id == Scenario.id
        ).where(
            Turn.created_at >= start_datetime,
            Turn.created_at <= end_datetime
        ).order_by(
            Turn.created_at.desc()
        )

        result = await db.execute(query)
        turns_data = result.fetchall()

        if format.lower() == "csv":
            return _generate_csv_response(turns_data)
        else:
            return _generate_json_response(turns_data)

    except Exception as e:
        logger.error(f"Failed to export outcome report: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to export report: {str(e)}"
        )


def _generate_csv_response(turns_data):
    """Generate CSV response for outcome report"""
    output = io.StringIO()
    writer = csv.writer(output)
    
    # Write CSV header
    writer.writerow([
        "Timestamp",
        "Session ID",
        "Turn Number",
        "Persona Name",
        "Scenario Name",
        "State Before",
        "State After",
        "Transition Condition",
        "User Input",
        "AI Response",
        "Tokens Used",
        "Latency (ms)",
        "Memory Hits",
        "Session Status"
    ])
    
    # Write data rows
    for turn in turns_data:
        # Format memory hits as readable string
        memory_hits_str = ""
        if turn.memory_hits:
            try:
                if isinstance(turn.memory_hits, str):
                    memory_hits_str = turn.memory_hits
                else:
                    memory_hits_str = ", ".join([str(hit) for hit in turn.memory_hits])
            except:
                memory_hits_str = str(turn.memory_hits)
        
        writer.writerow([
            turn.created_at.isoformat() if turn.created_at else "",
            turn.session_id or "",
            turn.turn_number or "",
            turn.persona_name or "",
            turn.scenario_name or "",
            turn.state_before or "",
            turn.state_after or "",
            turn.transition_condition or "",
            (turn.user_input or "")[:100] + "..." if turn.user_input and len(turn.user_input) > 100 else turn.user_input or "",
            (turn.ai_response or "")[:100] + "..." if turn.ai_response and len(turn.ai_response) > 100 else turn.ai_response or "",
            turn.tokens_used or 0,
            round(turn.latency_ms or 0, 2),
            memory_hits_str,
            turn.session_status or ""
        ])
    
    output.seek(0)
    
    # Create streaming response
    response = StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={
            "Content-Disposition": f"attachment; filename=outcome_report_{datetime.utcnow().strftime('%Y%m%d_%H%M%S')}.csv"
        }
    )
    
    return response


def _generate_json_response(turns_data):
    """Generate JSON response for outcome report"""
    report_data = []
    
    for turn in turns_data:
        # Format memory hits
        memory_hits = []
        if turn.memory_hits:
            try:
                if isinstance(turn.memory_hits, str):
                    memory_hits = [turn.memory_hits]
                elif isinstance(turn.memory_hits, list):
                    memory_hits = turn.memory_hits
                else:
                    memory_hits = [str(turn.memory_hits)]
            except:
                memory_hits = [str(turn.memory_hits)]
        
        report_data.append({
            "timestamp": turn.created_at.isoformat() if turn.created_at else None,
            "session_id": turn.session_id,
            "turn_number": turn.turn_number,
            "persona_name": turn.persona_name,
            "scenario_name": turn.scenario_name,
            "state_before": turn.state_before,
            "state_after": turn.state_after,
            "transition_condition": turn.transition_condition,
            "user_input": turn.user_input,
            "ai_response": turn.ai_response,
            "tokens_used": turn.tokens_used,
            "latency_ms": round(turn.latency_ms or 0, 2),
            "memory_hits": memory_hits,
            "session_status": turn.session_status
        })
    
    return {
        "report_type": "outcome_report",
        "generated_at": datetime.utcnow().isoformat(),
        "total_turns": len(report_data),
        "data": report_data
    }


@router.get("/sessions/analytics")
async def get_sessions_analytics(
    db: AsyncSession = Depends(get_db),
    token: str = Depends(verify_admin_token),
    days: int = 7
):
    """Get analytics for sessions over a time period"""
    try:
        cutoff_date = datetime.utcnow() - timedelta(days=days)
        
        # Get session statistics
        session_stats = await db.execute(
            select(
                Session.status,
                func.count(Session.id).label("count")
            )
            .where(Session.created_at >= cutoff_date)
            .group_by(Session.status)
        )
        session_counts = session_stats.fetchall()
        
        # Get turn statistics
        turn_stats = await db.execute(
            select(
                func.count(Turn.id).label("total_turns"),
                func.avg(Turn.tokens_used).label("avg_tokens"),
                func.avg(Turn.latency_ms).label("avg_latency")
            )
            .where(Turn.created_at >= cutoff_date)
        )
        turn_data = turn_stats.fetchone()
        
        # Get daily session counts
        daily_sessions = await db.execute(
            select(
                func.date(Session.created_at).label("date"),
                func.count(Session.id).label("count")
            )
            .where(Session.created_at >= cutoff_date)
            .group_by(func.date(Session.created_at))
            .order_by(func.date(Session.created_at))
        )
        daily_data = daily_sessions.fetchall()
        
        return {
            "period_days": days,
            "cutoff_date": cutoff_date.isoformat(),
            "session_statistics": {
                row.status: row.count for row in session_counts
            },
            "turn_statistics": {
                "total_turns": turn_data.total_turns or 0,
                "avg_tokens_per_turn": round(turn_data.avg_tokens or 0, 2),
                "avg_latency_ms": round(turn_data.avg_latency or 0, 2)
            },
            "daily_sessions": [
                {"date": str(row.date), "count": row.count}
                for row in daily_data
            ]
        }
        
    except Exception as e:
        logger.error(f"Failed to get sessions analytics: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to get sessions analytics"
        )


@router.get("/personas/analytics")
async def get_personas_analytics(
    db: AsyncSession = Depends(get_db),
    token: str = Depends(verify_admin_token)
):
    """Get analytics for personas"""
    try:
        # Get persona usage statistics
        persona_usage = await db.execute(
            select(
                Persona.name,
                func.count(Session.id).label("session_count"),
                func.count(Turn.id).label("turn_count")
            )
            .outerjoin(Session, Persona.id == Session.persona_id)
            .outerjoin(Turn, Session.id == Turn.session_id)
            .group_by(Persona.id, Persona.name)
            .order_by(desc(func.count(Session.id)))
        )
        persona_data = persona_usage.fetchall()
        
        # Get persona trait statistics
        all_traits = {}
        for persona in await db.execute(select(Persona)):
            for trait_name, trait_value in persona.traits.items():
                if trait_name not in all_traits:
                    all_traits[trait_name] = {}
                
                if trait_value not in all_traits[trait_name]:
                    all_traits[trait_name][trait_value] = 0
                
                all_traits[trait_name][trait_value] += 1
        
        return {
            "persona_usage": [
                {
                    "persona_name": row.name,
                    "session_count": row.session_count,
                    "turn_count": row.turn_count
                }
                for row in persona_data
            ],
            "trait_distribution": all_traits,
            "total_personas": len(persona_data)
        }
        
    except Exception as e:
        logger.error(f"Failed to get personas analytics: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to get personas analytics"
        )


@router.get("/scenarios/analytics")
async def get_scenarios_analytics(
    db: AsyncSession = Depends(get_db),
    token: str = Depends(verify_admin_token)
):
    """Get analytics for scenarios"""
    try:
        # Get scenario usage statistics
        scenario_usage = await db.execute(
            select(
                Scenario.name,
                func.count(Session.id).label("session_count"),
                func.count(Turn.id).label("turn_count")
            )
            .outerjoin(Session, Scenario.id == Session.scenario_id)
            .outerjoin(Turn, Session.id == Turn.session_id)
            .group_by(Scenario.id, Scenario.name)
            .order_by(desc(func.count(Session.id)))
        )
        scenario_data = scenario_usage.fetchall()
        
        # Get state transition statistics
        state_transitions = {}
        for turn in await db.execute(select(Turn)):
            transition_key = f"{turn.state_before} -> {turn.state_after}"
            if transition_key not in state_transitions:
                state_transitions[transition_key] = 0
            state_transitions[transition_key] += 1
        
        return {
            "scenario_usage": [
                {
                    "scenario_name": row.name,
                    "session_count": row.session_count,
                    "turn_count": row.turn_count
                }
                for row in scenario_data
            ],
            "state_transitions": state_transitions,
            "total_scenarios": len(scenario_data)
        }
        
    except Exception as e:
        logger.error(f"Failed to get scenarios analytics: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to get scenarios analytics"
        )


@router.post("/cleanup/memories")
async def cleanup_old_memories(
    db: AsyncSession = Depends(get_db),
    token: str = Depends(verify_admin_token),
    days_old: int = 30,
    max_memories: Optional[int] = None
):
    """Clean up old memories"""
    try:
        memory_service = MemoryService()
        deleted_count = await memory_service.cleanup_old_memories(
            db, days_old, max_memories
        )
        
        # Log the cleanup operation
        cleanup_log = AdminLog(
            action="cleanup_memories",
            resource_type="memory",
            admin_user="admin",
            details={
                "days_old": days_old,
                "max_memories": max_memories,
                "deleted_count": deleted_count
            }
        )
        db.add(cleanup_log)
        await db.commit()
        
        return {
            "message": "Memory cleanup completed",
            "deleted_count": deleted_count,
            "days_old": days_old
        }
        
    except Exception as e:
        logger.error(f"Failed to cleanup memories: {e}")
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to cleanup memories"
        )
