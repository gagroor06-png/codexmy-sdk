from __future__ import annotations

import json
import os
from dataclasses import dataclass
from typing import Any
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen


class APIError(RuntimeError):
    def __init__(self, message: str, status_code: int | None = None, body: Any = None):
        super().__init__(message)
        self.status_code = status_code
        self.body = body


@dataclass(frozen=True)
class _Transport:
    api_key: str
    base_url: str
    timeout: float

    def request(self, method: str, path: str, payload: dict[str, Any] | None = None) -> dict[str, Any]:
        body = json.dumps(payload).encode("utf-8") if payload is not None else None
        request = Request(
            self.base_url + path,
            data=body,
            method=method,
            headers={"Authorization": f"Bearer {self.api_key}", "Content-Type": "application/json", "Accept": "application/json", "User-Agent": "codexmy-python/0.1.0"},
        )
        try:
            with urlopen(request, timeout=self.timeout) as response:
                raw = response.read().decode("utf-8")
                return json.loads(raw) if raw else {}
        except HTTPError as exc:
            raw = exc.read().decode("utf-8", "replace")
            try:
                parsed = json.loads(raw)
            except json.JSONDecodeError:
                parsed = raw
            message = parsed.get("error", {}).get("message") if isinstance(parsed, dict) and isinstance(parsed.get("error"), dict) else None
            raise APIError(message or f"CodexMy returned HTTP {exc.code}", exc.code, parsed) from exc
        except URLError as exc:
            raise APIError(f"Could not reach CodexMy: {exc.reason}") from exc


class _Responses:
    def __init__(self, transport: _Transport):
        self._transport = transport

    def create(self, *, model: str, input: Any, **options: Any) -> dict[str, Any]:
        if not model.strip():
            raise ValueError("model must not be empty")
        if input is None or input == "":
            raise ValueError("input must not be empty")
        return self._transport.request("POST", "/responses", {"model": model, "input": input, **options})


class _Models:
    def __init__(self, transport: _Transport):
        self._transport = transport

    def list(self) -> list[dict[str, Any]]:
        payload = self._transport.request("GET", "/models")
        data = payload.get("data", [])
        return data if isinstance(data, list) else []


class CodexMy:
    def __init__(self, api_key: str | None = None, *, base_url: str = "https://api.codexmy.shop/v1", timeout: float = 60.0):
        key = (api_key or os.getenv("CODEXMY_API_KEY") or os.getenv("OPENAI_API_KEY") or "").strip()
        if not key:
            raise ValueError("Set api_key or CODEXMY_API_KEY")
        transport = _Transport(key, base_url.rstrip("/"), timeout)
        self.responses = _Responses(transport)
        self.models = _Models(transport)

    def health(self) -> bool:
        return bool(self.models.list())
