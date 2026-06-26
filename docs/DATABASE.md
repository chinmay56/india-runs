# TalentLens AI — Database Setup

## Current Setup: SQLite (Development)

No installation required. SQLite runs as a file — the database is created automatically on first run.

### File location
```
talentlens-ai/backend/talentlens.db
```

### Create the database

```powershell
cd "C:\Users\chinm\Documents\india runs\talentlens-ai\backend"
python -c "from app.models.database import init_db; init_db(); print('DB ready')"
```

---

## Database Models

The current system uses in-memory state for ranking (fast, no DB needed for the challenge submission).

If you want to persist ranking results across restarts, add these tables:

### `app/models/database.py`

```python
from sqlalchemy import create_engine, Column, String, Float, Integer, JSON, Boolean
from sqlalchemy.orm import DeclarativeBase, Session

DATABASE_URL = "sqlite:///./talentlens.db"
engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})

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
    rewards          = Column(JSON)
    penalties        = Column(JSON)
    strengths        = Column(JSON)
    weaknesses       = Column(JSON)
    recommendation   = Column(String)
    summary          = Column(String)

def init_db():
    Base.metadata.create_all(bind=engine)

def get_db():
    with Session(engine) as session:
        yield session
```

### Install SQLAlchemy (already in requirements.txt)
```powershell
pip install sqlalchemy==2.0.30
```

---

## Migrate to PostgreSQL (Production)

### 1. Install PostgreSQL driver
```powershell
pip install psycopg2-binary==2.9.9
```

### 2. Change the connection URL in `database.py`
```python
DATABASE_URL = "postgresql://username:password@localhost:5432/talentlens"
```

### 3. Create the database
```sql
CREATE DATABASE talentlens;
CREATE USER talentlens_user WITH PASSWORD 'your_password';
GRANT ALL PRIVILEGES ON DATABASE talentlens TO talentlens_user;
```

### 4. Run migrations
```powershell
python -c "from app.models.database import init_db; init_db()"
```

---

## Environment Variables

Create a `.env` file in `backend/`:

```env
DATABASE_URL=sqlite:///./talentlens.db
DATA_PATH=../India_runs_data_and_ai_challenge/candidates.jsonl
```

Load it in `main.py` with:
```powershell
pip install python-dotenv==1.0.1
```

```python
from dotenv import load_dotenv
load_dotenv()
```

---

## For the Challenge (No DB Needed)

The challenge only requires `submission.csv`. The full pipeline runs entirely in memory:

```powershell
# 1. Start server
cd "C:\Users\chinm\Documents\india runs\talentlens-ai\backend"
uvicorn app.main:app --reload

# 2. Load data + rank via the frontend at http://localhost:3000/upload
#    OR via API:

Invoke-RestMethod -Method POST -Uri "http://localhost:8000/load-data" `
  -ContentType "application/json" `
  -Body '{"path": "../India_runs_data_and_ai_challenge/candidates.jsonl"}'

Invoke-RestMethod -Method POST -Uri "http://localhost:8000/rank" `
  -ContentType "application/json" `
  -Body '{"jd": {"role":"","must_have":[],"preferred":[],"experience":"","negative_signals":[]}, "top_n": 100}'

# 3. submission.csv is written to:
#    backend/data/submissions/submission.csv

# 4. Validate it
cd "..\India_runs_data_and_ai_challenge"
python validate_submission.py --submission ..\backend\data\submissions\submission.csv
```
