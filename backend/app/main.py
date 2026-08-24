"""FastAPI application for CASCADE impact analysis API layer."""

from typing import List
from fastapi import FastAPI, APIRouter, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware

from app.models import (
    ProposedAction,
    AnalysisResult,
    HealthResponse,
    DemoScenario,
    DemoMetadataResponse,
    AIExplainRequest,
    AIExplainResponse,
    AIChatRequest,
    AIChatResponse,
)
from app.demo_data import (
    get_demo_automations,
    get_demo_scenarios,
    get_demo_metadata,
)
from app.analyzer import ImpactAnalyzer
from app.ai.service import AIService
from app.ai.provider import GroqProviderError


app = FastAPI(
    title="CASCADE API",
    description="Pre-execution impact analysis for AI-driven CRM changes with Groq AI explanation layer.",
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
# Service Initializations
# ------------------------------------------------------------------------------
analyzer = ImpactAnalyzer(get_demo_automations())
ai_service = AIService()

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


@router.post("/ai/explain", response_model=AIExplainResponse, tags=["AI"])
def explain_analysis(request: AIExplainRequest) -> AIExplainResponse:
    """Generates an initial AI explanation of the deterministic CASCADE analysis."""
    try:
        return ai_service.explain(request)
    except GroqProviderError as e:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(e),
        )
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"An unexpected error occurred during AI explanation: {str(e)}",
        )


@router.post("/ai/chat", response_model=AIChatResponse, tags=["AI"])
def chat_with_analysis(request: AIChatRequest) -> AIChatResponse:
    """Processes follow-up conversational questions about the current transaction."""
    try:
        return ai_service.chat(request)
    except GroqProviderError as e:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(e),
        )
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"An unexpected error occurred during AI chat: {str(e)}",
        )


# Include router under both '/api' and '/' so requests succeed regardless of whether
# the cloud proxy/rewrite preserves or strips the /api prefix.
app.include_router(router, prefix="/api")
app.include_router(router)
