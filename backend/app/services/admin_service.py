from sqlalchemy.orm import Session
from sqlalchemy import func, select
from typing import List
from datetime import datetime, timedelta
import logging
import csv
import json
import io

from ..models.models import Session as SessionModel, Turn, Persona, Scenario
from ..schemas.schemas import SystemMetricsResponse, AdminLogResponse

logger = logging.getLogger(__name__)

class AdminService:
    def __init__(self, db: Session):
        self.db = db

    async def get_system_metrics(self) -> SystemMetricsResponse:
        """Get comprehensive system metrics"""
        try:
            # Count sessions by status
            active_sessions = self.db.query(SessionModel).filter(SessionModel.status == "active").count()
            total_sessions = self.db.query(SessionModel).count()
            
            # Get interaction metrics
            total_interactions = self.db.query(Turn).count()
            
            # Calculate average response time
            avg_response_time_result = self.db.query(func.avg(Turn.latency_ms)).scalar()
            avg_response_time = float(avg_response_time_result) if avg_response_time_result else 0.0
            
            # System status checks
            system_status = "Operational"
            ollama_status = "Online"  # This would check Ollama service
            database_status = "Connected"  # This would check database connection
            vector_db_status = "Ready"  # This would check vector database
            
            return SystemMetricsResponse(
                active_sessions=active_sessions,
                total_sessions=total_sessions,
                total_interactions=total_interactions,
                avg_response_time=round(avg_response_time, 2),
                system_status=system_status,
                ollama_status=ollama_status,
                database_status=database_status,
                vector_db_status=vector_db_status
            )
            
        except Exception as e:
            logger.error(f"Failed to get system metrics: {e}")
            raise

    async def get_admin_logs(self, limit: int = 100) -> List[AdminLogResponse]:
        """Get admin activity logs"""
        try:
            # For now, return mock data since we don't have a dedicated admin log table
            # In a real implementation, you'd query an admin_logs table
            
            mock_logs = [
                AdminLogResponse(
                    id="log-1",
                    action="Session created",
                    resource_type="Session",
                    created_at=datetime.now() - timedelta(minutes=5),
                    details={"session_id": "session-123"}
                ),
                AdminLogResponse(
                    id="log-2",
                    action="Persona updated",
                    resource_type="Persona",
                    created_at=datetime.now() - timedelta(minutes=15),
                    details={"persona_id": "persona-456"}
                ),
                AdminLogResponse(
                    id="log-3",
                    action="Scenario completed",
                    resource_type="Scenario",
                    created_at=datetime.now() - timedelta(minutes=30),
                    details={"scenario_id": "scenario-789"}
                )
            ]
            
            return mock_logs[:limit]
            
        except Exception as e:
            logger.error(f"Failed to get admin logs: {e}")
            raise

    async def export_outcome_report(self, format: str = "csv") -> dict:
        """Export outcome report in specified format"""
        try:
            # Get all completed sessions
            completed_sessions = self.db.query(SessionModel).filter(
                SessionModel.status == "completed"
            ).all()
            
            if format.lower() == "csv":
                return await self._export_csv_report(completed_sessions)
            elif format.lower() == "json":
                return await self._export_json_report(completed_sessions)
            else:
                raise ValueError(f"Unsupported format: {format}")
                
        except Exception as e:
            logger.error(f"Failed to export outcome report: {e}")
            raise

    async def _export_csv_report(self, sessions: List[SessionModel]) -> dict:
        """Export report as CSV"""
        try:
            output = io.StringIO()
            writer = csv.writer(output)
            
            # Write header
            writer.writerow([
                "Session ID", "Persona", "Scenario", "Status", "Current State",
                "Created", "Updated", "Total Turns", "Total Tokens", "Avg Response Time"
            ])
            
            # Write data
            for session in sessions:
                # Get session turns
                turns = self.db.query(Turn).filter(Turn.session_id == session.id).all()
                total_turns = len(turns)
                total_tokens = sum(turn.tokens_used for turn in turns) if turns else 0
                avg_response_time = sum(turn.latency_ms for turn in turns) / len(turns) if turns else 0
                
                writer.writerow([
                    session.id,
                    session.persona.name if session.persona else "Unknown",
                    session.scenario.name if session.scenario else "Unknown",
                    session.status,
                    session.current_state,
                    session.created_at.isoformat(),
                    session.updated_at.isoformat(),
                    total_turns,
                    total_tokens,
                    round(avg_response_time, 2)
                ])
            
            csv_content = output.getvalue()
            output.close()
            
            # In a real implementation, you'd save this to a file and return a download URL
            return {
                "format": "csv",
                "content": csv_content,
                "filename": f"outcome_report_{datetime.now().strftime('%Y%m%d_%H%M%S')}.csv",
                "download_url": None  # Would be a real URL in production
            }
            
        except Exception as e:
            logger.error(f"Failed to export CSV report: {e}")
            raise

    async def _export_json_report(self, sessions: List[SessionModel]) -> dict:
        """Export report as JSON"""
        try:
            report_data = []
            
            for session in sessions:
                # Get session turns
                turns = self.db.query(Turn).filter(Turn.session_id == session.id).all()
                total_turns = len(turns)
                total_tokens = sum(turn.tokens_used for turn in turns) if turns else 0
                avg_response_time = sum(turn.latency_ms for turn in turns) / len(turns) if turns else 0
                
                session_data = {
                    "session_id": session.id,
                    "persona": session.persona.name if session.persona else "Unknown",
                    "scenario": session.scenario.name if session.scenario else "Unknown",
                    "status": session.status,
                    "current_state": session.current_state,
                    "created_at": session.created_at.isoformat(),
                    "updated_at": session.updated_at.isoformat(),
                    "metrics": {
                        "total_turns": total_turns,
                        "total_tokens": total_tokens,
                        "avg_response_time_ms": round(avg_response_time, 2)
                    }
                }
                
                report_data.append(session_data)
            
            json_content = json.dumps(report_data, indent=2, default=str)
            
            return {
                "format": "json",
                "content": json_content,
                "filename": f"outcome_report_{datetime.now().strftime('%Y%m%d_%H%M%S')}.json",
                "download_url": None  # Would be a real URL in production
            }
            
        except Exception as e:
            logger.error(f"Failed to export JSON report: {e}")
            raise
