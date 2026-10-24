import json
import os
import re
from typing import List, Literal, Optional

import pymupdf
import pymupdf4llm
from openai import OpenAI
from pydantic import BaseModel, Field

from validate import finalize


class AnalysisError(ValueError):
    def __init__(self, code, message):
        super().__init__(message)
        self.code = code


class Source(BaseModel):
    page: Optional[int] = Field(None, description="1-based PDF page where this fact appears; null if not found")
    source_quote: Optional[str] = Field(None, description="Verbatim excerpt (≤ 200 chars) containing the fact; null if inferred")
    confidence: Literal["stated", "inferred", "missing"] = "inferred"


class GradeItem(BaseModel):
    assignment_category: str = Field(description="e.g., 'Homework', 'Midterm', 'Final Project'")
    count: int = Field(description="The number of assignments in this category. e.g., 5 for '5 Homeworks'. Default to 1 if it's a single exam.")
    weight_percentage: Optional[float] = Field(None, description="The percentage weight of this category towards the final grade. Leave null when the syllabus does not state a weight. Never use 0 as a stand-in for missing.")
    weight_stated: bool = Field(False, description="True only when the syllabus states this weight. False when the weight is missing or computed from points.")
    total_points: Optional[float] = Field(None, description="The total points this category is worth, if the class uses a point system. Leave null if it uses weights or points are not stated.")
    drop_lowest: int = Field(0, description="The number of lowest scores dropped in this category. Default is 0.")
    source: Source


class GradeBoundary(BaseModel):
    letter_grade: str = Field(description="The exact letter grade, e.g., 'A', 'AB', 'B', 'BC', 'C', 'D', 'F'")
    min_percent: float = Field(description="The minimum percentage required for this grade, e.g., 93.0")
    max_percent: Optional[float] = Field(None, description="The maximum percentage only if the syllabus states one. Leave null rather than inventing a ceiling.")
    source: Source


class ImportantDate(BaseModel):
    event: str = Field(description="e.g., 'Midterm Exam', 'Project 1 Due'")
    date_iso: Optional[str] = Field(None, description="YYYY-MM-DD only when the year is known. Null if the year is not stated and cannot be taken from the term label.")
    date_text: str = Field("", description="The date as written, e.g. 'March 4'.")
    year_stated: bool = Field(False, description="True only when the syllabus writes the year. Do not assume the current year.")
    time_text: Optional[str] = Field(None, description="The time as written, if any.")
    is_deadline: bool = Field(description="True if this is a hard deadline, exam, or deliverable")
    grace_period_hours: Optional[int] = Field(None, description="Number of hours after the deadline when late work is accepted (e.g., 48 for 48 hours grace period). Optional.")
    late_policy_penalty: Optional[str] = Field(None, description="Description of the penalty for late work during the grace period (e.g., '10% penalty'). Optional.")
    source: Source


class Staff(BaseModel):
    name: str
    role: str = Field(description="The role of the staff member, e.g., 'Professor', 'Lecturer', 'TA', 'Peer Mentor', etc.")
    email: Optional[str] = None
    phone: Optional[str] = Field(None, description="Office phone number if provided")
    office: Optional[str] = None
    officeHours: Optional[str] = Field(None, description="e.g., 'Tue/Thu 2:00PM-3:00PM'")
    communication_preference: Optional[str] = Field(None, description="Preferred contact protocol, e.g., 'Piazza only—do not email', or 'Email with [ECON 400] in the subject line'")
    source: Source


class CoursePolicies(BaseModel):
    ai_policy: Optional[str] = Field(None, description="Summary of the course's policy on AI usage.")
    late_work_policy: Optional[str] = Field(None, description="Summary of the course's late work policy.")
    academic_integrity_policy: Optional[str] = Field(None, description="Summary of the course's academic integrity policy.")


class ClassSession(BaseModel):
    type: str = Field(description="e.g., 'Lecture', 'Lab', 'Discussion'")
    day_of_week: str = Field(description="e.g., 'Monday', 'Tuesday'")
    start_time_24h: str = Field(description="Start time in 24-hour HH:MM format, e.g., '14:30'")
    end_time_24h: str = Field(description="End time in 24-hour HH:MM format, e.g., '15:45'")
    section_label: Optional[str] = Field(None, description="Section label as written, if the syllabus lists more than one meeting.")
    source: Source


class Topic(BaseModel):
    week_or_date: str = Field(description="e.g., 'Week 1', 'Sept 4', or 'Module 1'")
    week_number: Optional[int] = Field(None, description="The week number parsed from week_or_date, if it is a week row.")
    is_break: bool = Field(False, description="True when this row is a break, such as Spring Break.")
    date_iso: Optional[str] = Field(None, description="YYYY-MM-DD when this row itself states a real date.")
    topic_name: str
    readings_or_tasks: Optional[List[str]] = Field(None, description="Assigned readings, chapters, or tasks for this specific topic, as a list of strings.")
    source: Source


