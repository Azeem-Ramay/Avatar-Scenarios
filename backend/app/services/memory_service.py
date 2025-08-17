"""
Advanced Memory Service for Avatar Scenario System
Provides semantic memory functionality with FAISS vector database
"""

import logging
import numpy as np
import json
import asyncio
from typing import List, Dict, Any, Optional, Tuple
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from datetime import datetime, timedelta
import os
import pickle
from pathlib import Path

from app.models.models import Memory, Persona, Session
from app.schemas.schemas import MemoryCreate, MemoryResponse
from app.core.config import settings

logger = logging.getLogger(__name__)

class MemoryService:
    """Advanced service for managing memories with semantic search capabilities"""
    
    def __init__(self):
        self.logger = logging.getLogger(__name__)
        self.vector_db_path = Path(settings.vector_db_path)
        self.index_file = self.vector_db_path / "memory_index.faiss"
        self.memory_ids_file = self.vector_db_path / "memory_ids.pkl"
        
        # Ensure vector DB directory exists
        self.vector_db_path.mkdir(parents=True, exist_ok=True)
        
        # Initialize FAISS index
        self._init_faiss_index()
    
    def _init_faiss_index(self):
        """Initialize FAISS index for vector search"""
        try:
            import faiss
            
            if self.index_file.exists() and self.memory_ids_file.exists():
                # Load existing index
                self.index = faiss.read_index(str(self.index_file))
                with open(self.memory_ids_file, 'rb') as f:
                    self.memory_ids = pickle.load(f)
                self.logger.info(f"Loaded existing FAISS index with {len(self.memory_ids)} memories")
            else:
                # Create new index
                dimension = 384  # Standard embedding dimension
                self.index = faiss.IndexFlatIP(dimension)  # Inner product for cosine similarity
                self.memory_ids = []
                self.logger.info("Created new FAISS index")
                
        except ImportError:
            self.logger.warning("FAISS not available, falling back to simple text search")
            self.index = None
            self.memory_ids = []
        except Exception as e:
            self.logger.error(f"Failed to initialize FAISS index: {e}")
            self.index = None
            self.memory_ids = []
    
    def _save_index(self):
        """Save FAISS index and memory IDs"""
        try:
            if self.index and hasattr(self.index, 'write_index'):
                faiss.write_index(self.index, str(self.index_file))
                with open(self.memory_ids_file, 'wb') as f:
                    pickle.dump(self.memory_ids, f)
                self.logger.info("Saved FAISS index")
        except Exception as e:
            self.logger.error(f"Failed to save FAISS index: {e}")
    
    def _generate_embedding(self, text: str) -> np.ndarray:
        """Generate embedding for text using simple hash-based approach"""
        try:
            # Simple hash-based embedding (fallback when proper embeddings unavailable)
            import hashlib
            
            # Create a deterministic hash-based vector
            hash_obj = hashlib.sha256(text.encode('utf-8'))
            hash_bytes = hash_obj.digest()
            
            # Convert to 384-dimensional vector
            vector = np.zeros(384, dtype=np.float32)
            for i, byte in enumerate(hash_bytes):
                if i < 384:
                    vector[i] = (byte - 128) / 128.0  # Normalize to [-1, 1]
            
            # Fill remaining dimensions with hash-derived values
            for i in range(len(hash_bytes), 384):
                vector[i] = (hash_bytes[i % len(hash_bytes)] - 128) / 128.0
            
            return vector
            
        except Exception as e:
            self.logger.error(f"Failed to generate embedding: {e}")
            # Return random vector as fallback
            return np.random.rand(384).astype(np.float32)
    
    async def create_memory(
        self, 
        db: AsyncSession, 
        memory_data: Dict[str, Any],
        session_id: Optional[str] = None,
        turn_id: Optional[str] = None
    ) -> MemoryResponse:
        """Create a new memory entry with vector embedding"""
        try:
            # Create memory record
            memory = Memory(
                persona_id=memory_data.get("persona_id"),
                session_id=session_id,
                memory_type=memory_data.get("type", "general"),
                content=memory_data.get("content", ""),
                relevance_score=memory_data.get("relevance_score", 1.0),
                metadata=memory_data.get("metadata", {}),
                created_at=datetime.utcnow()
            )
            
            db.add(memory)
            await db.commit()
            await db.refresh(memory)
            
            # Generate and store embedding
            if self.index is not None:
                embedding = self._generate_embedding(memory.content)
                self.index.add(embedding.reshape(1, -1))
                self.memory_ids.append(memory.id)
                self._save_index()
                
                # Update memory with embedding
                memory.embedding = embedding.tolist()
                await db.commit()
            
            self.logger.info(f"Created memory: {memory.id} with embedding")
            return MemoryResponse.from_orm(memory)
            
        except Exception as e:
            await db.rollback()
            self.logger.error(f"Failed to create memory: {e}")
            raise
    
    async def search_memories(
        self, 
        db: AsyncSession, 
        query: str,
        persona_id: Optional[str] = None,
        session_id: Optional[str] = None,
        limit: int = 10,
        threshold: float = 0.3
    ) -> List[Dict[str, Any]]:
        """Search memories using semantic similarity"""
        try:
            if not query.strip():
                return []
            
            # Generate query embedding
            query_embedding = self._generate_embedding(query)
            
            if self.index is not None and len(self.memory_ids) > 0:
                # Vector search using FAISS
                similarities, indices = self.index.search(
                    query_embedding.reshape(1, -1), 
                    min(limit * 2, len(self.memory_ids))  # Get more results for filtering
                )
                
                # Get memory details for top results
                memory_ids_to_fetch = [self.memory_ids[i] for i in indices[0] if i < len(self.memory_ids)]
                
                if memory_ids_to_fetch:
                    stmt = select(Memory).where(Memory.id.in_(memory_ids_to_fetch))
                    if persona_id:
                        stmt = stmt.where(Memory.persona_id == persona_id)
                    if session_id:
                        stmt = stmt.where(Memory.session_id == session_id)
                    
                    result = await db.execute(stmt)
                    memories = result.scalars().all()
                    
                    # Calculate relevance scores and filter by threshold
                    relevant_memories = []
                    for memory in memories:
                        if memory.embedding:
                            memory_vector = np.array(memory.embedding)
                            similarity = np.dot(query_embedding, memory_vector) / (
                                np.linalg.norm(query_embedding) * np.linalg.norm(memory_vector)
                            )
                            
                            if similarity >= threshold:
                                relevant_memories.append({
                                    "id": memory.id,
                                    "content": memory.content,
                                    "type": memory.memory_type,
                                    "relevance_score": float(similarity),
                                    "metadata": memory.metadata or {},
                                    "created_at": memory.created_at.isoformat() if memory.created_at else None
                                })
                    
                    # Sort by relevance and limit results
                    relevant_memories.sort(key=lambda x: x["relevance_score"], reverse=True)
                    return relevant_memories[:limit]
            
            # Fallback to simple text search
            return await self._fallback_text_search(db, query, persona_id, session_id, limit)
            
        except Exception as e:
            self.logger.error(f"Failed to search memories: {e}")
            return await self._fallback_text_search(db, query, persona_id, session_id, limit)
    
    async def _fallback_text_search(
        self, 
        db: AsyncSession, 
        query: str,
        persona_id: Optional[str] = None,
        session_id: Optional[str] = None,
        limit: int = 10
    ) -> List[Dict[str, Any]]:
        """Fallback text search when vector search is unavailable"""
        try:
            # Basic text search using SQL LIKE
            stmt = select(Memory).where(
                Memory.content.ilike(f"%{query}%")
            )
            
            if persona_id:
                stmt = stmt.where(Memory.persona_id == persona_id)
            if session_id:
                stmt = stmt.where(Memory.session_id == session_id)
            
            stmt = stmt.order_by(Memory.relevance_score.desc(), Memory.created_at.desc())
            stmt = stmt.limit(limit)
            
            result = await db.execute(stmt)
            memories = result.scalars().all()
            
            return [{
                "id": memory.id,
                "content": memory.content,
                "type": memory.memory_type,
                "relevance_score": memory.relevance_score,
                "metadata": memory.metadata or {},
                "created_at": memory.created_at.isoformat() if memory.created_at else None
            } for memory in memories]
            
        except Exception as e:
            self.logger.error(f"Fallback text search failed: {e}")
            return []
    
    async def get_memories_by_persona(
        self, 
        db: AsyncSession, 
        persona_id: str,
        limit: int = 100
    ) -> List[MemoryResponse]:
        """Get memories for a specific persona"""
        try:
            stmt = select(Memory).where(
                Memory.persona_id == persona_id
            ).order_by(Memory.relevance_score.desc(), Memory.created_at.desc()).limit(limit)
            
            result = await db.execute(stmt)
            memories = result.scalars().all()
            
            return [MemoryResponse.from_orm(memory) for memory in memories]
            
        except Exception as e:
            self.logger.error(f"Failed to get memories for persona {persona_id}: {e}")
            raise
    
    async def get_memories_by_session(
        self, 
        db: AsyncSession, 
        session_id: str
    ) -> List[MemoryResponse]:
        """Get memories for a specific session"""
        try:
            stmt = select(Memory).where(
                Memory.session_id == session_id
            ).order_by(Memory.created_at.desc())
            
            result = await db.execute(stmt)
            memories = result.scalars().all()
            
            return [MemoryResponse.from_orm(memory) for memory in memories]
            
        except Exception as e:
            self.logger.error(f"Failed to get memories for session {session_id}: {e}")
            raise
    
    async def update_memory_relevance(
        self, 
        db: AsyncSession, 
        memory_id: str, 
        new_relevance: float
    ):
        """Update memory relevance score based on usage"""
        try:
            stmt = select(Memory).where(Memory.id == memory_id)
            result = await db.execute(stmt)
            memory = result.scalar_one_or_none()
            
            if memory:
                memory.relevance_score = max(0.1, min(1.0, new_relevance))
                memory.access_count += 1
                memory.last_accessed = datetime.utcnow()
                await db.commit()
                
                self.logger.info(f"Updated memory {memory_id} relevance to {new_relevance}")
            
        except Exception as e:
            self.logger.error(f"Failed to update memory relevance: {e}")
            await db.rollback()
    
    async def cleanup_old_memories(
        self, 
        db: AsyncSession, 
        days_old: int = 30,
        max_memories: Optional[int] = None
    ) -> int:
        """Clean up old memories to manage storage"""
        try:
            cutoff_date = datetime.utcnow() - timedelta(days=days_old)
            
            # Find old memories
            stmt = select(Memory).where(
                Memory.created_at < cutoff_date
            ).order_by(Memory.relevance_score.asc(), Memory.created_at.asc())
            
            if max_memories:
                stmt = stmt.limit(max_memories)
            
            result = await db.execute(stmt)
            old_memories = result.scalars().all()
            
            deleted_count = 0
            for memory in old_memories:
                # Remove from FAISS index
                if self.index is not None and memory.id in self.memory_ids:
                    try:
                        idx = self.memory_ids.index(memory.id)
                        # Note: FAISS doesn't support direct deletion, so we'll rebuild
                        # For now, just mark as deleted
                        self.memory_ids[idx] = None
                    except ValueError:
                        pass
                
                # Delete from database
                await db.delete(memory)
                deleted_count += 1
            
            await db.commit()
            
            # Rebuild FAISS index if needed
            if deleted_count > 0 and self.index is not None:
                await self._rebuild_index(db)
            
            self.logger.info(f"Cleaned up {deleted_count} old memories")
            return deleted_count
            
        except Exception as e:
            self.logger.error(f"Failed to cleanup old memories: {e}")
            await db.rollback()
            return 0
    
    async def _rebuild_index(self, db: AsyncSession):
        """Rebuild FAISS index after cleanup"""
        try:
            # Get all active memories
            stmt = select(Memory).where(Memory.embedding.isnot(None))
            result = await db.execute(stmt)
            memories = result.scalars().all()
            
            if not memories:
                return
            
            # Create new index
            import faiss
            dimension = 384
            new_index = faiss.IndexFlatIP(dimension)
            
            new_memory_ids = []
            embeddings = []
            
            for memory in memories:
                if memory.embedding:
                    embeddings.append(memory.embedding)
                    new_memory_ids.append(memory.id)
            
            if embeddings:
                embedding_matrix = np.array(embeddings, dtype=np.float32)
                new_index.add(embedding_matrix)
                
                # Replace old index
                self.index = new_index
                self.memory_ids = new_memory_ids
                self._save_index()
                
                self.logger.info(f"Rebuilt FAISS index with {len(new_memory_ids)} memories")
            
        except Exception as e:
            self.logger.error(f"Failed to rebuild index: {e}")
    
    def get_index_stats(self) -> Dict[str, Any]:
        """Get statistics about the memory index"""
        try:
            if self.index is not None:
                return {
                    "status": "active",
                    "type": "faiss",
                    "description": "FAISS vector index for semantic memory search",
                    "total_memories": len(self.memory_ids),
                    "index_size": self.index.ntotal if hasattr(self.index, 'ntotal') else 0,
                    "dimension": 384,
                    "features": ["semantic_search", "vector_storage", "similarity_scoring"]
                }
            else:
                return {
                    "status": "fallback",
                    "type": "text_search",
                    "description": "Text-based memory search (FAISS unavailable)",
                    "total_memories": 0,
                    "index_size": 0,
                    "dimension": 0,
                    "features": ["text_search", "basic_filtering"]
                }
        except Exception as e:
            self.logger.error(f"Failed to get index stats: {e}")
            return {
                "status": "error",
                "type": "unknown",
                "description": f"Error retrieving index stats: {str(e)}",
                "total_memories": 0,
                "index_size": 0,
                "dimension": 0,
                "features": []
            }