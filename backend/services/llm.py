"""LLM client abstraction — wraps Google Gemini."""

from __future__ import annotations

import json
import logging
from typing import Any, AsyncIterator

import google.generativeai as genai

from backend.config import config

logger = logging.getLogger(__name__)


class LLMClient:
    """Thin wrapper around the Gemini generative-AI SDK."""

    def __init__(self, api_key: str | None = None, model: str = "gemini-2.0-flash"):
        self._api_key = api_key or config.GEMINI_API_KEY
        genai.configure(api_key=self._api_key)
        self._model_name = model

    def _get_model(self, system_prompt: str = "") -> genai.GenerativeModel:
        """Create a GenerativeModel with system_instruction baked in."""
        return genai.GenerativeModel(
            self._model_name,
            system_instruction=system_prompt or None,
        )

    # ------------------------------------------------------------------
    # Core API
    # ------------------------------------------------------------------

    async def chat_completion(
        self,
        messages: list[dict[str, str]],
        system_prompt: str = "",
        temperature: float = 0.7,
    ) -> str:
        """Send a multi-turn chat and return the assistant reply as a string."""
        model = self._get_model(system_prompt)
        contents = self._to_gemini_contents(messages)
        generation_config = genai.GenerationConfig(temperature=temperature)

        response = await model.generate_content_async(
            contents,
            generation_config=generation_config,
        )
        return response.text

    async def structured_output(
        self,
        messages: list[dict[str, str]],
        system_prompt: str = "",
        response_schema: dict[str, Any] | None = None,
        temperature: float = 0.3,
    ) -> dict[str, Any]:
        """Return a parsed JSON object from the LLM."""
        json_instruction = (
            "\n\nYou MUST respond with valid JSON only. No markdown fences, no "
            "commentary — just the raw JSON object."
        )
        full_system = (system_prompt or "") + json_instruction

        raw = await self.chat_completion(
            messages, system_prompt=full_system, temperature=temperature
        )

        # Strip markdown fences if the model adds them anyway
        cleaned = raw.strip()
        if cleaned.startswith("```"):
            cleaned = cleaned.split("\n", 1)[1] if "\n" in cleaned else cleaned[3:]
        if cleaned.endswith("```"):
            cleaned = cleaned[:-3]
        cleaned = cleaned.strip()

        return json.loads(cleaned)

    async def stream_chat(
        self,
        messages: list[dict[str, str]],
        system_prompt: str = "",
        temperature: float = 0.7,
    ) -> AsyncIterator[str]:
        """Yield text chunks as they arrive from the model."""
        model = self._get_model(system_prompt)
        contents = self._to_gemini_contents(messages)
        generation_config = genai.GenerationConfig(temperature=temperature)

        response = await model.generate_content_async(
            contents,
            generation_config=generation_config,
            stream=True,
        )
        async for chunk in response:
            if chunk.text:
                yield chunk.text

    # ------------------------------------------------------------------
    # Helpers
    # ------------------------------------------------------------------

    @staticmethod
    def _to_gemini_contents(messages: list[dict[str, str]]) -> list[dict]:
        """Convert [{role, content}] to Gemini's content format."""
        contents: list[dict] = []
        for msg in messages:
            role = msg["role"]
            # Gemini uses "user" and "model" (not "assistant" / "friction")
            if role in ("assistant", "friction", "system"):
                role = "model"
            contents.append({"role": role, "parts": [msg["content"]]})
        return contents
