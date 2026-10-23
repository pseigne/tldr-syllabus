const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];

export function spell(n) {
    return ONES[n] || String(n);
}

export function cap(text) {
    if (!text) return '';
    return text.charAt(0).toUpperCase() + text.slice(1);
}

export function roundTo(n, digits) {
    const factor = 10 ** digits;
    return Math.round((n + Number.EPSILON) * factor) / factor;
}

export function utcDate(iso) {
    const [year, month, day] = iso.split('-').map(Number);
    return Date.UTC(year, month - 1, day);
}

export function isoFromUtc(ms) {
    const date = new Date(ms);
    const month = String(date.getUTCMonth() + 1).padStart(2, '0');
    const day = String(date.getUTCDate()).padStart(2, '0');
    return `${date.getUTCFullYear()}-${month}-${day}`;
}

export function addDays(iso, days) {
    return isoFromUtc(utcDate(iso) + days * 86400000);
}

export function mondayOf(iso) {
    const day = new Date(utcDate(iso)).getUTCDay();
    const sinceMonday = (day + 6) % 7;
    return addDays(iso, -sinceMonday);
}

export function labelOf(iso) {
    const [, month, day] = iso.split('-').map(Number);
    return `${MONTHS[month - 1]} ${day}`;
}

export function formatLong(iso) {
    const day = new Date(utcDate(iso)).getUTCDay();
    return `${DAYS[day]}, ${labelOf(iso)}`;
}

export function weekNumber(text) {
    const match = String(text || '').match(/week\s*(\d+)/i);
    return match ? Number(match[1]) : null;
}

export function isoDate(text) {
    const match = String(text || '').match(/\d{4}-\d{2}-\d{2}/);
    return match ? match[0] : null;
}

export function t12(time) {
    if (!time || !time.includes(':')) return time || '';
    const [hourRaw, minuteRaw] = time.split(':').map(Number);
    const suffix = hourRaw >= 12 ? 'pm' : 'am';
    const hour = hourRaw % 12 || 12;
    return minuteRaw ? `${hour}:${String(minuteRaw).padStart(2, '0')}${suffix}` : `${hour}${suffix}`;
}

export function fmtPct(n) {
    if (n == null || Number.isNaN(n)) return '';
    const rounded = Math.round(n * 10) / 10;
    return `${Number.isInteger(rounded) ? rounded : rounded.toFixed(1)}%`;
}

export function cellLabel(value) {
    if (value >= 10) return String(Math.round(value));
    if (value >= 2) {
        const rounded = Math.round(value * 10) / 10;
        return String(rounded);
    }
    return '';
}

export function weekSpanTitle(monday) {
    const end = addDays(monday, 6);
    const startLabel = labelOf(monday);
    const endLabel = labelOf(end);
    const startMonth = startLabel.slice(0, startLabel.lastIndexOf(' '));
    const endMonth = endLabel.slice(0, endLabel.lastIndexOf(' '));
    if (startMonth === endMonth) {
        const endDay = endLabel.slice(endMonth.length + 1);
        return `Week of ${startLabel} \u2013 ${endDay}`;
    }
    return `Week of ${startLabel} \u2013 ${endLabel}`;
}

export function shortCode(code) {
    const raw = String(code || 'Course').trim();
    if (raw.length <= 12 && !raw.includes('/')) return raw;
    const number = raw.match(/(\d+[A-Za-z]?)\s*$/);
    const first = raw.split(/[/,\s]+/).filter(Boolean)[0] || raw;
    const abbr = first.slice(0, 4).toUpperCase();
    return number ? `${abbr} ${number[1]}` : abbr;
}

export function niceName(name) {
    const known = {
        'In-Class Activities': 'In-class activities',
        'Web Project': 'Web project',
        'Midterm Exam': 'Midterm exam',
        'Final Exam': 'Final exam',
        'Challenge Problems': 'Challenge problems',
        'In-Class Exercises': 'In-class exercises',
        'Data Analysis Project': 'Data analysis project',
        Midterm: 'Midterm exam',
        Homework: 'Homework',
        Attendance: 'Attendance',
        Participation: 'Participation',
    };
    return known[name] || name || 'Untitled';
}

export function mode(values) {
    const counts = new Map();
    values.forEach((value) => counts.set(value, (counts.get(value) || 0) + 1));
    let best = values[0];
    let bestCount = -1;
    counts.forEach((count, value) => {
        if (count > bestCount) {
            best = value;
            bestCount = count;
        }
    });
    return best;
}