class Policy(BaseModel):
    policy_name: str = Field(description="e.g., 'Academic Integrity', 'Late Work', 'Accommodations'")
    summary: str = Field(description="A brief 1-2 sentence summary of the policy rules")
    source: Source


class Resource(BaseModel):
    name: str = Field(description="Name of the resource, e.g., 'Piazza', 'Canvas', 'Textbook', 'Python Crash Course'")
    resource_type: Optional[str] = Field(None, description="Type of resource, e.g., 'book', 'website', 'platform', 'article', etc.")
    isbn: Optional[str] = Field(None, description="ISBN number if the resource is a book")
    link: Optional[str] = Field(None, description="URL if the resource is a website or online platform")
    details: Optional[str] = Field(None, description="Any additional details, e.g., edition, author, or location")
    source: Source


class SyllabusData(BaseModel):
    university_name: Optional[str] = Field(None, description="The name of the University or school offering the course, e.g., 'University of Wisconsin-Madison'.")
    course_code: str = Field(description="e.g., 'COMP SCI 571' or 'ECON 400'")
    course_title: Optional[str] = Field(None, description="e.g., 'Building User Interfaces'")
    credits: Optional[str] = Field(None, description="e.g., '3 credits' or '4'")
    course_description: Optional[str] = Field(None, description="Official catalog description found in the syllabus")
    course_description_source: Optional[Source] = None
    course_summary: Optional[str] = Field(None, description="Summarize the official description found in the syllabus to easily referenceable bullets")
    course_summary_generated: bool = Field(True, description="True when course_summary is generated text rather than a quotation.")
    learning_outcomes: Optional[str] = Field(None, description="If there are course learning outcomes specified then add them in as a bulleted list. Summarize them as well")
    what_you_will_learn: Optional[str] = Field(None, description="Parsing the syllabus, create a list of what the student will be expected to learn throughout the semester")
    grading_scheme: str = Field(description="Identifies if the grading is 'cumulative_points' or 'weighted_percentages'. For what-if calculator.")
    semester_year: Optional[int] = Field(None, description="The year only if the syllabus states it. Leave null. Do not assume the current year.")
    semester_season: Optional[str] = Field(None, description="The semester season, e.g., 'Spring', 'Summer', 'Fall', 'Winter'. Optional.")
    term_label: Optional[str] = Field(None, description="Term as written, e.g. 'Spring 2026'.")
    term_start: Optional[str] = Field(None, description="First day of class as YYYY-MM-DD, only if stated.")
    term_start_source: Optional[Source] = None
    term_end: Optional[str] = Field(None, description="Last day of class as YYYY-MM-DD, only if stated.")
    term_end_source: Optional[Source] = None

    staff: List[Staff] = Field(description="All professors, TAs, and instructional staff")
    class_sessions: List[ClassSession]

    grade_makeup: List[GradeItem]
    grade_cutoffs: List[GradeBoundary]

    important_dates: List[ImportantDate]
    schedule_of_topics: List[Topic]

    policies: List[Policy] = Field(description="Important course policies like academic integrity, AI usage, or late work")
    resources: List[Resource] = Field(description="Textbooks, software, or platforms used in the course")

    expected_hours_per_week: Optional[str] = Field(None, description="Expected time commitment outside of class, often mandated to be in the syllabus")
    expected_hours_source: Optional[Source] = None
    additional_notes: Optional[str] = Field(None, description="Any other crucial information that doesn't fit elsewhere")


def extract_pages(pdf_path):
    """Markdown prefixed with page markers, plus text used to verify quotes."""
    texts = {}
    with pymupdf.open(pdf_path) as document:
        for index, page in enumerate(document, start=1):
            texts[index] = page.get_text() or ""
    chunks = pymupdf4llm.to_markdown(pdf_path, page_chunks=True)
    if not isinstance(chunks, list):
        text = chunks if isinstance(chunks, str) else str(chunks)
        return text, texts
    parts = []
    for index, chunk in enumerate(chunks, start=1):
        if isinstance(chunk, dict):
            text = chunk.get("text") or ""
            meta = chunk.get("metadata") or {}
            number = int(meta.get("page_number") or index)
        else:
            text = str(chunk)
            number = index
        texts[number] = f"{texts.get(number, '')}\n{text}".strip()
        parts.append(f"<<<PAGE {number}>>>\n{text}")
    return "\n\n".join(parts), texts


def _category_stems(name):
    words = []
    numbers = []
    for token in re.findall(r"[a-z0-9]+", str(name or "").lower()):
        if token.isdigit():
            numbers.append(token)
        elif len(token) > 2:
            words.append(token)
    return words, numbers


def _looks_like_subitem(parent_name, child_name):
    """A numbered row whose words are the plural category, such as Project 1 under Projects."""
    parent_words, _parent_numbers = _category_stems(parent_name)
    child_words, child_numbers = _category_stems(child_name)
    child_has_index = bool(child_numbers) or bool(re.search(r"\d\s*[-–—]\s*\d", str(child_name or "")))
    if not child_has_index or not parent_words or not child_words:
        return False
    parent_raw = set(parent_words)
    child_stems = {word[:-1] if word.endswith("s") and len(word) > 3 else word for word in child_words}
    parent_stems = {word[:-1] if word.endswith("s") and len(word) > 3 else word for word in parent_words}
    if not child_stems or not child_stems.issubset(parent_stems):
        return False
    return any((stem + "s") in parent_raw or (stem + "es") in parent_raw for stem in child_stems)


