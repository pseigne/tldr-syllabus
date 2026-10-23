import {
    addDays,
    isoDate,
    labelOf,
    mode,
    mondayOf,
    niceName,
    roundTo,
    shortCode,
    utcDate,
    weekNumber,
} from './format.js';
import { summarizeRules } from './rules.js';

function calendarWeek(iso, week1Monday) {
    const days = (utcDate(iso) - utcDate(week1Monday)) / 86400000;
    return Math.floor(days / 7) + 1;
}

function isBreakTopic(topic) {
    const name = topic?.topic_name || '';
    return /\bbreak\b/i.test(name) && !/\bbreakdown\b/i.test(name);
}

function sharesEvent(topicName, event) {
    const topic = String(topicName || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    const raw = String(event || '').toLowerCase();
    if (!topic || !raw) return false;
    if (/\b(drop|withdraw|reimbursement|holiday)\b/i.test(raw)) return false;
    const eventText = raw.replace(/[^a-z0-9]+/g, ' ').trim();
    if (eventText.length >= 4 && topic.includes(eventText)) return true;
    const core = eventText.replace(/\b(exam|due|deadline|quiz)\b/g, '').replace(/\s+/g, ' ').trim();
    if (core.length >= 4 && topic.includes(core)) return true;
    return ['midterm', 'final', 'paper 1', 'paper 2', 'paper 3'].some((key) => topic.includes(key) && eventText.includes(key));
}

function inferAnchor(syllabi) {
    const explicit = [];
    const inferred = [];
    syllabi.forEach((syllabus) => {
        (syllabus.schedule_of_topics || []).forEach((topic) => {
            const written = isoDate(topic.week_or_date);
            const week = weekNumber(topic.week_or_date);
            if (written && !week) explicit.push(mondayOf(written));
            if (!week) return;
            (syllabus.important_dates || []).forEach((date) => {
                if (!isoDate(date.date_iso)) return;
                if (!sharesEvent(topic.topic_name, date.event)) return;
                inferred.push(addDays(mondayOf(date.date_iso), -7 * (week - 1)));
            });
        });
    });
    if (explicit.length) return { monday: mode(explicit), inferred: false };
    if (inferred.length) return { monday: mode(inferred), inferred: true };
    const dates = syllabi
        .flatMap((syllabus) => (syllabus.important_dates || []).map((date) => date.date_iso))
        .filter((iso) => isoDate(iso))
        .sort();
    if (dates.length) return { monday: mondayOf(dates[0]), inferred: true };
    return { monday: null, inferred: false };
}

function courseOffset(syllabus, week1Monday) {
    if (!week1Monday) return 0;
    const offsets = [];
    (syllabus.schedule_of_topics || []).forEach((topic) => {
        const week = weekNumber(topic.week_or_date);
        if (!week) return;
        (syllabus.important_dates || []).forEach((date) => {
            if (!isoDate(date.date_iso) || !sharesEvent(topic.topic_name, date.event)) return;
            offsets.push(calendarWeek(date.date_iso, week1Monday) - week);
        });
    });
    return offsets.length ? mode(offsets) : 0;
}

function findBreak(syllabi, week1Monday) {
    const found = [];
    syllabi.forEach((syllabus) => {
        const offset = courseOffset(syllabus, week1Monday);
        (syllabus.schedule_of_topics || []).forEach((topic) => {
            if (!isBreakTopic(topic)) return;
            const week = weekNumber(topic.week_or_date);
            if (week) found.push(week + offset);
        });
    });
    if (!found.length) return null;
    return { week: mode(found), inferred: true };
}

function categoriesOf(syllabus) {
    return (syllabus.grade_makeup || []).map((item) => ({
        name: niceName(item.assignment_category),
        weight: item.weight_percentage == null ? null : Number(item.weight_percentage),
        count: item.count || 1,
        drop: item.drop_lowest || 0,
    }));
}

function matchCategory(event, cats, used) {
    const text = String(event || '').toLowerCase();
    if (text.includes('proposal')) return null;
    const full = cats.find((cat) => cat.count === 1 && cat.weight != null && text.includes(cat.name.toLowerCase()));
    if (full) return full;
    return cats.find((cat) => {
        const first = cat.name.toLowerCase().split(/\s+/)[0];
        return cat.count === 1 && cat.weight != null && first.length > 3 && text.includes(first) && !used.has(cat.name);
    }) || null;
}

function taskCategory(task, cats) {
    const text = String(task || '').trim();
    if (/^bonus\b/i.test(text)) return null;
    if (/^(HW\d*|Homework)\b/i.test(text)) return cats.find((cat) => /homework/i.test(cat.name) && cat.weight != null) || null;
    if (/^(ICA\b|In-class activit|In class activit)/i.test(text)) {
        return cats.find((cat) => /activit/i.test(cat.name) && cat.weight != null) || null;
    }
    return null;
}

function buildCourse(syllabus, index, week1Monday, breakWeek) {
    const cats = categoriesOf(syllabus);
    const offset = courseOffset(syllabus, week1Monday);
    const topics = syllabus.schedule_of_topics || [];
    const dated = [];
    const items = [];
    const used = new Set();

    (syllabus.important_dates || []).forEach((date) => {
        if (!isoDate(date.date_iso) || !week1Monday) return;
        const week = calendarWeek(date.date_iso, week1Monday);
        const entry = {
            date: date.date_iso,
            label: date.event,
            week,
            weight: null,
        };
        const cat = matchCategory(date.event, cats, used);
        if (cat) {
            used.add(cat.name);
            entry.weight = cat.weight;
            entry.cat = cat.name;
            const kind = /exam/i.test(cat.name) ? 'exam' : 'paper';
            items.push({
                cat: cat.name,
                label: cat.name,
                weight: cat.weight,
                week,
                date: date.date_iso,
                kind,
            });
        }
        dated.push(entry);
    });

    const placed = {};
    items.forEach((item) => {
        placed[item.cat] = (placed[item.cat] || 0) + item.weight;
    });

    topics.forEach((topic, topicIndex) => {
        const week = weekNumber(topic.week_or_date);
        if (!week || isBreakTopic(topic)) return;
        const seenBreak = topics.slice(0, topicIndex).some(isBreakTopic);
        let calendar = week + offset;
        if (seenBreak && breakWeek && week + offset >= breakWeek) calendar += 1;
        (topic.readings_or_tasks || []).forEach((task) => {
            const cat = taskCategory(task, cats);
            if (!cat || !cat.count) return;
            const each = roundTo(cat.weight / cat.count, 3);
            if ((placed[cat.name] || 0) + each > cat.weight + 0.05) return;
            placed[cat.name] = (placed[cat.name] || 0) + each;
            items.push({
                cat: cat.name,
                label: String(task).trim(),
                weight: each,
                week: calendar,
                date: null,
                kind: 'weekly',
                dayKnown: false,
            });
        });
    });

    const undated = cats
        .filter((cat) => cat.weight != null && cat.weight - (placed[cat.name] || 0) > 0.05)
        .map((cat) => ({
            cat: cat.name,
            weight: roundTo(cat.weight - (placed[cat.name] || 0), 2),
            count: cat.count,
            drop: cat.drop,
        }));

    let maxWeek = Math.max(1, breakWeek || 1);
    items.forEach((item) => {
        if (item.week > maxWeek) maxWeek = item.week;
    });
    dated.forEach((item) => {
        if (item.week > maxWeek) maxWeek = item.week;
    });

    return {
        index,
        code: shortCode(syllabus.course_code),
        fullCode: syllabus.course_code || 'Course',
        title: syllabus.course_title || '',
        term: [syllabus.semester_season, syllabus.semester_year].filter(Boolean).join(' '),
        hours: syllabus.expected_hours_per_week || '',
        scheme: syllabus.grading_scheme || '',
        cats,
        cutoffs: (syllabus.grade_cutoffs || [])
            .filter((cutoff) => cutoff.min_percent != null)
            .map((cutoff) => ({ l: cutoff.letter_grade, min: cutoff.min_percent })),
        dated: dated.sort((a, b) => a.date.localeCompare(b.date)),
        items,
        undated,
        maxWeek,
        staff: syllabus.staff || [],
        sessions: (syllabus.class_sessions || []).map((session) => ({
            day: session.day_of_week,
            start: session.start_time_24h,
            end: session.end_time_24h,
            type: session.type,
        })),
        rules: summarizeRules(syllabus, cats),
        _weeklyWeights: items,
    };
}

function buildWeeks(anchor, maxWeek, breakInfo) {
    return Array.from({ length: maxWeek }, (_, index) => {
        const n = index + 1;
        const mon = anchor.monday ? addDays(anchor.monday, 7 * index) : null;
        return {
            n,
            mon,
            label: mon ? labelOf(mon) : `Week ${n}`,
            brk: breakInfo?.week === n,
        };
    });
}

export function footnote(term, { phone = false } = {}) {
    const week1 = term.weeks[0]?.label;
    const weekInferred = Boolean(term.anchor?.inferred && week1);
    const breakInferred = Boolean(term.breakInfo?.inferred);
    if (phone) {
        if (weekInferred && breakInferred) return 'Week 1 and the break are inferred from the schedules.';
        if (weekInferred) return `Week 1 (${week1}) is inferred from the schedules.`;
        if (breakInferred) return 'The break week is inferred from the schedules.';
        return week1 ? `Week 1 is ${week1}.` : 'No Monday could be read from these syllabi.';
    }
    const parts = ['Weeks start Monday.'];
    if (weekInferred && breakInferred) {
        parts.push(`Week 1 = ${week1} and the break week are inferred from the schedules.`);
    } else if (weekInferred) {
        parts.push(`Week 1 = ${week1} is inferred from the schedules.`);
    } else if (week1 && term.anchor?.monday) {
        parts.push(`Week 1 = ${week1}.`);
    } else if (!term.anchor?.monday) {
        parts.push('A Monday date could not be inferred, so the rows stay numbered.');
    }
    if (breakInferred && !weekInferred) parts.push('The break week is inferred from the schedules.');
    parts.push('Weekly homework sits in the week it’s listed; the day isn’t given.');
    return parts.join(' ');
}

export function meetingLine(course) {
    const days = [...new Set((course.sessions || []).map((session) => session.day?.slice(0, 3)).filter(Boolean))];
    const times = [...new Set((course.sessions || []).map((session) => (
        session.start && session.end ? `${formatTime(session.start)}–${formatTime(session.end)}` : null
    )).filter(Boolean))];
    const hours = (course.hours || '').replace(/\.$/, '');
    const when = [days.join(' & '), times.join(' or ')].filter(Boolean).join(' · ');
    return [when, hours].filter(Boolean).join(' · ');
}

function formatTime(time) {
    const [hourRaw, minuteRaw] = time.split(':').map(Number);
    const suffix = hourRaw >= 12 ? 'pm' : 'am';
    const hour = hourRaw % 12 || 12;
    return minuteRaw ? `${hour}:${String(minuteRaw).padStart(2, '0')}${suffix}` : `${hour}${suffix}`;
}

export function buildTerm(syllabi) {
    const list = (syllabi || []).filter(Boolean);
    const anchor = inferAnchor(list);
    const breakInfo = findBreak(list, anchor.monday);
    const drafts = list.map((syllabus, index) => buildCourse(syllabus, index, anchor.monday, breakInfo?.week || null));
    const maxWeek = drafts.reduce((max, course) => Math.max(max, course.maxWeek), breakInfo?.week || 1);
    const weeks = buildWeeks(anchor, Math.max(maxWeek, 1), breakInfo);
    const courses = drafts.map((course) => {
        const weekly = Array(weeks.length).fill(0);
        course._weeklyWeights.forEach((item) => {
            if (item.week >= 1 && item.week <= weeks.length && item.weight) {
                weekly[item.week - 1] += item.weight;
            }
        });
        return {
            ...course,
            weekly: weekly.map((value) => roundTo(value, 2)),
            _weeklyWeights: undefined,
        };
    });
    const totalPoints = roundTo(courses.reduce((sum, course) => (
        sum + course.cats.reduce((inner, cat) => inner + (cat.weight || 0), 0)
    ), 0), 0);
    return {
        weeks,
        courses,
        anchor,
        breakInfo,
        totalPoints,
        oneCourse: courses.length < 2,
    };
}

export function orderCourses(courses, selectedIndex) {
    const selected = courses.find((course) => course.index === selectedIndex) || courses[0];
    if (!selected) return courses;
    return [selected, ...courses.filter((course) => course.index !== selected.index)];
}
