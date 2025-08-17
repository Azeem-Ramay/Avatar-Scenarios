"""
Base model definitions to avoid circular imports
"""

from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy import MetaData

# Base class for all models
Base = declarative_base()

# Metadata for database operations
metadata = MetaData()
