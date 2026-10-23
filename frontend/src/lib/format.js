import { parseISODate } from './weeks.js';

const SHORT = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
const LONG = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
const MONTH_DAY = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });

export function startOfDay(date) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function dayDiff(from, to) {
    const start = startOfDay(from).getTime();
    const end = startOfDay(to).getTime();
    return Math.round((end - start) / 86400000);
}

export function formatShort(date, termYear) {
    if (!date) return '';
    const text = SHORT.format(date);
    if (termYear && date.getFullYear() !== Number(termYear)) return `${text}, ${date.getFullYear()}`;
    return text;
}

export function formatLong(date) {
    return date ? LONG.format(date) : '';
}

export function formatRange(start, end) {
    if (!start || !end) return '';
    const sameMonth = start.getMonth() === end.getMonth() && start.getFullYear() === end.getFullYear();
    const left = MONTH_DAY.format(start).replace(',', '');
    if (sameMonth) return `${left}–${end.getDate()}`;
    return `${left}–${MONTH_DAY.format(end).replace(',', '')}`;
}

const PROPER = new Map([
    ['javascript', 'JavaScript'],
    ['react.dev', 'React.dev'],
    ['canvas', 'Canvas'],
    ['piazza', 'Piazza'],
    ['github', 'GitHub'],
]);

function keepToken(token) {
    if (/\d/.test(token)) return true;
    const letters = token.replace(/[^A-Za-z]/g, '');
    return Boolean(letters) && letters === letters.toUpperCase();
}

function caseWord(word, first) {
    if (!word) return word;
    if (keepToken(word)) return word;
    const lower = word.toLowerCase();
    if (PROPER.has(lower)) return PROPER.get(lower);
    if (word.includes('-') && word !== '-') {
        return word.split('-').map((part, index) => caseWord(part, first && index === 0)).join('-');
    }
    if (!/[a-z]/i.test(lower)) return word;
    if (first) return lower.charAt(0).toUpperCase() + lower.slice(1);
    return lower;
}

export function sentenceCase(value) {
    const text = String(value || '').replace(/\s+/g, ' ').trim();
    if (!text) return '';
    let started = false;
    return text.split(' ').map((word) => {
        const first = !started && /[A-Za-z]/.test(word);
        if (/[A-Za-z]/.test(word)) started = true;
        return caseWord(word, first);
    }).join(' ');
}

export function shortCode(code) {
    const text = String(code || '').replace(/\s+/g, ' ').trim();
    if (!text) return '';
    if (!text.includes('/') && text.length <= 16) return text;
    const number = text.match(/(\d{2,4})\s*$/)?.[1] || '';
    const head = text.split(/[/\s,]+/).find((part) => /[A-Za-z]/.test(part)) || '';
    const letters = head.replace(/[^A-Za-z]/g, '');
    const abbr = (letters.slice(0, 4) || head).toUpperCase();
    return [abbr, number].filter(Boolean).join(' ');
}

export function formatClock(time) {
    if (!time || !String(time).includes(':')) return null;
    const [hourText, minuteText] = String(time).split(':');
    const hours = Number(hourText);
    const minutes = Number(minuteText);
    if (!Number.isInteger(hours) || !Number.isInteger(minutes)) return null;
    return { hours, minutes, suffix: hours >= 12 ? 'PM' : 'AM', hour12: hours % 12 || 12 };
}

export function formatTimeRange(start, end) {
    const a = formatClock(start);
    const b = formatClock(end);
    if (!a || !b) return null;
    const left = `${a.hour12}:${String(a.minutes).padStart(2, '0')}`;
    const right = `${b.hour12}:${String(b.minutes).padStart(2, '0')}`;
    if (a.suffix === b.suffix) return `${left}–${right} ${a.suffix}`;
    return `${left} ${a.suffix}–${right} ${b.suffix}`;
}

export function sentenceEvent(event) {
    const text = String(event || '')
        .replace(/\s+due$/i, '')
        .replace(/\s+/g, ' ')
        .trim();
    return sentenceCase(text);
}

export function lowerEvent(event) {
    const text = sentenceEvent(event);
    if (!text) return '';
    return text.charAt(0).toUpperCase() + text.slice(1).replace(/\b([A-Z]{2,})\b/g, (word) => word);
}

export function flagLabel(event) {
    const text = String(event || '');
    if (/proposal/i.test(text)) return 'Proposal';
    if (/midterm/i.test(text)) return 'Midterm';
    if (/final/i.test(text)) return 'Final';
    const cleaned = sentenceEvent(text);
    const words = cleaned.split(' ');
    return words.slice(0, 2).join(' ');
}

