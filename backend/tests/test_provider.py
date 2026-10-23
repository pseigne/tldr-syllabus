import json
import os
import unittest
from unittest.mock import MagicMock, patch

from ai import DEFAULT_MODEL, MISTRAL_BASE_URL, SyllabusData, chat


class _Parsed:
    def model_dump(self):
        return {
            "course_code": "CS 1",
            "grading_scheme": "weighted_percentages",
            "grade_makeup": [],
            "important_dates": [],
        }


def _client():
    check = MagicMock()
    check.choices[0].message.content = "yes"
    completion = MagicMock()
    completion.choices[0].message.parsed = _Parsed()
    client = MagicMock()
    client.chat.completions.create.return_value = check
    client.beta.chat.completions.parse.return_value = completion
    return client


class MistralClientTests(unittest.TestCase):
    def setUp(self):
        self.environment = patch.dict(os.environ, {"MISTRAL_API_KEY": "test-only"})
        self.environment.start()
        self.addCleanup(self.environment.stop)
        os.environ.pop("MODEL_NAME", None)

    @patch("ai.extract_pages", return_value=("A syllabus for CS 1.", {1: "A syllabus for CS 1."}))
    @patch("ai.OpenAI")
    def test_chat_uses_mistral_small(self, openai_cls, _extract):
        openai_cls.return_value = _client()
        payload = json.loads(chat("syllabus.pdf"))
        self.assertEqual(payload["course_code"], "CS 1")
        kwargs = openai_cls.call_args.kwargs
        self.assertEqual(kwargs["api_key"], "test-only")
        self.assertEqual(kwargs["base_url"], MISTRAL_BASE_URL)
        self.assertEqual(kwargs["base_url"], "https://api.mistral.ai/v1")
        self.assertEqual(kwargs["timeout"], 120.0)
        self.assertEqual(kwargs["max_retries"], 0)
        client = openai_cls.return_value
        self.assertEqual(client.chat.completions.create.call_args.kwargs["model"], DEFAULT_MODEL)
        parse_kwargs = client.beta.chat.completions.parse.call_args.kwargs
        self.assertEqual(parse_kwargs["model"], "mistral-small-2603")
        self.assertIs(parse_kwargs["response_format"], SyllabusData)

    @patch("ai.extract_pages", return_value=("A syllabus for CS 1.", {1: "A syllabus for CS 1."}))
    @patch("ai.OpenAI")
    def test_model_name_overrides_the_pin(self, openai_cls, _extract):
        openai_cls.return_value = _client()
        with patch.dict(os.environ, {"MODEL_NAME": "mistral-small-latest"}):
            chat("syllabus.pdf")
        client = openai_cls.return_value
        self.assertEqual(client.beta.chat.completions.parse.call_args.kwargs["model"], "mistral-small-latest")

    def test_openai_key_is_not_read(self):
        with patch.dict(os.environ, {"OPENAI_API_KEY": "test-only"}, clear=False):
            os.environ.pop("MISTRAL_API_KEY", None)
            with self.assertRaises(KeyError):
                chat("syllabus.pdf")


if __name__ == "__main__":
    unittest.main()
