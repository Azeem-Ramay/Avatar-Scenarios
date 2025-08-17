"""
Database configuration and initialization module.
This module provides database connection and initialization functions.
"""

from app.models.base import Base, metadata
from app.models.database import (
    init_db,
    get_db,
    close_db,
    engine,
    AsyncSessionLocal
)

# Re-export the database functions and classes
__all__ = [
    'init_db',
    'get_db', 
    'close_db',
    'engine',
    'AsyncSessionLocal',
    'Base',
    'metadata'
]
