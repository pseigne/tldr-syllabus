"""Schema v2 checks that do not call the model.

Quote verification, optional weights, and year handling live here so tests
can run them without an API key.
"""

import re
from datetime import datetime

_MONTH_NUMBERS = {
    "january": 1, "jan": 1,
    "february": 2, "feb": 2,
    "march": 3, "mar": 3,
    "april": 4, "apr": 4,
    "may": 5,
    "june": 6, "jun": 6,
    "july": 7, "jul": 7,
    "august": 8, "aug": 8,
    "september": 9, "sept": 9, "sep": 9,
    "october": 10, "oct": 10,
    "november": 11, "nov": 11,
    "december": 12, "dec": 12,
}
_MONTH_TOKEN = (
    r"january|february|march|april|june|july|august|september|october|november|december|"
    r"sept|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec"
)
_YEAR = r"((?:19|20)\d{2})"
_MONTH_DATE = re.compile(
    rf"({_MONTH_TOKEN})\.?\s+(\d{{1,2}})(?:st|nd|rd|th)?"
    rf"(?:\s*/\s*\d{{1,2}}(?:st|nd|rd|th)?)?(?:\s*,?\s*{_YEAR}\b)?",
    re.I,
)
_NUMERIC_DATE = re.compile(rf"(\d{{1,2}})/(\d{{1,2}})(?:/{_YEAR})?", re.I)
_WEEKDAY_PREFIX = re.compile(
    r"^(?:sunday|monday|tuesday|wednesday|thursday|friday|saturday|"
    r"mon|tues|tue|wed|thurs|thur|thu|fri|sat|sun)\b\.?[\s,]*",
    re.I,
)
_LEADING_LABEL = re.compile(r"^(?:due|by)\b[\s,:.-]*", re.I)
_RANGE_SPLIT = re.compile(
    r"\s*(?:\u2013|\u2014|\u2212)\s*|\s+-\s+|-(?=[A-Za-z])|(?<=\d)-(?=\d)"
)
_WRAPPED_DATE = re.compile(r"^(?:week\s+\d+\s*)?\((.+)\)\s*$", re.I)
_PERCENT_WORD = re.compile(r"%|percent", re.I)


def normalize_ws(text):
    return re.sub(r"\s+", " ", text or "").strip()


def parse_iso(value):
    if not isinstance(value, str) or not re.fullmatch(r"\d{4}-\d{2}-\d{2}", value):
        return None
    try:
        datetime.strptime(value, "%Y-%m-%d")
    except ValueError:
        return None
    return value


def year_from_label(label):
    match = re.search(r"(20\d{2})", str(label or ""))
    return int(match.group(1)) if match else None


def _date_from_parts(year, month, day):
    try:
        return datetime(int(year), int(month), int(day)).strftime("%Y-%m-%d")
    except (TypeError, ValueError, OverflowError):
        return None


def _strip_date_preface(raw):
    previous = None
    while raw and raw != previous:
        previous = raw
        raw = _LEADING_LABEL.sub("", raw, count=1).strip()
        raw = _WEEKDAY_PREFIX.sub("", raw, count=1).strip()
    return raw


def _prepare_date_text(text):
    raw = normalize_ws(text)
    if not raw:
        return ""
    raw = _strip_date_preface(raw)
    wrapped = _WRAPPED_DATE.fullmatch(raw)
    if wrapped:
        raw = _strip_date_preface(wrapped.group(1).strip())
    return _RANGE_SPLIT.split(raw, maxsplit=1)[0].strip()


def _date_parts(text):
    """Month, day, and a 4-digit year when one is written on the date."""
    raw = _prepare_date_text(text).strip(" ,;.")
    if not raw:
        return None
    match = _MONTH_DATE.match(raw)
    if match:
        month = _MONTH_NUMBERS.get(match.group(1).lower())
        if month is None:
            return None
        explicit = int(match.group(3)) if match.group(3) else None
        return month, int(match.group(2)), explicit
    match = _NUMERIC_DATE.match(raw)
    if match:
        explicit = int(match.group(3)) if match.group(3) else None
        return int(match.group(1)), int(match.group(2)), explicit
    return None


def _choose_year(explicit, term_year):
    """Use a written year inside term year ± 1. With no written year, use the term year."""
    try:
        term = int(term_year)
    except (TypeError, ValueError):
        return None
    if explicit is None:
        return term
    written = int(explicit)
    if abs(written - term) > 1:
        return None
    return written


def parse_month_day(text, year):
    """Parse a month and day. A written year wins; otherwise use the term year."""
    if not year:
        return None
    parts = _date_parts(text)
    if not parts:
        return None
    month, day, explicit = parts
    chosen = _choose_year(explicit, year)
    if chosen is None:
        return None
    return _date_from_parts(chosen, month, day)


