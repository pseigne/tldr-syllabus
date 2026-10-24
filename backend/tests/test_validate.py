import unittest

from validate import finalize, parse_month_day


class ParseMonthDayTests(unittest.TestCase):
    def test_weekday_prefix(self):
        self.assertEqual(parse_month_day("Sunday, September 6th", 2026), "2026-09-06")
        self.assertEqual(parse_month_day("Wed., September 6", 2026), "2026-09-06")

    def test_time_and_leading_words(self):
        cases = {
            "Sunday, September 6th @ 11:59pm": "2026-09-06",
            "September 6 at 11:59 PM": "2026-09-06",
            "Sept. 29, 11:59pm": "2026-09-29",
            "Due Sunday, Oct. 4": "2026-10-04",
            "November 24/26": "2026-11-24",
            "by November 24/26": "2026-11-24",
            "Due Sept. 29, 11:59pm": "2026-09-29",
        }
        for text, expected in cases.items():
            self.assertEqual(parse_month_day(text, 2026), expected, text)
            self.assertIsNone(parse_month_day(text, None), text)

    def test_ordinals(self):
        self.assertEqual(parse_month_day("March 1st", 2026), "2026-03-01")
        self.assertEqual(parse_month_day("April 2nd", 2026), "2026-04-02")
        self.assertEqual(parse_month_day("May 3rd", 2026), "2026-05-03")
        self.assertEqual(parse_month_day("June 6th", 2026), "2026-06-06")
        self.assertEqual(parse_month_day("December 17th", 2026), "2026-12-17")

    def test_abbreviated_months_with_and_without_periods(self):
        self.assertEqual(parse_month_day("Sept. 29", 2026), "2026-09-29")
        self.assertEqual(parse_month_day("Sept 29", 2026), "2026-09-29")
        self.assertEqual(parse_month_day("Sep 29", 2026), "2026-09-29")
        self.assertEqual(parse_month_day("Sep. 29", 2026), "2026-09-29")
        self.assertEqual(parse_month_day("Oct. 3", 2026), "2026-10-03")
        self.assertEqual(parse_month_day("Oct 3", 2026), "2026-10-03")
        self.assertIsNone(parse_month_day("Oct.", 2026))

    def test_numeric_dates(self):
        self.assertEqual(parse_month_day("9/29", 2026), "2026-09-29")
        self.assertEqual(parse_month_day("09/29", 2026), "2026-09-29")
        self.assertEqual(parse_month_day("9/29/2027", 2026), "2027-09-29")
        self.assertIsNone(parse_month_day("9/29/2024", 2026))

    def test_ranges_use_the_start(self):
        self.assertEqual(parse_month_day("Sept 29 \u2013 Oct 3", 2026), "2026-09-29")
        self.assertEqual(parse_month_day("Jan 26-Feb 1", 2026), "2026-01-26")
        self.assertEqual(parse_month_day("Sept. 29-Oct. 3", 2026), "2026-09-29")
        self.assertEqual(parse_month_day("9/29-10/3", 2026), "2026-09-29")

    def test_parenthetical_week_date(self):
        self.assertEqual(parse_month_day("Week 6 (Sept. 29)", 2026), "2026-09-29")
        self.assertEqual(parse_month_day("Week 6 (Sept. 29 \u2013 Oct. 3)", 2026), "2026-09-29")

    def test_plain_month_day_still_parses(self):
        self.assertEqual(parse_month_day("March 12", 2026), "2026-03-12")
        self.assertEqual(parse_month_day("March 12, 2026", 2026), "2026-03-12")

    def test_does_not_invent_a_year(self):
        for text in ("Sunday, September 6th", "Sept. 29", "9/29", "September 6, 2026", "9/29/2026"):
            self.assertIsNone(parse_month_day(text, None), text)
            self.assertIsNone(parse_month_day(text, ""), text)
        self.assertIsNone(parse_month_day("February 31st", 2026))
        self.assertIsNone(parse_month_day("February 29th", 2026))
        self.assertEqual(parse_month_day("February 29th", 2024), "2024-02-29")

    def test_finalize_fills_these_forms_from_the_term_year(self):
        forms = {
            "Sunday, September 6th": "2026-09-06",
            "December 17th": "2026-12-17",
            "Sept. 29": "2026-09-29",
            "Sep 29": "2026-09-29",
            "Oct. 3": "2026-10-03",
            "9/29": "2026-09-29",
            "Sept 29 \u2013 Oct 3": "2026-09-29",
            "Jan 26-Feb 1": "2026-01-26",
            "Week 6 (Sept. 29)": "2026-09-29",
        }
        for date_text, expected in forms.items():
            out = finalize({
                "course_code": "ACCT 5340",
                "term_label": "Fall 2026",
                "important_dates": [{
                    "event": "Due",
                    "date_iso": None,
                    "year_stated": False,
                    "date_text": date_text,
                }],
            })
            self.assertEqual(out["important_dates"][0]["date_iso"], expected, date_text)
            self.assertFalse(out["important_dates"][0]["year_stated"])

        unstated = finalize({
            "course_code": "ACCT 5340",
            "term_label": None,
            "semester_year": None,
            "important_dates": [{
                "event": "Due",
                "date_iso": None,
                "year_stated": False,
                "date_text": "Sunday, September 6th, 2026",
            }],
        })
        self.assertIsNone(unstated["important_dates"][0]["date_iso"])
        self.assertIsNone(unstated["semester_year"])

    def test_blank_structured_date_falls_back_when_year_is_marked_stated(self):
        dated = finalize({
            "course_code": "ACCT 5340",
            "term_label": "Fall 2026",
            "important_dates": [{
                "event": "Due",
                "date_iso": None,
                "year_stated": True,
                "date_text": "Sunday, September 6th @ 11:59pm",
            }],
        })
        self.assertEqual(dated["important_dates"][0]["date_iso"], "2026-09-06")
        self.assertFalse(dated["important_dates"][0]["year_stated"])

        empty_iso = finalize({
            "course_code": "ACCT 5340",
            "term_label": "Fall 2026",
            "important_dates": [{
                "event": "Due",
                "date_iso": "",
                "year_stated": True,
                "date_text": "November 24/26",
            }],
        })
        self.assertEqual(empty_iso["important_dates"][0]["date_iso"], "2026-11-24")
        self.assertFalse(empty_iso["important_dates"][0]["year_stated"])

        no_term = finalize({
            "course_code": "ACCT 5340",
            "term_label": None,
            "semester_year": None,
            "important_dates": [{
                "event": "Due",
                "date_iso": None,
                "year_stated": True,
                "date_text": "September 6 at 11:59 PM",
            }],
        })
        self.assertIsNone(no_term["important_dates"][0]["date_iso"])
        self.assertIsNone(no_term["semester_year"])

    def test_written_year_beats_the_term_year_inside_one_year(self):
        self.assertEqual(parse_month_day("January 12, 2027", 2026), "2027-01-12")
        self.assertEqual(parse_month_day("1/12/2027", 2026), "2027-01-12")
        self.assertEqual(parse_month_day("January 12", 2026), "2026-01-12")
        self.assertIsNone(parse_month_day("January 12, 2029", 2026))
        self.assertIsNone(parse_month_day("1/12/2024", 2026))
        self.assertIsNone(parse_month_day("January 12, 2027", None))

        structured = finalize({
            "course_code": "ACCT 5340",
            "term_label": "Fall 2026",
            "important_dates": [{
                "event": "Paper",
                "date_iso": "2026-01-12",
                "year_stated": False,
                "date_text": "January 12, 2027",
            }],
        })
        self.assertEqual(structured["important_dates"][0]["date_iso"], "2027-01-12")
        self.assertTrue(structured["important_dates"][0]["year_stated"])

        fallback = finalize({
            "course_code": "ACCT 5340",
            "term_label": "Fall 2026",
            "important_dates": [{
                "event": "Paper",
                "date_iso": None,
                "year_stated": False,
                "date_text": "1/12/2027",
            }],
        })
        self.assertEqual(fallback["important_dates"][0]["date_iso"], "2027-01-12")
        self.assertTrue(fallback["important_dates"][0]["year_stated"])

        unwritten = finalize({
            "course_code": "ACCT 5340",
            "term_label": "Fall 2026",
            "important_dates": [{
                "event": "Midterm",
                "date_iso": "2026-03-12",
                "year_stated": False,
                "date_text": "March 12",
            }],
        })
        self.assertEqual(unwritten["important_dates"][0]["date_iso"], "2026-03-12")
        self.assertFalse(unwritten["important_dates"][0]["year_stated"])

        rejected = finalize({
            "course_code": "ACCT 5340",
            "term_label": "Fall 2026",
            "important_dates": [{
                "event": "Paper",
                "date_iso": "2026-01-12",
                "year_stated": True,
                "date_text": "January 12, 2029",
            }],
        })
        self.assertIsNone(rejected["important_dates"][0]["date_iso"])
        self.assertFalse(rejected["important_dates"][0]["year_stated"])

        stated_far = finalize({
            "course_code": "ACCT 5340",
            "term_label": "Fall 2026",
            "important_dates": [{
                "event": "Paper",
                "date_iso": "2029-01-12",
                "year_stated": True,
                "date_text": "January 12",
            }],
        })
        self.assertIsNone(stated_far["important_dates"][0]["date_iso"])


