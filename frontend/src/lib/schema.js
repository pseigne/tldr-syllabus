import { parseWeek } from './weeks.js';

const INFERRED = { page: null, source_quote: null, confidence: 'inferred', placeholder: false };

const LIST_KEYS = [
    'important_dates',
    'grade_makeup',
    'grade_cutoffs',
    'staff',
    'class_sessions',
    'schedule_of_topics',
    'policies',
    'resources',
];

function sourceOf(source) {
    if (!source || typeof source !== 'object' || !source.confidence) return { ...INFERRED };
    return {
        page: source.page ?? null,
        source_quote: source.source_quote ?? null,
        confidence: source.confidence,
        placeholder: Boolean(source.placeholder),
    };
}

export function demoIdFor(course) {
    const code = course?.course_code || '';
    const title = course?.course_title || '';
    if (code === 'CS571') return 'demo-cs571';
    if (code.includes('360')) return 'demo-engl360';
    if (code === 'ECON 695' && /Data Analysis/i.test(title)) return 'demo-econ695';
    return '';
}

export function isKnownDemo(course) {
    return Boolean(demoIdFor(course));
}

function slug(value) {
    return String(value || 'course').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'course';
}

export function migrateSyllabus(raw) {
    if (!raw || typeof raw !== 'object') return raw;
    const data = { ...raw };
    for (const key of LIST_KEYS) {
        if (!Array.isArray(data[key])) continue;
        data[key] = data[key].map((item) => {
            if (!item || typeof item !== 'object') return item;
            const next = { ...item, source: sourceOf(item.source) };
            if (key === 'schedule_of_topics') {
                next.week_number = item.week_number ?? parseWeek(item.week_or_date);
                next.is_break = item.is_break ?? /break/i.test(`${item.topic_name || ''}`);
            }
            if (key === 'grade_makeup') {
                next.weight_stated = item.weight_stated ?? (item.weight_percentage !== null && item.weight_percentage !== undefined);
            }
            if (key === 'important_dates') {
                next.year_stated = item.year_stated ?? false;
                next.date_text = item.date_text || '';
            }
            return next;
        });
    }
    data.course_description_source = sourceOf(data.course_description_source);
    data.expected_hours_source = sourceOf(data.expected_hours_source);
    data.course_summary_generated = data.course_summary_generated ?? Boolean(data.course_summary);
    if (!data.term_label) {
        const label = [data.semester_season, data.semester_year].filter(Boolean).join(' ');
        data.term_label = label || null;
    }
    data.schema_version = 2;
    if (data.is_demo == null) data.is_demo = isKnownDemo(data);
    if (!data.id) data.id = data.is_demo ? (demoIdFor(data) || `demo-${slug(data.course_code)}`) : `course-${slug(data.course_code)}`;
    data.user = {
        scores: {},
        term_start: null,
        term_end: null,
        section_index: 0,
        edits: {},
        ...(data.user || {}),
    };
    delete data.uploaded_pdf_data_url;
    return data;
}

export function readStoredSyllabi() {
    const raw = localStorage.getItem('syllabus:allSyllabi');
    if (!raw) return [];
    try {
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];
        const seen = new Set();
        return parsed.map((item) => {
            const pdf = item?.uploaded_pdf_data_url || null;
            const course = migrateSyllabus(item);
            let id = course.id;
            if (seen.has(id)) id = `${id}-${seen.size + 1}`;
            seen.add(id);
            return { course: { ...course, id }, pdf };
        });
    } catch {
        return [];
    }
}
