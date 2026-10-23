export function parseWeek(label) {
    const match = String(label || '').match(/week\s*(\d+)/i);
    return match ? Number(match[1]) : null;
}

export function parseISODate(value) {
    if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
    const [year, month, day] = value.split('-').map(Number);
    const date = new Date(year, month - 1, day);
    if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
    return date;
}

export function toISODate(date) {
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${date.getFullYear()}-${month}-${day}`;
}

export function addDays(date, days) {
    const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    copy.setDate(copy.getDate() + days);
    return copy;
}

export function mondayOf(date) {
    const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    const day = copy.getDay();
    const delta = day === 0 ? -6 : 1 - day;
    copy.setDate(copy.getDate() + delta);
    return copy;
}

export function findWeekAnchor(course) {
    const stored = course?.week_anchor;
    if (stored?.week && parseISODate(stored.date)) {
        return { week: Number(stored.week), date: stored.date, event: stored.event || '' };
    }
    const topics = course?.schedule_of_topics || [];
    for (const item of course?.important_dates || []) {
        if (!parseISODate(item.date_iso)) continue;
        const words = String(item.event || '').toLowerCase().split(/[^a-z0-9]+/).filter((word) => word.length > 3);
        if (!words.length) continue;
        const topic = topics.find((row) => {
            const blob = `${row.topic_name || ''} ${(row.readings_or_tasks || []).join(' ')}`.toLowerCase();
            return words.every((word) => blob.includes(word));
        });
        const week = topic ? (topic.week_number || parseWeek(topic.week_or_date)) : null;
        if (week) return { week, date: item.date_iso, event: item.event };
    }
    return null;
}

function datesAreStated(course) {
    if (course?.user?.term_start) return true;
    return Boolean(course?.term_start && course?.term_start_source?.confidence === 'stated');
}

export function weekOneMonday(course, anchor = findWeekAnchor(course)) {
    const userStart = parseISODate(course?.user?.term_start);
    if (userStart) return mondayOf(userStart);
    const stated = parseISODate(course?.term_start);
    if (stated && course?.term_start_source?.confidence === 'stated') return mondayOf(stated);
    if (!anchor) return null;
    const anchorDate = parseISODate(anchor.date);
    if (!anchorDate) return null;
    return addDays(mondayOf(anchorDate), -7 * (anchor.week - 1));
}

export function buildTerm(course) {
    const topics = Array.isArray(course?.schedule_of_topics) ? course.schedule_of_topics : [];
    const weekNumbers = topics.map((topic) => topic.week_number || parseWeek(topic.week_or_date)).filter(Boolean);
    const count = Math.max(1, ...weekNumbers, topics.length ? 1 : 15);
    const anchor = findWeekAnchor(course);
    const startMonday = weekOneMonday(course, anchor);
    const estimated = Boolean(startMonday) && !datesAreStated(course);
    const rows = [];
    for (let week = 1; week <= count; week += 1) {
        const topicRows = topics.filter((topic) => (topic.week_number || parseWeek(topic.week_or_date)) === week);
        const monday = startMonday ? addDays(startMonday, (week - 1) * 7) : null;
        rows.push({
            week,
            topics: topicRows,
            isBreak: topicRows.some((topic) => topic.is_break || /break/i.test(`${topic.topic_name || ''} ${topic.week_or_date || ''}`)),
            monday,
            sunday: monday ? addDays(monday, 6) : null,
            estimated,
        });
    }
    return { count, anchor, startMonday, estimated, rows };
}

export function weekContaining(term, date) {
    if (!term?.startMonday || !date) return null;
    const day = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    const diff = Math.round((day.getTime() - term.startMonday.getTime()) / 86400000);
    const week = Math.floor(diff / 7) + 1;
    if (week < 1 || week > term.count) return null;
    return week;
}

export function fractionForDate(term, date) {
    if (!term?.startMonday || !date) return null;
    const day = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    const diff = (day.getTime() - term.startMonday.getTime()) / 86400000;
    return diff / (term.count * 7);
}

export function weekCenter(term, week) {
    return (week - 0.5) / term.count;
}

export function weekFromFraction(term, fraction) {
    const week = Math.floor(Math.min(0.9999, Math.max(0, fraction)) * term.count) + 1;
    return Math.min(term.count, Math.max(1, week));
}
