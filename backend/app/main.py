"""
TalentLens AI — FastAPI entry point.

Start:
    uvicorn app.main:app --reload
"""
from __future__ import annotations

import logging
import os
from contextlib import asynccontextmanager
from dotenv import load_dotenv

load_dotenv()  # loads DATABASE_URL from backend/.env

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from app.api.routes import router
from app.controllers import ranking_controller as ctrl
from app.models.database import init_db

logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Initialise DB (creates tables if they don't exist)
    init_db()
    logging.info("Database initialised")

    # Auto-load candidate data if env var set
    data_path = os.getenv("DATA_PATH")
    if data_path:
        try:
            n = ctrl.load_data(data_path)
            logging.info("Auto-loaded %d candidates from %s", n, data_path)
        except Exception as e:
            logging.warning("Auto-load failed: %s", e)
    yield


app = FastAPI(title="TalentLens AI", version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(router)


class LoadDataRequest(BaseModel):
    path: str


@app.post("/load-data")
async def load_data(request: LoadDataRequest):
    import asyncio
    try:
        loop = asyncio.get_event_loop()
        n = await loop.run_in_executor(None, ctrl.load_data, request.path)
        return {"loaded": n, "path": request.path, "status": "ok"}
    except FileNotFoundError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/health")
async def health():
    return {
        "status": "ok",
        "candidates_loaded": ctrl.candidates_loaded(),
        "rankings_available": len(ctrl.get_results()),
    }
