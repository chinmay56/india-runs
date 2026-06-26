"""
Database — SQLite via SQLAlchemy.
"""
from __future__ import annotations

import os
from sqlalchemy import create_engine, Column, String, Float, Integer, JSON
from sqlalchemy.orm import DeclarativeBase, Session

DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./talentlens.db")

_connect_args = {"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {}
engine = create_engine(DATABASE_URL, connect_args=_connect_args)


class Base(DeclarativeBase):
    pass


class RankingResult(Base):
    __tablename__ = "ranking_results"

    candidate_id     = Column(String, primary_key=True)
    rank             = Column(Integer)
    final_score      = Column(Float)
    confidence_score = Column(Float)
    career_score     = Column(Float)
    behavior_score   = Column(Float)
    semantic_score   = Column(Float)
    reward_score     = Column(Float)
    skill_score      = Column(Float)
    logistics_score  = Column(Float)
    penalty_total    = Column(Integer)
    evidence_count   = Column(Integer)
    rewards          = Column(JSON)
    penalties        = Column(JSON)
    consistency_flags= Column(JSON)
    strengths            = Column(JSON)
    weaknesses           = Column(JSON)
    recommendation       = Column(String)
    summary              = Column(String)
    why_ranked           = Column(String)
    confidence_reasoning = Column(String)


def init_db() -> None:
    Base.metadata.create_all(bind=engine)


def get_db():
    with Session(engine) as session:
        yield session
