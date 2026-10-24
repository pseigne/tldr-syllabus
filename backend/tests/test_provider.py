import json
import os
import unittest
from unittest.mock import MagicMock, patch

from ai import DEFAULT_MODEL, AnalysisError, SyllabusData, _apply_point_weights, chat

SYLLABUS = (
    "A syllabus for CS 1. Homework is due each Friday and counts for 40% of the grade. "
    "The midterm is in week 8 and counts for 25%. The final exam counts for 35%. "
    "Office hours are Tuesdays at 2pm in the department building. "
    "Late work loses 10% a day, and the lowest homework score is dropped."
)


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


class OpenAIClientTests(unittest.TestCase):
    def setUp(self):
        self.environment = patch.dict(os.environ, {"OPENAI_API_KEY": "test-only"})
        self.environment.start()
        self.addCleanup(self.environment.stop)
        os.environ.pop("OPENAI_MODEL", None)
        os.environ.pop("MODEL_TEMPERATURE", None)

    @patch("ai.extract_pages", return_value=(f"<<<PAGE 1>>>\n{SYLLABUS}", {1: SYLLABUS}))
    @patch("ai.OpenAI")
    def test_chat_preserves_openai_provider(self, openai_cls, _extract):
        openai_cls.return_value = _client()
        payload = json.loads(chat("syllabus.pdf"))
        self.assertEqual(payload["course_code"], "CS 1")
        kwargs = openai_cls.call_args.kwargs
        self.assertEqual(kwargs["api_key"], "test-only")
        self.assertNotIn("base_url", kwargs)
        self.assertEqual(kwargs["timeout"], 75.0)
        self.assertEqual(kwargs["max_retries"], 0)
        client = openai_cls.return_value
        self.assertEqual(client.chat.completions.create.call_args.kwargs["model"], DEFAULT_MODEL)
        parse_kwargs = client.beta.chat.completions.parse.call_args.kwargs
        self.assertEqual(parse_kwargs["model"], "gpt-4o-2024-08-06")
        self.assertEqual(parse_kwargs["temperature"], 0)
        self.assertIs(parse_kwargs["response_format"], SyllabusData)
        self.assertNotIn("temperature", client.chat.completions.create.call_args.kwargs)

    @patch("ai.extract_pages", return_value=(f"<<<PAGE 1>>>\n{SYLLABUS}", {1: SYLLABUS}))
    @patch("ai.OpenAI")
    def test_model_name_overrides_the_pin(self, openai_cls, _extract):
        openai_cls.return_value = _client()
        with patch.dict(os.environ, {"OPENAI_MODEL": "test-model"}):
            chat("syllabus.pdf")
        client = openai_cls.return_value
        self.assertEqual(client.beta.chat.completions.parse.call_args.kwargs["model"], "test-model")

    @patch("ai.extract_pages", return_value=(f"<<<PAGE 1>>>\n{SYLLABUS}", {1: SYLLABUS}))
    @patch("ai.OpenAI")
    def test_temperature_override(self, openai_cls, _extract):
        openai_cls.return_value = _client()
        with patch.dict(os.environ, {"MODEL_TEMPERATURE": "0.2"}):
            chat("syllabus.pdf")
        self.assertEqual(openai_cls.return_value.beta.chat.completions.parse.call_args.kwargs["temperature"], 0.2)

    def test_point_weights_count_one_level_on_an_exact_subitem_sum(self):
        data = {
            "grading_scheme": "cumulative_points",
            "grade_makeup": [
                {"assignment_category": "Participation", "total_points": 600},
                {"assignment_category": "Individual Projects", "total_points": 400},
                {"assignment_category": "Project 1", "total_points": 100},
                {"assignment_category": "Project 2", "total_points": 100},
                {"assignment_category": "Project 3", "total_points": 100},
                {"assignment_category": "Project 4", "total_points": 100},
            ],
        }
        out = _apply_point_weights(data)
        by_name = {item["assignment_category"]: item for item in out["grade_makeup"]}
        self.assertEqual(by_name["Participation"]["weight_percentage"], 60)
        self.assertEqual(by_name["Individual Projects"]["weight_percentage"], 40)
        for name in ("Project 1", "Project 2", "Project 3", "Project 4"):
            self.assertIsNone(by_name[name]["weight_percentage"])
            self.assertEqual(by_name[name]["total_points"], 100)
        counted = [item["weight_percentage"] for item in out["grade_makeup"] if item["weight_percentage"] is not None]
        self.assertEqual(sum(counted), 100)

        ranged = _apply_point_weights({
            "grading_scheme": "cumulative_points",
            "grade_makeup": [
                {"assignment_category": "Participation", "total_points": 600},
                {"assignment_category": "Individual Projects", "total_points": 400},
                {"assignment_category": "Project 1-4", "total_points": 400},
            ],
        })
        ranged_by_name = {item["assignment_category"]: item for item in ranged["grade_makeup"]}
        self.assertEqual(ranged_by_name["Participation"]["weight_percentage"], 60)
        self.assertIsNone(ranged_by_name["Project 1-4"]["weight_percentage"])

    def test_point_weights_keep_both_levels_unless_the_points_match(self):
        uneven = _apply_point_weights({
            "grading_scheme": "cumulative_points",
            "grade_makeup": [
                {"assignment_category": "Participation", "total_points": 600},
                {"assignment_category": "Individual Projects", "total_points": 400},
                {"assignment_category": "Project 1", "total_points": 100},
                {"assignment_category": "Project 2", "total_points": 50},
            ],
        })
        by_name = {item["assignment_category"]: item for item in uneven["grade_makeup"]}
        self.assertAlmostEqual(by_name["Participation"]["weight_percentage"], 600 / 1150 * 100)
        self.assertIsNotNone(by_name["Project 1"]["weight_percentage"])

        unrelated = _apply_point_weights({
            "grading_scheme": "cumulative_points",
            "grade_makeup": [
                {"assignment_category": "Final Project", "total_points": 100},
                {"assignment_category": "Project 1", "total_points": 100},
            ],
        })
        self.assertEqual(unrelated["grade_makeup"][0]["weight_percentage"], 50)
        self.assertEqual(unrelated["grade_makeup"][1]["weight_percentage"], 50)

    @patch("ai.OpenAI")
    def test_a_scan_with_no_text_stops_before_the_model(self, openai_cls):
        openai_cls.return_value = _client()
        markers = "\n\n".join(f"<<<PAGE {number}>>>\n \n" for number in range(1, 31))
        for md_text in ("", markers, "<<<PAGE 1>>>\nScanned by CamScanner\n<<<PAGE 2>>>\n"):
            with patch("ai.extract_pages", return_value=(md_text, {})):
                with self.assertRaises(AnalysisError) as raised:
                    chat("scan.pdf")
            self.assertEqual(raised.exception.code, "no_text")
            self.assertEqual(
                str(raised.exception),
                "This PDF has no selectable text. It looks like a scan. Export or print it to PDF from the original and try again.",
            )
        client = openai_cls.return_value
        client.chat.completions.create.assert_not_called()
        client.beta.chat.completions.parse.assert_not_called()

    def test_other_provider_key_does_not_enable_openai(self):
        with patch.dict(os.environ, {"MISTRAL_API_KEY": "test-only"}, clear=False):
            os.environ.pop("OPENAI_API_KEY", None)
            with self.assertRaises(KeyError):
                chat("syllabus.pdf")


if __name__ == "__main__":
    unittest.main()