def _duplicate_subitem_indexes(items):
    """Indexes of sub-item rows whose points add up exactly to a parent row."""
    excluded = set()
    for index, parent in enumerate(items):
        if not isinstance(parent, dict) or parent.get("total_points") in (None, 0, 0.0):
            continue
        children = []
        for child_index, child in enumerate(items):
            if child_index == index or not isinstance(child, dict) or child.get("total_points") is None:
                continue
            if _looks_like_subitem(parent.get("assignment_category"), child.get("assignment_category")):
                children.append(child_index)
        if not children:
            continue
        child_total = sum(items[child_index]["total_points"] for child_index in children)
        if child_total == parent["total_points"]:
            excluded.update(children)
    return excluded


def _apply_point_weights(data):
    if data.get("grading_scheme") != "cumulative_points":
        return data
    items = data.get("grade_makeup") or []
    excluded = _duplicate_subitem_indexes(items)
    total = 0
    for index, item in enumerate(items):
        if index in excluded or not isinstance(item, dict) or item.get("total_points") is None:
            continue
        total += item["total_points"]
    if total <= 0:
        return data
    for index, item in enumerate(items):
        if not isinstance(item, dict) or item.get("total_points") is None:
            continue
        if index in excluded:
            item["weight_percentage"] = None
            item["weight_stated"] = False
            continue
        item["weight_percentage"] = (item["total_points"] / total) * 100
        item["weight_stated"] = False
    return data


def _extraction_temperature():
    raw = os.getenv("MODEL_TEMPERATURE")
    if raw is None or not str(raw).strip():
        return 0
    try:
        return float(raw)
    except ValueError:
        return 0


MIN_TEXT_CHARS = 200
PAGE_MARKER = re.compile(r"<<<PAGE \d+>>>")


def _readable_length(md_text):
    """Characters of real text, leaving out page markers and whitespace."""
    return len(re.sub(r"\s+", "", PAGE_MARKER.sub("", md_text or "")))


DEFAULT_MODEL = "gpt-4o-2024-08-06"


def chat(pdf_path="test.pdf"):
    api_key = os.environ["OPENAI_API_KEY"]
    client = OpenAI(api_key=api_key, timeout=75.0, max_retries=0)
    model = os.getenv("OPENAI_MODEL") or DEFAULT_MODEL

    md_text, page_texts = extract_pages(pdf_path)

    if len(md_text) > 100_000:
        raise AnalysisError("too_long", "That PDF is too long to read.")

    if _readable_length(md_text) < MIN_TEXT_CHARS:
        raise AnalysisError(
            "no_text",
            "This PDF has no selectable text. It looks like a scan. Export or print it to PDF from the original and try again.",
        )

    check_response = client.chat.completions.create(
        model=model,
        messages=[
            {"role": "system", "content": "You are an expert at identifying academic syllabi. Only respond with 'yes' or 'no'."},
            {"role": "user", "content": f"Is the following document a course syllabus?\n\n{md_text[:3000]}"},
        ],
    )
    is_syllabus = check_response.choices[0].message.content.strip().lower()
    if not is_syllabus.startswith("yes"):
        raise AnalysisError("not_syllabus", "This doesn't look like a syllabus.")

    completion = client.beta.chat.completions.parse(
        model=model,
        temperature=_extraction_temperature(),
        messages=[
            {
                "role": "system",
                "content": (
                    "You are a professional syllabus analyzer that provides structured data from course syllabi. "
                    "Extract the data exactly into the requested JSON format. If a field is missing, use null or an empty list. "
                    "Each fact's source.page is the 1-based page from the <<<PAGE n>>> marker. "
                    "source_quote must be a verbatim excerpt of at most 200 characters from that page, or null. "
                    "Set confidence to stated only when the fact is written on that page. "
                    "Do not invent a year: leave semester_year and date_iso null when the year is not written, and set year_stated false. "
                    "Put the date as written in date_text. Leave weight_percentage null when a weight is not stated; never use 0 for a missing weight."
                ),
            },
            {"role": "user", "content": f"Here is the syllabus content:\n\n{md_text}"},
        ],
        response_format=SyllabusData,
    )

    structured_data = completion.choices[0].message.parsed
    if structured_data is None:
        raise AnalysisError("not_syllabus", "The analyzer could not read this syllabus.")

    data = _apply_point_weights(structured_data.model_dump())
    return json.dumps(finalize(data, page_texts))


def parsePDF2():
    with open("pdfToMarkdown.md", "w") as file:
        md_text, _pages = extract_pages("test.pdf")
        file.write(md_text)


if __name__ == "__main__":
    with open("output.json", "w") as file:
        file.write(chat("test3point5.pdf"))
