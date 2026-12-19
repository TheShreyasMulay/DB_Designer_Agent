"""LLM provider initialization for the multi-agent pipeline."""

import os
from typing import Optional


def is_valid_key(value: Optional[str]) -> bool:
    """Return True if env var looks like a real API key rather than a placeholder."""
    if not value:
        return False
    stripped = value.strip()
    lowered = stripped.lower()
    if not stripped or lowered.startswith(("your_", "<your", "sk-xxx", "replace_", "placeholder")):
        return False
    return True


def initialize_llm():
    """Initialize the LLM based on available API keys (Groq -> Gemini -> OpenRouter)."""
    groq_api_key = os.getenv("GROQ_API_KEY")
    if is_valid_key(groq_api_key):
        from langchain_groq import ChatGroq
        groq_model = os.getenv("GROQ_MODEL", "llama-3.3-70b-versatile")
        print(f"✓ Using Groq API ({groq_model}) for Multi-Agent generation.")
        return ChatGroq(
            model_name=groq_model,
            temperature=0.1,
            api_key=groq_api_key,
            max_retries=2,
        )

    gemini_api_key = os.getenv("GEMINI_API_KEY")
    if is_valid_key(gemini_api_key):
        from langchain_google_genai import ChatGoogleGenerativeAI
        gemini_model = os.getenv("GEMINI_MODEL", "gemini-2.0-flash")
        print(f"✓ Using Google Gemini API ({gemini_model}) for Multi-Agent generation.")
        return ChatGoogleGenerativeAI(
            model=gemini_model,
            temperature=0.1,
            google_api_key=gemini_api_key,
        )

    openai_api_key = os.getenv("OPENAI_API_KEY")
    if is_valid_key(openai_api_key):
        openrouter_base = os.getenv("OPENROUTER_BASE_URL", "https://openrouter.ai/api/v1")
        openrouter_model = os.getenv("OPENROUTER_MODEL", "meta-llama/llama-3.3-70b-instruct")
        from langchain_openai import ChatOpenAI
        print(f"✓ Using OpenRouter ({openrouter_model}) for Multi-Agent generation.")
        return ChatOpenAI(
            model=openrouter_model,
            base_url=openrouter_base,
            api_key=openai_api_key,
            temperature=0.1,
            timeout=120.0,
            max_retries=2,
            streaming=False,
        )

    print("⚠ Warning: No valid API Keys found in environment. Running Multi-Agent deterministic fallback mode.")
    return None