def verify_quote(source, page_texts):
    """Keep a quote only when it is a whitespace-normalized substring of page n."""
    if not isinstance(source, dict):
        return {"page": None, "source_quote": None, "confidence": "inferred"}
    page = source.get("page")
    try:
        page_no = int(page) if page is not None else None
    except (TypeError, ValueError):
        page_no = None
    quote = source.get("source_quote")
    confidence = source.get("confidence") or "inferred"
    if quote and page_no and page_texts:
        page_text = page_texts.get(page_no, "")
        if normalize_ws(quote) and normalize_ws(quote) in normalize_ws(page_text):
            return {
                **source,
                "page": page_no,
                "source_quote": str(quote).strip()[:200],
                "confidence": "stated",
            }
        return {**source, "page": page_no, "source_quote": None, "confidence": "inferred"}
    if confidence == "stated":
        confidence = "inferred"
    return {**source, "page": page_no, "source_quote": None, "confidence": confidence}


def _topic_week(topic):
    if not isinstance(topic, dict):
        return None
    number = topic.get("week_number")
    if isinstance(number, int) and number > 0:
        return number
    match = re.search(r"week\s*(\d+)", str(topic.get("week_or_date") or ""), re.I)
    return int(match.group(1)) if match else None


def _with_year(iso, year):
    try:
        return datetime.strptime(iso, "%Y-%m-%d").replace(year=int(year)).strftime("%Y-%m-%d")
    except (TypeError, ValueError, OverflowError):
        return None


def _clean_date(item, term_year):
    stated = bool(item.get("year_stated"))
    parsed = parse_iso(item.get("date_iso"))
    parts = _date_parts(item.get("date_text"))
    explicit = parts[2] if parts else None
    if explicit is not None:
        chosen = _choose_year(explicit, term_year)
        if chosen is None:
            item["date_iso"] = None
            item["year_stated"] = False
            return
        filled = _with_year(parsed, chosen) if parsed else None
        if not filled:
            filled = _date_from_parts(chosen, parts[0], parts[1])
        item["date_iso"] = filled
        item["year_stated"] = bool(filled)
        return
    if parsed and stated:
        if term_year and abs(int(parsed[:4]) - int(term_year)) > 1:
            item["date_iso"] = None
            item["year_stated"] = False
            return
        item["date_iso"] = parsed
        item["year_stated"] = True
        return
    if parsed and not stated:
        if term_year:
            item["date_iso"] = _with_year(parsed, term_year)
        else:
            item["date_iso"] = None
        item["year_stated"] = False
        return
    item["date_iso"] = None
    if term_year:
        filled = parse_month_day(item.get("date_text"), term_year)
        if filled:
            item["date_iso"] = filled
            item["year_stated"] = False


def _week_anchor(data):
    topics = [topic for topic in (data.get("schedule_of_topics") or []) if isinstance(topic, dict)]
    dates = [item for item in (data.get("important_dates") or []) if isinstance(item, dict)]
    dates.sort(key=lambda item: 0 if "midterm" in str(item.get("event") or "").lower() else 1)
    for item in dates:
        iso = item.get("date_iso")
        if not iso:
            continue
        event = str(item.get("event") or "").lower()
        tokens = [token for token in re.split(r"[^a-z0-9]+", event) if len(token) > 3]
        for topic in topics:
            week = _topic_week(topic)
            if not week:
                continue
            blob = f"{topic.get('topic_name') or ''} {' '.join(topic.get('readings_or_tasks') or [])}".lower()
            matched = tokens and all(token in blob for token in tokens)
            if not matched and "midterm" in event and "midterm" in blob:
                matched = True
            if matched:
                return {"week": week, "date": iso, "event": item.get("event") or ""}
    for topic in topics:
        week = _topic_week(topic)
        iso = parse_iso(topic.get("date_iso"))
        if week and iso:
            return {"week": week, "date": iso, "event": topic.get("topic_name") or ""}
    return None


def _number_in_text(text, number):
    try:
        value = float(number)
    except (TypeError, ValueError):
        return False
    if value != value or abs(value) == float("inf"):
        return False
    if abs(value - round(value)) < 1e-9:
        body = str(int(round(value)))
    else:
        body = format(value, "f").rstrip("0").rstrip(".")
    return re.search(rf"(?<![\d.]){re.escape(body)}(?:\.0+)?%?(?![\d.])", normalize_ws(str(text))) is not None


def _verified_quote(source):
    if not isinstance(source, dict) or source.get("confidence") != "stated":
        return ""
    quote = source.get("source_quote")
    return quote if isinstance(quote, str) else ""