def _cutoff(letter, minimum, quote, page=1):
    return {
        "letter_grade": letter,
        "min_percent": minimum,
        "max_percent": None,
        "source": {"page": page, "source_quote": quote, "confidence": "stated"},
    }


class InventedGradingTests(unittest.TestCase):
    def test_drops_grade_scale_when_the_quote_does_not_support_it(self):
        page = "The course is curved to a 3.5 GPA."
        data = {
            "course_code": "LPPP 6350",
            "grade_makeup": [
                {"assignment_category": "Memos", "weight_percentage": 40, "weight_stated": True},
                {"assignment_category": "Final", "weight_percentage": 60, "weight_stated": True},
            ],
            "grade_cutoffs": [
                _cutoff("A", 93, page),
                _cutoff("B", 83, page),
                _cutoff("C", 73, page),
            ],
        }
        out = finalize(data, {1: page})
        self.assertEqual(out["grade_cutoffs"], [])
        self.assertEqual(len(out["grade_makeup"]), 2)

        absent = finalize({
            "course_code": "LPPP 6350",
            "grade_cutoffs": [_cutoff("A", 93, "A 93-100"), _cutoff("B", 83, "B 83-92")],
        }, {1: "No grade numbers appear on this page."})
        self.assertEqual(absent["grade_cutoffs"], [])

    def test_keeps_grade_scale_when_a_quote_contains_a_cutoff_number(self):
        page = "Letter grades: A 93-100, AB 88-92, B 83-87."
        quote = "A 93-100, AB 88-92"
        data = {
            "course_code": "ACCT 5340",
            "grade_cutoffs": [
                _cutoff("A", 93, quote),
                _cutoff("AB", 88, "curved to a 3.5 GPA"),
                _cutoff("B", 83, quote),
            ],
        }
        out = finalize(data, {1: page + " The course is curved to a 3.5 GPA."})
        self.assertEqual([row["letter_grade"] for row in out["grade_cutoffs"]], ["A", "AB", "B"])
        self.assertEqual(out["grade_cutoffs"][0]["min_percent"], 93)
        self.assertEqual(out["grade_cutoffs"][0]["source"]["confidence"], "stated")
        again = finalize(out)
        self.assertEqual([row["letter_grade"] for row in again["grade_cutoffs"]], ["A", "AB", "B"])

    def test_blanks_lone_full_weight_without_support(self):
        page = "The final paper is the main assignment for the course."
        data = {
            "course_code": "HIST 600",
            "grade_makeup": [{
                "assignment_category": "Paper",
                "weight_percentage": 100,
                "weight_stated": True,
                "total_points": None,
                "source": {"page": 1, "source_quote": page, "confidence": "stated"},
            }],
        }
        out = finalize(data, {1: page})
        row = out["grade_makeup"][0]
        self.assertEqual(row["assignment_category"], "Paper")
        self.assertIsNone(row["weight_percentage"])
        self.assertFalse(row["weight_stated"])
        self.assertIsNone(out["weights_total"])
        self.assertFalse(out["weights_ok"])
        again = finalize(out)["grade_makeup"][0]
        self.assertEqual(again["assignment_category"], "Paper")
        self.assertIsNone(again["weight_percentage"])

        points = finalize({
            "course_code": "HIST 600",
            "grade_makeup": [{
                "assignment_category": "Paper",
                "weight_percentage": 100,
                "weight_stated": True,
                "source": {"page": 1, "source_quote": "The paper is worth 100 points.", "confidence": "stated"},
            }],
        }, {1: "The paper is worth 100 points."})
        self.assertEqual(points["grade_makeup"][0]["assignment_category"], "Paper")
        self.assertIsNone(points["grade_makeup"][0]["weight_percentage"])
        self.assertFalse(points["grade_makeup"][0]["weight_stated"])

    def test_keeps_lone_full_weight_category_when_the_quote_supports_it(self):
        page = "The paper is worth 100% of the final grade."
        data = {
            "course_code": "HIST 600",
            "grade_makeup": [{
                "assignment_category": "Paper",
                "weight_percentage": 100,
                "weight_stated": True,
                "total_points": None,
                "source": {"page": 1, "source_quote": page, "confidence": "stated"},
            }],
        }
        out = finalize(data, {1: page})
        self.assertEqual(out["grade_makeup"][0]["assignment_category"], "Paper")
        self.assertEqual(out["grade_makeup"][0]["weight_percentage"], 100)
        self.assertEqual(out["grade_makeup"][0]["source"]["confidence"], "stated")
        self.assertEqual(out["weights_total"], 100)
        self.assertTrue(out["weights_ok"])
        again = finalize(out)
        self.assertEqual(again["grade_makeup"][0]["weight_percentage"], 100)
        self.assertTrue(again["weights_ok"])

        worded = finalize({
            "course_code": "HIST 600",
            "grade_makeup": [{
                "assignment_category": "Paper",
                "weight_percentage": 100,
                "weight_stated": True,
                "source": {
                    "page": 1,
                    "source_quote": "The paper counts for 100 percent of the grade.",
                    "confidence": "stated",
                },
            }],
        }, {1: "The paper counts for 100 percent of the grade."})
        self.assertEqual(worded["grade_makeup"][0]["weight_percentage"], 100)

    def test_other_categories_stay_without_a_percent_quote(self):
        out = finalize({
            "course_code": "ECON 7710",
            "grade_makeup": [
                {"assignment_category": "Homework", "weight_percentage": 40, "weight_stated": True},
                {"assignment_category": "Exam", "weight_percentage": 60, "weight_stated": True},
            ],
        }, {1: "Homework and an exam."})
        self.assertEqual([item["assignment_category"] for item in out["grade_makeup"]], ["Homework", "Exam"])
        self.assertEqual(out["weights_total"], 100)
        self.assertTrue(out["weights_ok"])


if __name__ == "__main__":
    unittest.main()
