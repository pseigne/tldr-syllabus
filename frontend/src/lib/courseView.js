import { datedItems, dayDiff, flagLabel, formatRange, formatShort, relativeLabel, sentenceEvent } from './format.js';
import { buildTerm, fractionForDate, weekContaining } from './weeks.js';

export const DEMO_TODAY = new Date(2026, 2, 2);

export function todayFor(course, now = new Date()) {
    if (course?.is_demo) return DEMO_TODAY;
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

export function marksFor(course, term) {
    return datedItems(course)
        .filter((item) => item.is_deadline !== false)
        .map((item) => ({
            ...item,
            fraction: fractionForDate(term, item.date),
            week: weekContaining(term, item.date),
            label: flagLabel(item.event),
        }))
        .filter((item) => item.fraction !== null && item.fraction >= 0 && item.fraction <= 1.001);
}

export function viewCourse(course, today) {
    const term = buildTerm(course);
    const marks = marksFor(course, term);
    const upcoming = marks.filter((item) => dayDiff(today, item.date) >= 0);
    const next = upcoming[0] || null;
    const todayWeek = weekContaining(term, today);
    const last = marks[marks.length - 1]?.date || null;
    const ended = !next && last && dayDiff(today, last) < 0;
    return { term, marks, upcoming, next, todayWeek, ended, last };
}

export function weekPhrase(row, style) {
    if (!row?.monday) return `Week ${row?.week ?? ''}`;
    const dates = formatRange(row.monday, row.sunday);
    if (style === 'compact') return `Week ${row.week}, ${dates}${row.estimated ? ' · dates estimated' : ''}`;
    return `Week ${row.week}, ${dates}${row.estimated ? ' (estimated)' : ''}`;
}

export function deadlinePhrase(item, today, termYear) {
    const days = dayDiff(today, item.date);
    return {
        when: formatShort(item.date, termYear),
        long: item.event,
        name: sentenceEvent(item.event),
        relative: relativeLabel(days),
        days,
    };
}

export function tasksOf(topic) {
    const tasks = topic?.readings_or_tasks;
    if (!tasks) return [];
    return Array.isArray(tasks) ? tasks.filter(Boolean) : [tasks];
}

export function joinList(items) {
    if (!items.length) return '';
    if (items.length === 1) return items[0];
    if (items.length === 2) return `${items[0]} and ${items[1]}`;
    return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}
