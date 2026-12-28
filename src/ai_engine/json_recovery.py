import json
import re
from typing import Any, TypeVar
from pydantic import BaseModel, ValidationError

T = TypeVar("T", bound=BaseModel)


class AIOutputValidationError(ValueError):
    """Raised when an LLM output cannot be recovered into valid JSON or schema."""


def parse_and_recover_json(raw_text: str) -> Any:
    """Recover valid JSON from markdown fences, surrounding prose, or trailing commas."""
    if not raw_text or not raw_text.strip():
        raise AIOutputValidationError("Empty AI response.")

    cleaned = raw_text.strip()

    # 1. Extract content inside markdown code fences if present
    fence_match = re.search(r"```(?:json)?\s*([\s\S]*?)```", cleaned, flags=re.IGNORECASE)
    if fence_match:
        cleaned = fence_match.group(1).strip()

    # 2. Direct parse attempt
    try:
        return json.loads(cleaned)
    except json.JSONDecodeError:
        pass

    # 3. Strip leading/trailing prose around outermost { ... } or [ ... ]
    obj_start = cleaned.find("{")
    arr_start = cleaned.find("[")
    candidates = [idx for idx in (obj_start, arr_start) if idx != -1]
    if candidates:
        start = min(candidates)
        open_ch = cleaned[start]
        close_ch = "}" if open_ch == "{" else "]"
        end = cleaned.rfind(close_ch)
        if end > start:
            snippet = cleaned[start : end + 1]
            # Remove trailing commas before } or ]
            snippet_no_trailing = re.sub(r",\s*([}\]])", r"\1", snippet)
            try:
                return json.loads(snippet_no_trailing)
            except json.JSONDecodeError:
                pass

    raise AIOutputValidationError("Could not parse valid JSON from AI response.")


def validate_model_output(raw_text: str, schema_cls: type[T]) -> T:
    data = parse_and_recover_json(raw_text)
    try:
        return schema_cls.model_validate(data)
    except ValidationError as exc:
        raise AIOutputValidationError(f"AI output failed schema validation: {exc}") from exc
