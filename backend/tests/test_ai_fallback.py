import json
import unittest
from unittest.mock import AsyncMock, MagicMock, patch

import httpx
from fastapi import HTTPException

from app.ai import gemini
from app.main import ai_generate, quality_check
from app.models import Post
from app.schemas import AIGenerateRequest, QualityAnalysisRequest


class GenerateContentTests(unittest.IsolatedAsyncioTestCase):
    async def test_no_configured_provider_returns_labeled_demo(self):
        with (
            patch.object(gemini.settings, "gemini_api_key", None),
            patch.object(gemini.settings, "groq_api_key", None),
        ):
            result = await gemini.generate_content("Write a caption")

        self.assertTrue(result.demo)
        self.assertEqual(result.provider, "demo")
        self.assertIn("Demo Mode", result.text)

    async def test_gemini_is_tried_before_groq(self):
        with (
            patch.object(gemini.settings, "gemini_api_key", "gemini-test"),
            patch.object(gemini.settings, "groq_api_key", "groq-test"),
            patch("app.ai.gemini._generate_gemini", new_callable=AsyncMock) as generate_gemini,
            patch("app.ai.gemini._generate_groq", new_callable=AsyncMock) as generate_groq,
        ):
            generate_gemini.return_value = "Gemini result"
            result = await gemini.generate_content("Write a caption")

        self.assertEqual(result.text, "Gemini result")
        self.assertEqual(result.provider, "gemini")
        self.assertFalse(result.fallback)
        generate_groq.assert_not_awaited()

    async def test_groq_is_used_when_gemini_fails(self):
        with (
            patch.object(gemini.settings, "gemini_api_key", "gemini-test"),
            patch.object(gemini.settings, "groq_api_key", "groq-test"),
            patch("app.ai.gemini._generate_gemini", new_callable=AsyncMock) as generate_gemini,
            patch("app.ai.gemini._generate_groq", new_callable=AsyncMock) as generate_groq,
        ):
            generate_gemini.side_effect = gemini.ProviderResponseError("Invalid response")
            generate_groq.return_value = "Groq fallback"
            result = await gemini.generate_content("Write a caption")

        self.assertEqual(result.text, "Groq fallback")
        self.assertEqual(result.provider, "groq")
        self.assertTrue(result.fallback)

    async def test_gemini_adapter_uses_server_side_key_and_configured_model(self):
        requests = []

        async def handler(request):
            requests.append(request)
            return httpx.Response(200, json={"candidates": [{"content": {"parts": [{"text": "Gemini text"}]}}]})

        with (
            patch.object(gemini.settings, "gemini_api_key", "gemini-test-key"),
            patch.object(gemini.settings, "gemini_model", "test-gemini-model"),
        ):
            async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
                result = await gemini._generate_gemini(client, "Write a caption")

        self.assertEqual(result, "Gemini text")
        self.assertEqual(requests[0].headers["x-goog-api-key"], "gemini-test-key")
        self.assertIn("/test-gemini-model:generateContent", str(requests[0].url))

    async def test_groq_adapter_uses_server_side_key_and_configured_model(self):
        requests = []

        async def handler(request):
            requests.append(request)
            return httpx.Response(200, json={"choices": [{"message": {"content": "Groq text"}}]})

        with (
            patch.object(gemini.settings, "groq_api_key", "groq-test-key"),
            patch.object(gemini.settings, "groq_model", "test-groq-model"),
        ):
            async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
                result = await gemini._generate_groq(client, "Write a caption")

        self.assertEqual(result, "Groq text")
        self.assertEqual(requests[0].headers["authorization"], "Bearer groq-test-key")
        self.assertEqual(json.loads(requests[0].content)["model"], "test-groq-model")

    async def test_all_provider_failures_are_reported_without_credentials(self):
        with (
            patch.object(gemini.settings, "gemini_api_key", "secret-gemini"),
            patch.object(gemini.settings, "groq_api_key", "secret-groq"),
            patch("app.ai.gemini._generate_gemini", new_callable=AsyncMock) as generate_gemini,
            patch("app.ai.gemini._generate_groq", new_callable=AsyncMock) as generate_groq,
        ):
            generate_gemini.side_effect = gemini.ProviderResponseError("Gemini failed")
            generate_groq.side_effect = gemini.ProviderResponseError("Groq failed")
            with self.assertRaises(gemini.ProviderUnavailable) as raised:
                await gemini.generate_content("Write a caption")

        self.assertIn("Gemini, Groq", str(raised.exception))
        self.assertNotIn("secret", str(raised.exception))

    async def test_ai_endpoint_returns_503_for_provider_failures(self):
        with patch("app.main.generate_content", new_callable=AsyncMock) as generate:
            generate.side_effect = gemini.ProviderUnavailable("Configured providers failed")
            with self.assertRaises(HTTPException) as raised:
                await ai_generate(AIGenerateRequest(), MagicMock(), MagicMock())

        self.assertEqual(raised.exception.status_code, 503)
        self.assertEqual(raised.exception.detail, "Configured providers failed")

    async def test_caption_endpoint_requests_one_new_option(self):
        db = MagicMock()
        with patch("app.main.generate_content", new_callable=AsyncMock) as generate:
            generate.return_value = gemini.GeneratedContent("A fresh caption", "gemini", False, False)
            await ai_generate(
                AIGenerateRequest(topic="Cafe opening", previous_options=["Previously suggested caption"]),
                db,
                MagicMock(),
            )

        prompt = generate.await_args.args[0]
        self.assertIn("exactly one caption", prompt)
        self.assertIn("Previously suggested caption", prompt)

    async def test_hashtag_endpoint_requests_hashtags_without_commentary(self):
        with patch("app.main.generate_content", new_callable=AsyncMock) as generate:
            generate.return_value = gemini.GeneratedContent("#coffee #localcafe", "gemini", False, False)
            await ai_generate(
                AIGenerateRequest(generation_type="hashtags", topic="Cafe opening"),
                MagicMock(),
                MagicMock(),
            )

        prompt = generate.await_args.args[0]
        self.assertIn("each starting with #", prompt)
        self.assertIn("Do not add commentary", prompt)

    async def test_quality_endpoint_uses_llm_fallback_and_returns_relevance_details(self):
        post = Post(id=17, account_id=3, caption="Hiring an AI/ML intern! Apply now. #AIJobs #Internship")
        db = MagicMock()
        db.query.return_value.join.return_value.filter.return_value.first.return_value = post
        response_text = (
            '{"caption_relevance": 72, "hashtag_relevance": 88, '
            '"caption_feedback": "The role is clear.", "hashtag_feedback": "Tags are relevant.", '
            '"missing_information": ["Stipend", "Internship duration"], '
            '"suggestions": ["Add the stipend and duration."], '
            '"suggested_caption": "Hiring an AI/ML intern for [duration] with a stipend of [amount]."}'
        )

        with patch("app.main.generate_content", new_callable=AsyncMock) as generate:
            generate.return_value = gemini.GeneratedContent(response_text, "groq", True, False)
            result = await quality_check(
                17,
                payload=QualityAnalysisRequest(post_context="A three-month paid AI/ML internship in Bangalore"),
                db=db,
                user=MagicMock(id=9),
            )

        prompt = generate.await_args.args[0]
        self.assertIn("AI/ML intern", prompt)
        self.assertIn("AIJobs", prompt)
        self.assertIn("three-month paid AI/ML internship in Bangalore", prompt)
        self.assertIn("stipend", prompt)
        self.assertIn("duration", prompt)
        self.assertEqual(result["score"], 80)
        self.assertEqual(result["provider"], "groq")
        self.assertTrue(result["fallback"])
        self.assertEqual(result["missing_information"], ["Stipend", "Internship duration"])
        db.commit.assert_called_once()

    async def test_quality_endpoint_rejects_malformed_llm_json(self):
        post = Post(id=17, account_id=3, caption="Hiring an AI/ML intern")
        db = MagicMock()
        db.query.return_value.join.return_value.filter.return_value.first.return_value = post

        with patch("app.main.generate_content", new_callable=AsyncMock) as generate:
            generate.return_value = gemini.GeneratedContent("not valid json", "gemini", False, False)
            with self.assertRaises(HTTPException) as raised:
                await quality_check(17, db=db, user=MagicMock(id=9))

        self.assertEqual(raised.exception.status_code, 502)
        db.commit.assert_not_called()


if __name__ == "__main__":
    unittest.main()
