"""Verify API credentials before starting Week 1."""
import os
import sys

from dotenv import load_dotenv

load_dotenv()

def main() -> None:
    key = os.environ.get("OPENAI_API_KEY")
    if not key:
        print("Set OPENAI_API_KEY in .env", file=sys.stderr)
        sys.exit(1)
    from openai import OpenAI

    client = OpenAI(
        api_key=key,
        base_url=os.environ.get("OPENAI_BASE_URL"),
    )
    model = os.environ.get("LLM_MODEL", "gpt-4o-mini")
    resp = client.chat.completions.create(
        model=model,
        max_tokens=16,
        temperature=0,
        messages=[{"role": "user", "content": 'Reply with exactly: ok'}],
    )
    text = (resp.choices[0].message.content or "").strip()
    usage = resp.usage
    print(f"model={model} reply={text!r}")
    if usage:
        print(f"tokens: in={usage.prompt_tokens} out={usage.completion_tokens}")
    if "ok" not in text.lower():
        print("Unexpected reply; check model and endpoint", file=sys.stderr)
        sys.exit(2)
    print("smoke test passed")


if __name__ == "__main__":
    main()