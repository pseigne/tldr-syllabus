import io
import os
import unittest
from unittest.mock import patch
import pymupdf
import app as service
from quotas import QuotaUnavailable
from validate import finalize


class UploadTests(unittest.TestCase):
    def setUp(self):
        self.environment = patch.dict(os.environ, {
            'OPENAI_API_KEY': 'test-only', 'UPSTASH_REDIS_REST_URL': 'https://example.invalid',
            'UPSTASH_REDIS_REST_TOKEN': 'test-only', 'RATE_LIMIT_SALT': 'test-salt',
        })
        self.environment.start()
        self.addCleanup(self.environment.stop)
        self.client = service.app.test_client()

    def pdf(self, pages=1):
        document = pymupdf.open()
        for _ in range(pages):
            document.new_page().insert_text((50, 50), 'Example syllabus')
        data = document.tobytes()
        document.close()
        return io.BytesIO(data)

    def upload(self, data=None):
        return self.client.post('/upload', data={'file': (data or self.pdf(), 'syllabus.pdf')})

    @patch('app.chat', return_value='{"course":{"title":"Example"}}')
    @patch('app.reserve', return_value=True)
    def test_success_cleans_up_file_and_hashes_ip(self, reserve, chat):
        response = self.upload()
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json['course']['title'], 'Example')
        self.assertFalse(os.path.exists(chat.call_args.args[0]))
        self.assertEqual(len(reserve.call_args.args[1]), 64)
        self.assertNotIn('127.0.0.1', reserve.call_args.args[1])

    @patch('app.chat')
    @patch('app.reserve')
    def test_invalid_documents_do_not_consume_quota(self, reserve, chat):
        for data in (io.BytesIO(b'not a PDF'), self.pdf(31)):
            self.assertEqual(self.upload(data).status_code, 400)
        reserve.assert_not_called()
        chat.assert_not_called()

    @patch('app.chat')
    @patch('app.reserve', return_value=False)
    def test_daily_limit_blocks_ai(self, reserve, chat):
        self.assertEqual(self.upload().status_code, 429)
        chat.assert_not_called()

    @patch('app.chat')
    @patch('app.reserve', side_effect=QuotaUnavailable())
    def test_quota_outage_fails_closed(self, reserve, chat):
        self.assertEqual(self.upload().status_code, 503)
        chat.assert_not_called()

    @patch('ai.OpenAI')
    @patch('app.reserve', return_value=True)
    def test_scanned_pdf_is_a_no_text_error(self, reserve, openai_cls):
        document = pymupdf.open()
        for _ in range(2):
            page = document.new_page()
            page.draw_rect(pymupdf.Rect(40, 40, 400, 600), color=(0, 0, 0), fill=(0.9, 0.9, 0.9))
        data = io.BytesIO(document.tobytes())
        document.close()
        response = self.upload(data)
        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.json['code'], 'no_text')
        self.assertIn('no selectable text', response.json['message'])
        openai_cls.return_value.chat.completions.create.assert_not_called()

    def test_missing_configuration_keeps_examples_only(self):
        with patch.dict(os.environ, {'OPENAI_API_KEY': ''}):
            self.assertFalse(self.client.get('/health').json['uploads_enabled'])
            self.assertEqual(self.upload().status_code, 503)

    def test_other_provider_key_does_not_enable_uploads(self):
        with patch.dict(os.environ, {'OPENAI_API_KEY': '', 'MISTRAL_API_KEY': 'test-only'}):
            self.assertFalse(self.client.get('/health').json['uploads_enabled'])

    def test_oversized_file(self):
        self.assertEqual(self.upload(io.BytesIO(b'x' * (10 * 1024 * 1024 + 1))).status_code, 413)

    def test_local_debug_endpoints_removed(self):
        self.assertEqual(self.client.get('/analyze-local?file=test.pdf').status_code, 404)
        self.assertEqual(self.client.get('/test-files').status_code, 404)

    def test_error_codes(self):
        paused = self.client.get('/health')
        self.assertEqual(paused.json['max_mb'], 10)
        self.assertEqual(paused.json['max_pages'], 30)
        self.assertEqual(paused.json['daily_limit'], 3)
        not_pdf = self.upload(io.BytesIO(b'not a PDF'))
        too_long = self.upload(self.pdf(31))
        self.assertEqual(not_pdf.json['code'], 'not_pdf')
        self.assertEqual(too_long.json['code'], 'too_long')
        self.assertEqual(self.upload(io.BytesIO(b'x' * (10 * 1024 * 1024 + 1))).json['code'], 'too_large')
        with patch.dict(os.environ, {'OPENAI_API_KEY': ''}):
            self.assertEqual(self.upload().json['code'], 'uploads_paused')

    @patch('app.chat')
    @patch('app.reserve', return_value=False)
    def test_quota_code_includes_reset(self, reserve, chat):
        response = self.upload()
        self.assertEqual(response.json['code'], 'quota')
        self.assertIn('reset_at', response.json)
        chat.assert_not_called()

    @patch('app.reserve', return_value=True)
    @patch('app.chat', side_effect=service.APITimeoutError('timed out'))
    def test_timeout_code(self, chat, reserve):
        response = self.upload()
        self.assertEqual(response.status_code, 504)
        self.assertEqual(response.json['code'], 'timeout')

    def test_quote_must_be_substring_of_its_page(self):
        pages = {2: "The midterm is on March 12 in Week 8."}
        data = {
            "course_code": "CS 1",
            "term_label": "Spring 2026",
            "important_dates": [{
                "event": "Midterm",
                "date_iso": "2026-03-12",
                "year_stated": True,
                "date_text": "March 12",
                "source": {"page": 2, "source_quote": "midterm is on March 12", "confidence": "stated"},
            }],
            "grade_makeup": [{
                "assignment_category": "Homework",
                "weight_percentage": 34,
                "weight_stated": True,
                "total_points": None,
                "source": {"page": 3, "source_quote": "homework is worth 34%", "confidence": "stated"},
            }],
            "schedule_of_topics": [{"week_or_date": "Week 8", "topic_name": "Midterm", "week_number": 8}],
        }
        out = finalize(data, pages)
        kept = out["important_dates"][0]["source"]
        dropped = out["grade_makeup"][0]["source"]
        self.assertEqual(kept["confidence"], "stated")
        self.assertEqual(kept["source_quote"], "midterm is on March 12")
        self.assertEqual(dropped["confidence"], "inferred")
        self.assertIsNone(dropped["source_quote"])
        self.assertEqual(out["week_anchor"]["week"], 8)
        self.assertEqual(out["week_anchor"]["date"], "2026-03-12")
        self.assertEqual(out["schema_version"], 2)

    def test_null_weights_stay_null_and_scheme_is_not_invented_as_points(self):
        data = {
            "course_code": "ECON 695",
            "grading_scheme": "cumulative_points",
            "grade_makeup": [
                {"assignment_category": "Homework", "weight_percentage": 40, "weight_stated": True, "total_points": None},
                {"assignment_category": "Exam", "weight_percentage": None, "weight_stated": False, "total_points": None},
                {"assignment_category": "Padding", "weight_percentage": 0, "weight_stated": False, "total_points": None},
            ],
        }
        out = finalize(data)
        self.assertEqual(out["grading_scheme"], "weighted")
        self.assertIn("scheme_inferred", out["warnings"])
        self.assertIsNone(out["grade_makeup"][1]["weight_percentage"])
        self.assertFalse(out["grade_makeup"][1]["weight_stated"])
        self.assertIsNone(out["grade_makeup"][2]["weight_percentage"])
        self.assertEqual(out["weights_total"], 40)
        self.assertFalse(out["weights_ok"])

    def test_year_is_not_invented_without_a_term_year(self):
        invented = finalize({
            "course_code": "CS 1",
            "semester_year": None,
            "term_label": None,
            "important_dates": [{
                "event": "Midterm",
                "date_iso": "2026-03-12",
                "year_stated": False,
                "date_text": "March 12",
            }],
        })
        self.assertIsNone(invented["important_dates"][0]["date_iso"])
        self.assertFalse(invented["important_dates"][0]["year_stated"])
        self.assertIsNone(invented["semester_year"])

        filled = finalize({
            "course_code": "CS 1",
            "term_label": "Spring 2026",
            "important_dates": [{
                "event": "Midterm",
                "date_iso": "not-a-date",
                "year_stated": False,
                "date_text": "March 12",
            }],
        })
        self.assertEqual(filled["important_dates"][0]["date_iso"], "2026-03-12")
        self.assertFalse(filled["important_dates"][0]["year_stated"])

    def test_passthrough_keeps_unrelated_payloads(self):
        out = finalize({"course": {"title": "Example"}})
        self.assertEqual(out["course"]["title"], "Example")
        self.assertEqual(out["schema_version"], 2)

    def test_cors_only_allows_portfolio(self):
        allowed = self.client.get('/health', headers={'Origin': 'https://pierceseigne.com'})
        denied = self.client.get('/health', headers={'Origin': 'https://example.invalid'})
        self.assertEqual(allowed.headers.get('Access-Control-Allow-Origin'), 'https://pierceseigne.com')
        self.assertIsNone(denied.headers.get('Access-Control-Allow-Origin'))


if __name__ == '__main__':
    unittest.main()
