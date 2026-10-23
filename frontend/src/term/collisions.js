import { cap, formatLong, spell, utcDate } from './format.js';

function kindOf(hits) {
    const names = hits.map((hit) => `${hit.item.label || ''} ${hit.item.cat || ''}`.toLowerCase());
    if (names.every((name) => name.includes('final'))) return { one: 'final', many: 'finals' };
    if (names.every((name) => name.includes('midterm'))) return { one: 'midterm', many: 'midterms' };
    return { one: 'deadline', many: 'deadlines' };
}

function daySpan(dates) {
    const times = dates.map((iso) => utcDate(iso));
    return Math.round((Math.max(...times) - Math.min(...times)) / 86400000) + 1;
}

function joinAnd(parts) {
    if (parts.length <= 1) return parts[0] || '';
    if (parts.length === 2) return `${parts[0]} and ${parts[1]}`;
    return `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
}

function describe(week, hits) {
    const kind = kindOf(hits);
    const count = hits.length;
    const noun = count === 1 ? kind.one : kind.many;
    const dates = [];
    hits.forEach((hit) => {
        if (!dates.includes(hit.item.date)) dates.push(hit.item.date);
    });
    const span = daySpan(dates);
    const when = span === 1 ? 'on the same day' : `in ${spell(span)} days`;
    const sameFinal = kind.many === 'finals' && dates.length === 1;
    const groups = [];
    hits.forEach((hit) => {
        let group = groups.find((entry) => entry.date === hit.item.date);
        if (!group) {
            group = { date: hit.item.date, codes: [] };
            groups.push(group);
        }
        if (!group.codes.includes(hit.course.code)) group.codes.push(hit.course.code);
    });
    groups.sort((a, b) => a.date.localeCompare(b.date));
    const parts = groups.map((group) => `${formatLong(group.date)} (${group.codes.join(', ')})`);
    const annotation = sameFinal
        ? `${cap(spell(count))} ${noun} on ${formatLong(dates[0])}`
        : `${cap(spell(count))} ${noun}: ${joinAnd(parts)}`;
    const phone = sameFinal
        ? `↑ ${cap(spell(count))} ${noun} on ${formatLong(dates[0])}`
        : `↑ ${cap(spell(count))} ${noun} ${when}`;
    return {
        week,
        hits,
        annotation,
        phone,
        headline: `The week of ${week.label} holds ${spell(count)} ${noun} ${when}`,
    };
}

export function collisions(term) {
    if (!term?.weeks || !term?.courses) return [];
    return term.weeks.flatMap((week) => {
        if (week.brk) return [];
        const hits = term.courses.flatMap((course) => (
            (course.dated || [])
                .filter((item) => item.week === week.n && item.weight >= 10 && item.date)
                .map((item) => ({ course, item }))
        ));
        return hits.length >= 2 ? [describe(week, hits)] : [];
    });
}

export function leadCollision(term) {
    const found = collisions(term);
    if (!found.length) return null;
    return [...found].sort((a, b) => b.hits.length - a.hits.length || a.week.n - b.week.n)[0];
}

function shownPercent(value) {
    if (value >= 10) return String(Math.round(value));
    return String(Math.round(value * 10) / 10);
}

export function heroHeadline(term) {
    const lead = leadCollision(term);
    if (lead) return lead.headline;
    if ((term.courses || []).length < 2) {
        const course = term.courses?.[0];
        const peak = course?.weekly?.reduce((best, value, index) => (
            value > best.value ? { value, index } : best
        ), { value: 0, index: -1 });
        if (peak?.value > 0 && term.weeks[peak.index]) {
            return `The week of ${term.weeks[peak.index].label} holds ${shownPercent(peak.value)}% of this grade`;
        }
        return 'One course so far';
    }
    return 'No week stacks two heavy deadlines';
}

export function heroSub(term, selected) {
    const base = 'Each square is the % of grade due each week, darker for more.';
    if ((term.courses || []).length < 2) {
        return `${base} Add another syllabus and its weeks will sit beneath this row, so you can see where they pile up.`;
    }
    return `${base} ${selected.code} is on top; your other courses sit beneath it so you can see where they pile up.`;
}

export function weekPoints(term, weekN) {
    return term.courses.reduce((sum, course) => sum + (course.weekly[weekN - 1] || 0), 0);
}
