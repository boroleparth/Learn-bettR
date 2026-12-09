"""Talk to the drafting/reviewing models.

Providers are configured in pipeline/providers.yaml. Three kinds:

- anthropic: Claude through the official `anthropic` Python SDK (streaming, adaptive
  thinking, server-side refusal fallbacks). Credentials: ANTHROPIC_API_KEY or an
  `ant auth login` profile.
- openai:    any host with an OpenAI-compatible /chat/completions endpoint, such as
             NVIDIA's API catalog for Nemotron. Key read from the env var named in the config.
- mock:      no network; used by the tests.

Every call is stateless: one system prompt plus one user message in, text out.
"""
from __future__ import annotations

import json
import os
import re
import time
import urllib.error
import urllib.request

import yaml


class LLMError(Exception):
    pass


def load_providers(path) -> dict:
    with open(path) as f:
        return yaml.safe_load(f) or {}


def get_provider(config: dict, name: str | None, role: str) -> dict:
    name = name or config.get("defaults", {}).get(role)
    providers = config.get("providers", {})
    if name not in providers:
        raise LLMError(f"unknown provider '{name}'. Known: {', '.join(providers)}")
    return {"name": name, **providers[name]}


def complete(provider: dict, system: str, user: str) -> tuple[str, dict]:
    kind = provider.get("kind")
    if kind == "anthropic":
        return _anthropic(provider, system, user)
    if kind == "openai":
        return _openai(provider, system, user)
    if kind == "mock":
        return _mock(system, user)
    raise LLMError(f"provider '{provider['name']}' has unknown kind '{kind}'")


# ── Claude (official SDK) ─────────────────────────────────────
def _anthropic(p: dict, system: str, user: str) -> tuple[str, dict]:
    try:
        import anthropic
    except ImportError as e:
        raise LLMError("the Claude provider needs the SDK: pip install -r pipeline/requirements.txt") from e

    client = anthropic.Anthropic(max_retries=p.get("max_retries", 4))
    kwargs = dict(
        model=p["model"],
        max_tokens=p.get("max_tokens", 64000),
        # The system prompt (template + example pack) is identical across a batch: cache it.
        system=[{"type": "text", "text": system, "cache_control": {"type": "ephemeral"}}],
        messages=[{"role": "user", "content": user}],
        thinking={"type": "adaptive"},
        output_config={"effort": p.get("effort", "high")},
    )
    if p.get("fallbacks"):
        # Server-side refusal fallback: if a safety classifier declines, the API re-runs
        # the request on Anthropic's recommended fallback model inside the same call.
        kwargs["betas"] = ["server-side-fallback-2026-07-01"]
        kwargs["fallbacks"] = p["fallbacks"]
    try:
        with client.beta.messages.stream(**kwargs) as stream:
            msg = stream.get_final_message()
    except anthropic.AuthenticationError as e:
        raise LLMError("Claude rejected the credentials: run `ant auth login` or set ANTHROPIC_API_KEY") from e
    except anthropic.PermissionDeniedError as e:
        raise LLMError(f"Claude: permission denied ({e.message})") from e
    except anthropic.NotFoundError as e:
        raise LLMError(f"Claude: model '{p['model']}' not found ({e.message})") from e
    except anthropic.RateLimitError as e:
        raise LLMError("Claude: still rate limited after retries; try again later") from e
    except anthropic.BadRequestError as e:
        raise LLMError(f"Claude: bad request ({e.message})") from e
    except anthropic.APIStatusError as e:
        raise LLMError(f"Claude: API error {e.status_code} ({e.message})") from e
    except anthropic.APIConnectionError as e:
        raise LLMError("Claude: could not connect to the API") from e

    if msg.stop_reason == "refusal":
        category = getattr(msg.stop_details, "category", None) if msg.stop_details else None
        raise LLMError(f"Claude declined the request (category: {category})")
    if msg.stop_reason == "max_tokens":
        raise LLMError("Claude hit max_tokens before finishing; raise max_tokens in providers.yaml")
    text = "".join(b.text for b in msg.content if b.type == "text")
    usage = {"model": msg.model, "input": msg.usage.input_tokens, "output": msg.usage.output_tokens,
             "cache_read": getattr(msg.usage, "cache_read_input_tokens", 0) or 0}
    return text, usage


# ── OpenAI-compatible hosts (NVIDIA API catalog for Nemotron, OpenRouter, local servers) ──
def _openai(p: dict, system: str, user: str) -> tuple[str, dict]:
    key = os.environ.get(p.get("api_key_env", ""), "")
    if not key:
        raise LLMError(f"set {p.get('api_key_env')} (in your shell or in .env) to use provider '{p['name']}'")
    body = {
        "model": p["model"],
        "messages": [{"role": "system", "content": system}, {"role": "user", "content": user}],
        "max_tokens": p.get("max_tokens", 16000),
        **(p.get("extra_body") or {}),
    }
    if "temperature" in p:
        body["temperature"] = p["temperature"]
    req = urllib.request.Request(
        p["base_url"].rstrip("/") + "/chat/completions",
        data=json.dumps(body).encode(),
        headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json", "Accept": "application/json"},
    )
    delays = [10, 30, 90, 180]  # hosted free tiers return occasional 429/502s
    for attempt in range(len(delays) + 1):
        try:
            with urllib.request.urlopen(req, timeout=p.get("timeout", 900)) as resp:
                data = json.loads(resp.read())
            break
        except urllib.error.HTTPError as e:
            detail = e.read().decode(errors="replace")[:300]
            if e.code in (429, 500, 502, 503, 504) and attempt < len(delays):
                time.sleep(delays[attempt])
                continue
            if e.code in (401, 403):
                raise LLMError(f"{p['name']}: credentials rejected ({e.code}); check {p.get('api_key_env')}") from e
            raise LLMError(f"{p['name']}: HTTP {e.code}: {detail}") from e
        except (urllib.error.URLError, TimeoutError) as e:
            if attempt < len(delays):
                time.sleep(delays[attempt])
                continue
            raise LLMError(f"{p['name']}: could not connect ({e})") from e
    choice = (data.get("choices") or [{}])[0]
    if choice.get("finish_reason") == "length":
        raise LLMError(f"{p['name']} hit max_tokens before finishing; raise max_tokens in providers.yaml")
    text = (choice.get("message") or {}).get("content") or ""
    if not text.strip():
        raise LLMError(f"{p['name']} returned an empty answer")
    u = data.get("usage") or {}
    return text, {"model": data.get("model", p["model"]), "input": u.get("prompt_tokens"), "output": u.get("completion_tokens")}


# ── Mock (tests) ──────────────────────────────────────────────
def _mock(system: str, user: str) -> tuple[str, dict]:
    usage = {"model": "mock", "input": 0, "output": 0}
    if "TASK: REVIEW" in system:
        return json.dumps({"verdict": "pass", "summary": "mock review", "issues": []}), usage
    target = re.search(r"Concept ID: (\S+)", user).group(1)
    if "TASK: FIX" in user or "TASK: REPAIR" in user:
        pack = re.search(r"(?s)<pack>\n(.*?)</pack>", user).group(1)
    else:
        pack = re.search(r"(?s)<example_pack>\n(.*?)</example_pack>", system).group(1)
    source = re.search(r"(?m)^concept: (\S+)", pack).group(1)
    return pack.replace(source, target), usage
