"""
API principale — étend le serveur WhatsApp agent avec le panel admin
"""
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from contextlib import asynccontextmanager
from dotenv import load_dotenv
from loguru import logger
import os

load_dotenv()

from backend.models.db import create_tables
from backend.routers.auth_router import router as auth_router
from backend.routers.admin_router import router as admin_router
from backend.routers.merchant_router import router as merchant_router

@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Création des tables...")
    create_tables()
    logger.info("API Panel Admin prête")
    yield

app = FastAPI(title="WhatsApp SaaS — Admin API", version="1.0.0", lifespan=lifespan)

app.add_middleware(CORSMiddleware,
    allow_origins=["http://localhost:3000", os.getenv("FRONTEND_URL", "*")],
    allow_credentials=True, allow_methods=["*"], allow_headers=["*"])

app.include_router(auth_router, prefix="/api/v1")
app.include_router(admin_router, prefix="/api/v1")
app.include_router(merchant_router, prefix="/api/v1")

@app.get("/api/v1/health")
def health():
    return {"status": "ok", "service": "WhatsApp SaaS Admin API"}
