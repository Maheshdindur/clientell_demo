"""Groq AI Provider implementation using official Groq Python SDK."""

import os
from typing import List, Dict, Any, Optional
from groq import Groq, APIError, APIConnectionError, RateLimitError

GROQ_MODEL = "openai/gpt-oss-120b"


class GroqProviderError(Exception):
    """Custom exception representing Groq provider failures."""
    pass


class GroqAIProvider:
    """Manages AI completions using the official Groq Python SDK."""

    def __init__(self, api_key: Optional[str] = None):
        raw_key = api_key or os.getenv("GROQ_API_KEY")
        self._api_key = raw_key.strip() if raw_key else None
        self._client: Optional[Groq] = None
        if self._api_key:
            self._client = Groq(api_key=self._api_key)

    @property
    def is_configured(self) -> bool:
        """Returns True if a valid API key is present."""
        return bool(self._api_key and self._api_key.strip())

    def _get_client(self) -> Groq:
        """Lazily initializes and returns the Groq client instance with sanitized API key."""
        raw_key = self._api_key or os.getenv("GROQ_API_KEY")
        self._api_key = raw_key.strip() if raw_key else None
        
        if not self._api_key:
            raise GroqProviderError(
                "GROQ_API_KEY environment variable is not configured. "
                "AI explanations are disabled, but deterministic analysis remains fully functional."
            )
        
        if not self._client:
            self._client = Groq(api_key=self._api_key)
        return self._client

    def generate_completion(self, messages: List[Dict[str, str]], temperature: float = 0.2) -> str:
        """Executes a chat completion call with the configured Groq model."""
        client = self._get_client()
        try:
            response = client.chat.completions.create(
                model=GROQ_MODEL,
                messages=messages,
                temperature=temperature,
                max_tokens=1024,
            )
            if not response.choices or not response.choices[0].message.content:
                raise GroqProviderError("Groq returned an empty response.")
            return response.choices[0].message.content.strip()
        except (APIError, APIConnectionError, RateLimitError) as e:
            raise GroqProviderError(f"Groq API error: {str(e)}")
        except Exception as e:
            raise GroqProviderError(f"Unexpected error communicating with Groq: {str(e)}")