export function countdownParts(days, timeText, now, date) {
    if (days >= 2) return { value: String(days), unit: 'days', phrase: `${days} days` };
    if (days === 1) return { value: 'Tomorrow', unit: '', phrase: 'Tomorrow' };
    if (days === 0) {
        if (timeText && date) {
            const clock = formatClock(timeText);
            if (clock) {
                const due = new Date(date.getFullYear(), date.getMonth(), date.getDate(), clock.hours, clock.minutes);
                const hours = Math.ceil((due.getTime() - now.getTime()) / 3600000);
                if (hours >= 1) return { value: String(hours), unit: hours === 1 ? 'hour' : 'hours', phrase: `${hours} hours` };
            }
        }
        return { value: 'Today', unit: '', phrase: 'Today' };
    }
    return null;
}

export function relativeLabel(days) {
    if (days >= 2) return `${days} days`;
    if (days === 1) return 'Tomorrow';
    if (days === 0) return 'Today';
    return '';
}

export function schoolName(name) {
    if (!name) return '';
    if (/wisconsin-madison/i.test(name)) return 'UW–Madison';
    return name;
}

export function termPhrase(course) {
    const label = course?.term_label || [course?.semester_season, course?.semester_year].filter(Boolean).join(' ');
    return label || '';
}

export function shortTerm(course) {
    const season = course?.semester_season || '';
    const year = course?.semester_year ? String(course.semester_year).slice(-2) : '';
    return [season, year].filter(Boolean).join(' ');
}

const INSTRUCTOR = /instructor|professor|lecturer/i;
const ASSISTANT = /\bta\b|assistant/i;

export function groupStaff(staff) {
    const people = Array.isArray(staff) ? staff : [];
    const instructors = [];
    const assistants = [];
    const other = [];
    for (const person of people) {
        const role = person?.role || '';
        if (INSTRUCTOR.test(role)) instructors.push(person);
        else if (ASSISTANT.test(role)) assistants.push(person);
        else other.push(person);
    }
    return { instructors, assistants, other };
}

export function joinNames(people) {
    const names = people.map((person) => person.name).filter(Boolean);
    if (names.length === 0) return '';
    if (names.length === 1) return names[0];
    if (names.length === 2) return `${names[0]} and ${names[1]}`;
    return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

export function groupSections(sessions) {
    const list = Array.isArray(sessions) ? sessions : [];
    const groups = new Map();
    for (const session of list) {
        const key = `${session.start_time_24h || ''}|${session.end_time_24h || ''}`;
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(session);
    }
    return [...groups.values()].map((meetings, index) => ({
        index,
        meetings,
        label: describeMeetings(meetings),
    }));
}

function dayShort(day) {
    const map = { monday: 'Mon', tuesday: 'Tue', wednesday: 'Wed', thursday: 'Thu', friday: 'Fri', saturday: 'Sat', sunday: 'Sun' };
    return map[String(day || '').toLowerCase()] || day || '';
}

export function describeMeetings(meetings) {
    const days = meetings.map((meeting) => dayShort(meeting.day_of_week)).filter(Boolean);
    const unique = [...new Set(days)];
    const dayText = unique.length <= 1 ? unique[0] || 'Class' : `${unique.slice(0, -1).join(', ')} and ${unique[unique.length - 1]}`;
    const time = formatTimeRange(meetings[0]?.start_time_24h, meetings[0]?.end_time_24h);
    return time ? `${dayText}, ${time}` : dayText;
}

export function resourceGroups(resources) {
    const groups = { Books: [], Websites: [], Software: [], Other: [] };
    for (const resource of resources || []) {
        const type = String(resource.resource_type || '').toLowerCase();
        if (type.includes('book')) groups.Books.push(resource);
        else if (type.includes('web') || type.includes('article') || type.includes('site')) groups.Websites.push(resource);
        else if (type.includes('soft') || type.includes('platform') || type.includes('tool')) groups.Software.push(resource);
        else groups.Other.push(resource);
    }
    return Object.entries(groups).filter(([, items]) => items.length);
}

export function fileSize(bytes) {
    if (!Number.isFinite(bytes)) return '';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function datedItems(course) {
    return (course?.important_dates || [])
        .map((item, index) => ({ ...item, index, date: parseISODate(item.date_iso) }))
        .filter((item) => item.date)
        .sort((a, b) => a.date - b.date);
}

export function hasPlaceholderSources(course) {
    const lists = ['important_dates', 'grade_makeup', 'grade_cutoffs', 'staff', 'class_sessions', 'schedule_of_topics', 'policies', 'resources'];
    for (const key of lists) {
        for (const item of course?.[key] || []) {
            if (item?.source?.placeholder) return true;
        }
    }
    return Boolean(course?.course_description_source?.placeholder || course?.expected_hours_source?.placeholder);
}

export { parseISODate };
