"""AIService orchestrating prompt building, provider invocation, and error handling."""

import logging
from typing import Optional
from app.models import (
    ProposedAction,
    AnalysisResult,
    AIExplainRequest,
    AIExplainResponse,
    AIChatRequest,
    AIChatResponse,
)
from .provider import GroqAIProvider, GroqProviderError
from .prompts import build_explain_prompt, build_chat_prompt

logger = logging.getLogger("cascade.ai")


class AIService:
    """High-level service coordinating AI explanations and conversational Q&A."""

    def __init__(self, provider: Optional[GroqAIProvider] = None):
        self.provider = provider or GroqAIProvider()

    def explain(self, request: AIExplainRequest) -> AIExplainResponse:
        """Generates an initial explanation of deterministic CASCADE findings."""
        messages = build_explain_prompt(request.proposed_action, request.analysis_result)
        try:
            explanation = self.provider.generate_completion(messages, temperature=0.2)
            return AIExplainResponse(explanation=explanation, status="success")
        except GroqProviderError as e:
            logger.warning(f"AI Explain failed: {e}")
            raise

    def chat(self, request: AIChatRequest) -> AIChatResponse:
        """Processes follow-up conversational questions for the current transaction."""
        messages = build_chat_prompt(
            request.proposed_action,
            request.analysis_result,
            request.messages,
            request.question,
        )
        try:
            answer = self.provider.generate_completion(messages, temperature=0.3)
            return AIChatResponse(answer=answer, status="success")
        except GroqProviderError as e:
            logger.warning(f"AI Chat failed: {e}")
            raise
