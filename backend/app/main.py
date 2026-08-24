"""FastAPI application for CASCADE impact analysis API layer."""

from typing import List
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from backend.app.models import (
    ProposedAction,
    AnalysisResult,
    HealthResponse,
    DemoScenario,
    DemoMetadataResponse,
)
from backend.app.demo_data import (
    get_demo_automations,
    get_demo_scenarios,
    get_demo_metadata,
)
from backend.app.analyzer import ImpactAnalyzer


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
# API Endpoints (Uniform /api Namespace)
# ------------------------------------------------------------------------------
@app.get("/api/health", response_model=HealthResponse, tags=["System"])
def health_check() -> HealthResponse:
    """Returns service health status."""
    return HealthResponse()


@app.get("/api/demo-scenarios", response_model=List[DemoScenario], tags=["Demo"])
def list_demo_scenarios() -> List[DemoScenario]:
    """Returns structured metadata for predefined CRM demo scenarios."""
    return get_demo_scenarios()


@app.get("/api/demo-metadata", response_model=DemoMetadataResponse, tags=["Demo"])
def get_metadata() -> DemoMetadataResponse:
    """Returns simplified inspection metadata of the synthetic demo environment."""
    return get_demo_metadata()


@app.post("/api/analyze", response_model=AnalysisResult, tags=["Analysis"])
def analyze_action(proposed_action: ProposedAction) -> AnalysisResult:
    """Validates proposed CRM action, executes deterministic impact analysis, and returns results."""
    return analyzer.analyze(proposed_action)