def _grade_scale_supported(cutoffs):
    """Keep a scale only when a verified quote contains one of its numbers."""
    numbers = []
    for row in cutoffs:
        if not isinstance(row, dict):
            continue
        for key in ("min_percent", "max_percent"):
            value = row.get(key)
            if isinstance(value, (int, float)) and not isinstance(value, bool):
                numbers.append(value)
    if not numbers:
        return False
    for row in cutoffs:
        if not isinstance(row, dict):
            continue
        quote = _verified_quote(row.get("source"))
        if quote and any(_number_in_text(quote, number) for number in numbers):
            return True
    return False


def _blank_unsupported_lone_full_weight(items):
    """Clear a lone 100% weight unless a verified quote states that percent."""
    if len(items) != 1 or not isinstance(items[0], dict):
        return items
    item = items[0]
    weight = item.get("weight_percentage")
    if not isinstance(weight, (int, float)) or isinstance(weight, bool):
        return items
    if abs(float(weight) - 100) > 0.01:
        return items
    quote = _verified_quote(item.get("source"))
    if quote and _number_in_text(quote, 100) and _PERCENT_WORD.search(quote):
        return items
    item["weight_percentage"] = None
    item["weight_stated"] = False
    return items


def _weight_summary(items):
    stated = []
    for item in items:
        if isinstance(item, dict) and item.get("weight_percentage") is not None:
            stated.append(float(item["weight_percentage"]))
    total = round(sum(stated), 2) if stated else None
    ok = total is not None and abs(total - 100) <= 0.5
    return total, ok


def _looks_like_syllabus(data):
    return any(key in data for key in (
        "grade_makeup",
        "important_dates",
        "course_code",
        "schedule_of_topics",
        "grading_scheme",
    ))


def finalize(data, page_texts=None):
    """Validate a parsed syllabus. Unknown payloads pass through with schema_version."""
    if not isinstance(data, dict):
        return data
    if not _looks_like_syllabus(data):
        out = dict(data)
        out.setdefault("schema_version", 2)
        return out

    page_texts = page_texts or {}
    data = dict(data)
    warnings = list(data.get("warnings") or [])
    items = [dict(item) if isinstance(item, dict) else item for item in (data.get("grade_makeup") or [])]
    all_points_null = True
    for item in items:
        if not isinstance(item, dict):
            continue
        weight = item.get("weight_percentage")
        if weight in (0, 0.0) and not item.get("weight_stated"):
            weight = None
        if weight is None:
            item["weight_percentage"] = None
            item["weight_stated"] = False
        else:
            item["weight_percentage"] = float(weight)
            if item.get("weight_stated") is None:
                item["weight_stated"] = True
            else:
                item["weight_stated"] = bool(item.get("weight_stated"))
        if item.get("total_points") is not None:
            all_points_null = False
        item["source"] = verify_quote(item.get("source"), page_texts)
    if page_texts:
        items = _blank_unsupported_lone_full_weight(items)
    data["grade_makeup"] = items
    data["weights_total"], data["weights_ok"] = _weight_summary(items)

    if data.get("grading_scheme") == "cumulative_points" and items and all_points_null:
        data["grading_scheme"] = "weighted"
        if "scheme_inferred" not in warnings:
            warnings.append("scheme_inferred")

    if not data.get("term_label"):
        label = " ".join(str(part) for part in (data.get("semester_season"), data.get("semester_year")) if part)
        data["term_label"] = label or None
    term_year = year_from_label(data.get("term_label"))
    if data.get("semester_year") is None and term_year and data.get("term_label"):
        # A year printed in the term name is the term year, not an assumed "current year".
        data["semester_year"] = term_year

    list_keys = (
        "important_dates",
        "grade_cutoffs",
        "staff",
        "class_sessions",
        "schedule_of_topics",
        "policies",
        "resources",
    )
    cleaned = {}
    for key in list_keys:
        rows = []
        for item in data.get(key) or []:
            if not isinstance(item, dict):
                rows.append(item)
                continue
            row = dict(item)
            if key == "important_dates":
                _clean_date(row, term_year)
            if key == "schedule_of_topics":
                week = _topic_week(row)
                row["week_number"] = week
                row["is_break"] = bool(row.get("is_break") or re.search(r"break", str(row.get("topic_name") or ""), re.I))
                if row.get("date_iso") is not None and not parse_iso(row.get("date_iso")):
                    row["date_iso"] = None
            row["source"] = verify_quote(row.get("source"), page_texts)
            rows.append(row)
        if key in data or rows:
            cleaned[key] = rows
    data.update(cleaned)
    if page_texts and data.get("grade_cutoffs") and not _grade_scale_supported(data["grade_cutoffs"]):
        data["grade_cutoffs"] = []

    for key in ("course_description_source", "expected_hours_source", "term_start_source", "term_end_source"):
        if data.get(key) is not None:
            data[key] = verify_quote(data.get(key), page_texts)
    if data.get("course_summary"):
        data["course_summary_generated"] = True
    data["week_anchor"] = _week_anchor(data)
    data["warnings"] = warnings
    data["schema_version"] = 2
    return data
