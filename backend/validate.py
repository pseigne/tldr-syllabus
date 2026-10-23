"""Schema v2 checks that do not call the model.

Quote verification, optional weights, and year handling live here so tests
can run them without an API key.
"""

import re
from datetime import datetime

_MONTHS = (
    "%B %d",
    "%b %d",
    "%B %d, %Y",
    "%b %d, %Y",
    "%m/%d",
    "%m/%d/%Y",
)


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


def parse_month_day(text, year):
    raw = (text or "").strip()
    if not raw or not year:
        return None
    for fmt in _MONTHS:
        try:
            parsed = datetime.strptime(raw, fmt)
        except ValueError:
            continue
        try:
            return parsed.replace(year=int(year)).strftime("%Y-%m-%d")
        except ValueError:
            return None
    return None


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


def _clean_date(item, term_year):
    stated = bool(item.get("year_stated"))
    parsed = parse_iso(item.get("date_iso"))
    if parsed and stated:
        item["date_iso"] = parsed
        item["year_stated"] = True
        return
    if parsed and not stated:
        if term_year:
            filled = datetime.strptime(parsed, "%Y-%m-%d").replace(year=int(term_year))
            item["date_iso"] = filled.strftime("%Y-%m-%d")
        else:
            item["date_iso"] = None
        item["year_stated"] = False
        return
    item["date_iso"] = None
    if not stated and term_year:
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
    stated_weights = []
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
            stated_weights.append(float(weight))
        if item.get("total_points") is not None:
            all_points_null = False
        item["source"] = verify_quote(item.get("source"), page_texts)
    data["grade_makeup"] = items
    data["weights_total"] = round(sum(stated_weights), 2) if stated_weights else None
    data["weights_ok"] = data["weights_total"] is not None and abs(data["weights_total"] - 100) <= 0.5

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

    for key in ("course_description_source", "expected_hours_source", "term_start_source", "term_end_source"):
        if data.get(key) is not None:
            data[key] = verify_quote(data.get(key), page_texts)
    if data.get("course_summary"):
        data["course_summary_generated"] = True
    data["week_anchor"] = _week_anchor(data)
    data["warnings"] = warnings
    data["schema_version"] = 2
    return data
