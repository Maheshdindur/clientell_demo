"""Tests for CASCADE AI explanation layer and transaction chat."""

import pytest
from unittest.mock import MagicMock, patch
from fastapi.testclient import TestClient

from app.main import app
from app.models import (
    ProposedAction,
    AnalysisResult,
    AIExplainRequest,
    AIChatRequest,
    ChatMessage,
    RiskLevel,
    CascadeMetrics,
)
from app.ai.service import AIService
from app.ai.provider import GroqAIProvider, GroqProviderError
from app.ai.prompts import format_analysis_context, build_explain_prompt, build_chat_prompt


@pytest.fixture
def client() -> TestClient:
    return TestClient(app)


@pytest.fixture
def sample_analysis() -> tuple[ProposedAction, AnalysisResult]:
    action = ProposedAction(
        object="Opportunity",
        field="StageName",
        proposed_value="Closed Won",
        affected_record_count=500,
    )
    result = AnalysisResult(
        proposed_action=action,
        directly_triggered_automations=[],
        reachable_automations=[],
        reachable_fields=[],
        cascade_paths=[],
        cycles=[],
        multiple_writer_conflicts=[],
        metrics=CascadeMetrics(
            directly_triggered_automations_count=0,
            reachable_automations_count=0,
            reachable_fields_count=0,
            max_cascade_depth=0,
            reachable_cycles_count=0,
            multiple_writer_conflicts_count=0,
        ),
        risk_level=RiskLevel.LOW,
    )
    return action, result


class TestAIPromptFormatting:

    def test_format_analysis_context(self, sample_analysis):
        action, result = sample_analysis
        context = format_analysis_context(action, result)
        assert "PROPOSED ACTION:" in context
        assert "Opportunity.StageName" in context
        assert "DETERMINISTIC CASCADE ANALYSIS FINDINGS:" in context
        assert "Risk Level: LOW" in context

    def test_build_explain_prompt(self, sample_analysis):
        action, result = sample_analysis
        messages = build_explain_prompt(action, result)
        assert len(messages) == 2
        assert messages[0]["role"] == "system"
        assert "Detected by CASCADE" in messages[1]["content"]
        assert "AI Recommendation" in messages[1]["content"]

    def test_build_chat_prompt(self, sample_analysis):
        action, result = sample_analysis
        history = [
            ChatMessage(role="user", content="Why is this safe?"),
            ChatMessage(role="assistant", content="It has 0 triggers."),
        ]
        prompt = build_chat_prompt(action, result, history, "What about Opportunity.Amount?")
        assert len(prompt) == 4
        assert prompt[0]["role"] == "system"
        assert prompt[1]["role"] == "user"
        assert prompt[2]["role"] == "assistant"
        assert prompt[3]["role"] == "user"
        assert prompt[3]["content"] == "What about Opportunity.Amount?"


class TestAIEndpointsGracefulFailure:

    def test_explain_without_api_key_returns_503(self, client: TestClient, sample_analysis):
        """Verify POST /api/ai/explain fails gracefully with 503 when GROQ_API_KEY is unset."""
        action, result = sample_analysis
        payload = {
            "proposed_action": action.model_dump(),
            "analysis_result": result.model_dump(),
        }
        with patch.dict("os.environ", {}, clear=True):
            response = client.post("/api/ai/explain", json=payload)
            assert response.status_code == 503
            data = response.json()
            assert "GROQ_API_KEY" in data["detail"]

    def test_chat_without_api_key_returns_503(self, client: TestClient, sample_analysis):
        """Verify POST /api/ai/chat fails gracefully with 503 when GROQ_API_KEY is unset."""
        action, result = sample_analysis
        payload = {
            "proposed_action": action.model_dump(),
            "analysis_result": result.model_dump(),
            "messages": [],
            "question": "Why is this low risk?",
        }
        with patch.dict("os.environ", {}, clear=True):
            response = client.post("/api/ai/chat", json=payload)
            assert response.status_code == 503
            data = response.json()
            assert "GROQ_API_KEY" in data["detail"]

    def test_mocked_groq_completion_success(self, client: TestClient, sample_analysis):
        """Verify POST /api/ai/explain and /api/ai/chat return structured response with mocked Groq SDK."""
        action, result = sample_analysis
        explain_payload = {
            "proposed_action": action.model_dump(),
            "analysis_result": result.model_dump(),
        }

        mock_provider = MagicMock()
        mock_provider.generate_completion.return_value = "Summary: Safe update.\nDetected by CASCADE: 0 cycles.\nAI Recommendation: Proceed."

        with patch("app.main.ai_service.provider", mock_provider):
            resp = client.post("/api/ai/explain", json=explain_payload)
            assert resp.status_code == 200
            data = resp.json()
            assert data["status"] == "success"
            assert "Safe update" in data["explanation"]

            # Test chat endpoint with mock
            mock_provider.generate_completion.return_value = "The risk is LOW because 0 automations trigger."
            chat_payload = {
                "proposed_action": action.model_dump(),
                "analysis_result": result.model_dump(),
                "messages": [{"role": "user", "content": "Why LOW?"}],
                "question": "Is it safe?",
            }
            resp_chat = client.post("/api/ai/chat", json=chat_payload)
            assert resp_chat.status_code == 200
            data_chat = resp_chat.json()
            assert data_chat["status"] == "success"
            assert "The risk is LOW" in data_chat["answer"]
