"""Automated unit & route tests for Caption Craft API (api/index.py)."""

from __future__ import annotations

import os
import unittest
from types import SimpleNamespace
from unittest.mock import MagicMock, patch

from fastapi.testclient import TestClient

from api.index import (
    _rate_buckets,
    app,
    clean_llm_text,
    normalize_analysis,
    retrieve_top_chunks,
    split_transcript_chunks,
)


class CaptionCraftApiTests(unittest.TestCase):
    def setUp(self) -> None:
        _rate_buckets.clear()
        self.client = TestClient(app)

    def test_health_endpoint(self) -> None:
        resp = self.client.get("/api/health")
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertEqual(data["status"], "ok")
        self.assertEqual(data["max_client_file_bytes"], 50 * 1024 * 1024)
        self.assertIn("openai/gpt-oss-120b", data["available_llm_models"])
        self.assertIn("whisper-large-v3-turbo", data["available_whisper_models"])

    def test_bm25_chunking_and_retrieval(self) -> None:
        text = (
            " ".join(["Alpha team discussed Q1 roadmap and launch metrics."] * 20)
            + " Rahul agreed to ship the pricing API by Friday for 25000 dollars."
        )
        chunks = split_transcript_chunks(text, chunk_size=700, chunk_overlap=100)
        self.assertGreaterEqual(len(chunks), 2)
        top = retrieve_top_chunks("What did Rahul agree to ship?", chunks, k=2)
        self.assertIn("Rahul", top[0]["text"])
        self.assertGreater(top[0]["score"], 0)

    def test_normalize_analysis_and_clean_text(self) -> None:
        normalized = normalize_analysis(
            {
                "summary": "  Summary text  ",
                "quality": {"score": 140, "explanation": "Clear"},
                "action_items": [{"task": "Deploy", "owner": "Rahul"}],
                "key_points": "Single point",
            }
        )
        self.assertEqual(normalized["quality"]["score"], 100)
        self.assertEqual(normalized["key_points"], ["Single point"])
        self.assertEqual(
            normalized["action_items"],
            [{"task": "Deploy", "owner": "Rahul", "deadline": ""}],
        )
        self.assertEqual(
            clean_llm_text("**Friday** 【Chunk 1】"),
            "Friday [Chunk 1]",
        )

    def test_model_allowlist_rejection(self) -> None:
        with patch.dict(os.environ, {"GROQ_API_KEY": "fake-key"}):
            resp = self.client.post(
                "/api/analyze",
                json={"transcript": "Hello", "llm_model": "disallowed-model"},
            )
            self.assertEqual(resp.status_code, 400)

    def test_ask_multiturn_mocked(self) -> None:
        mock_client = MagicMock()
        mock_client.chat.completions.create.return_value = SimpleNamespace(
            choices=[
                SimpleNamespace(
                    message=SimpleNamespace(
                        content="**Friday** 【Chunk 1】"
                    )
                )
            ]
        )
        with patch("api.index.get_groq_client", return_value=mock_client):
            resp = self.client.post(
                "/api/ask",
                json={
                    "transcript": "Rahul will deploy by Friday.",
                    "question": "When is the deadline?",
                    "history": [
                        {"role": "user", "content": "Who is deploying?"},
                        {"role": "assistant", "content": "Rahul [Chunk 1]"},
                    ],
                },
            )
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertEqual(data["answer"], "Friday [Chunk 1]")
        self.assertGreaterEqual(len(data["sources"]), 1)

    def test_rate_limit_enforced(self) -> None:
        with patch("api.index.RATE_LIMIT_PER_MINUTE", 2), patch.dict(
            os.environ, {"GROQ_API_KEY": ""}
        ):
            r1 = self.client.post("/api/analyze", json={"transcript": "a"})
            r2 = self.client.post("/api/analyze", json={"transcript": "a"})
            r3 = self.client.post("/api/analyze", json={"transcript": "a"})
            self.assertEqual(r1.status_code, 503)
            self.assertEqual(r2.status_code, 503)
            self.assertEqual(r3.status_code, 429)


if __name__ == "__main__":
    unittest.main()
