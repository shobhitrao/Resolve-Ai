import json
from dataclasses import dataclass
from typing import Any
from app.core.config import get_settings


@dataclass
class LLMResult:
    text: str
    provider: str
    model: str
    used_fallback: bool = False


class LLMRouter:
    """Multi-provider LLM router: Gemini primary -> OpenAI fallback -> grounded extractive."""

    def __init__(self) -> None:
        self.settings = get_settings()

    async def generate_grounded_answer(
        self,
        *,
        system_instruction: str,
        user_query: str,
        evidence_blocks: list[dict[str, Any]],
        tool_results: dict[str, Any],
        complex_task: bool = False,
    ) -> LLMResult:
        prompt = self._build_grounded_prompt(user_query, evidence_blocks, tool_results)

        providers = self._ordered_providers()
        for provider in providers:
            try:
                if provider == "gemini" and self.settings.gemini_api_key:
                    model = (
                        self.settings.gemini_pro_model
                        if complex_task
                        else self.settings.gemini_model
                    )
                    text = await self._call_gemini(model, system_instruction, prompt)
                    return LLMResult(text=text, provider="gemini", model=model)
                if provider == "openai" and self.settings.openai_api_key:
                    model = self.settings.openai_model
                    text = await self._call_openai(model, system_instruction, prompt)
                    return LLMResult(
                        text=text,
                        provider="openai",
                        model=model,
                        used_fallback=(self.settings.llm_primary_provider == "gemini"),
                    )
            except Exception:
                continue

        # Deterministic grounded synthesis when no external LLM key is active or reachable
        return LLMResult(
            text=self._deterministic_grounded_synthesis(user_query, evidence_blocks, tool_results),
            provider="extractive_grounded",
            model="deterministic-v1",
            used_fallback=True,
        )

    def _ordered_providers(self) -> list[str]:
        if self.settings.llm_primary_provider.lower() == "openai":
            return ["openai", "gemini"]
        return ["gemini", "openai"]

    def _build_grounded_prompt(
        self,
        user_query: str,
        evidence_blocks: list[dict[str, Any]],
        tool_results: dict[str, Any],
    ) -> str:
        return (
            "USER QUESTION:\n"
            f"{user_query}\n\n"
            "VERIFIED DOCUMENT EVIDENCE (cite using [source: <sourceName>, <pageOrRow>]):\n"
            f"{json.dumps(evidence_blocks, ensure_ascii=False, indent=2)}\n\n"
            "DETERMINISTIC TOOL OUTPUTS (exact computed values; do not alter numbers):\n"
            f"{json.dumps(tool_results, ensure_ascii=False, indent=2)}\n\n"
            "STRICT RULES:\n"
            "1. Only state facts and numbers directly present in VERIFIED DOCUMENT EVIDENCE or DETERMINISTIC TOOL OUTPUTS.\n"
            "2. Include inline citations for every factual claim.\n"
            "3. If the evidence is insufficient to answer any part of the question, state clearly what data is missing. Do NOT guess."
        )

    async def _call_gemini(self, model: str, system_instruction: str, prompt: str) -> str:
        from google import genai
        from google.genai import types

        client = genai.Client(api_key=self.settings.gemini_api_key)
        response = await client.aio.models.generate_content(
            model=model,
            contents=prompt,
            config=types.GenerateContentConfig(
                system_instruction=system_instruction,
                temperature=0.1,
            ),
        )
        return (response.text or "").strip()

    async def _call_openai(self, model: str, system_instruction: str, prompt: str) -> str:
        from openai import AsyncOpenAI

        client = AsyncOpenAI(api_key=self.settings.openai_api_key)
        response = await client.chat.completions.create(
            model=model,
            temperature=0.1,
            messages=[
                {"role": "system", "content": system_instruction},
                {"role": "user", "content": prompt},
            ],
        )
        return (response.choices[0].message.content or "").strip()

    def _deterministic_grounded_synthesis(
        self,
        user_query: str,
        evidence_blocks: list[dict[str, Any]],
        tool_results: dict[str, Any],
    ) -> str:
        lines: list[str] = []

        if tool_results:
            for tool_name, payload in tool_results.items():
                summary = payload.get("summary") if isinstance(payload, dict) else None
                if summary:
                    lines.append(f"{summary} [tool: {tool_name}]")

        for item in evidence_blocks[:3]:
            excerpt = str(item.get("excerpt", "")).strip()
            src = item.get("sourceName", "document")
            loc = item.get("pageOrRow") or "chunk"
            if excerpt:
                lines.append(f"{excerpt} [source: {src}, {loc}]")

        if not lines:
            return (
                f"Insufficient verified evidence in your workspace to answer: \"{user_query}\". "
                "Please upload relevant policy documents, runbooks, or CSV/Excel datasets to the Knowledge Base."
            )

        return "\n\n".join(lines)
