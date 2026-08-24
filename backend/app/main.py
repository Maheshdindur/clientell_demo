"""FastAPI application for CASCADE impact analysis API layer."""

from typing import List
from fastapi import FastAPI, APIRouter
from fastapi.middleware.cors import CORSMiddleware

from app.models import (
    ProposedAction,
    AnalysisResult,
    HealthResponse,
    DemoScenario,
    DemoMetadataResponse,
)
from app.demo_data import (
    get_demo_automations,
    get_demo_scenarios,
    get_demo_metadata,
)
from app.analyzer import ImpactAnalyzer


app = FastAPI(
    title="CASCADE API",
    description="Pre-execution impact analysis for AI-driven CRM changes.",
    version="1.0.0",
)

# ------------------------------------------------------------------------------
# Development CORS Configuration (configured specifically for local Vite frontend)
# ------------------------------------------------------------------------------
allowed_origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ------------------------------------------------------------------------------
# Analyzer Service Initialization
# ------------------------------------------------------------------------------
analyzer = ImpactAnalyzer(get_demo_automations())

# ------------------------------------------------------------------------------
# API Endpoints (Router mounted under both /api and root for deployment resilience)
# ------------------------------------------------------------------------------
router = APIRouter()


@router.get("/health", response_model=HealthResponse, tags=["System"])
def health_check() -> HealthResponse:
    """Returns service health status."""
    return HealthResponse()


@router.get("/demo-scenarios", response_model=List[DemoScenario], tags=["Demo"])
def list_demo_scenarios() -> List[DemoScenario]:
    """Returns structured metadata for predefined CRM demo scenarios."""
    return get_demo_scenarios()


@router.get("/demo-metadata", response_model=DemoMetadataResponse, tags=["Demo"])
def get_metadata() -> DemoMetadataResponse:
    """Returns simplified inspection metadata of the synthetic demo environment."""
    return get_demo_metadata()


@router.post("/analyze", response_model=AnalysisResult, tags=["Analysis"])
def analyze_action(proposed_action: ProposedAction) -> AnalysisResult:
    """Validates proposed CRM action, executes deterministic impact analysis, and returns results."""
    return analyzer.analyze(proposed_action)


# Include router under both '/api' and '/' so requests succeed regardless of whether
# the cloud proxy/rewrite preserves or strips the /api prefix.
app.include_router(router, prefix="/api")
app.include_router(router)
