import { spell } from './format.js';

export const EXAMPLE_SCORES = {
    Homework: 92,
    'In-class activities': 100,
    'Web project': 88,
    'Midterm exam': 81,
    Attendance: 100,
};

export function finalNeed(course, overrides = {}) {
    if (!course) return null;
    const finalCat = course.cats.find((cat) => /final/i.test(cat.name) && cat.weight);
    if (!finalCat || !course.cutoffs?.length) return null;

    const rest = course.cats.reduce((sum, cat) => {
        if (cat === finalCat || !cat.weight) return sum;
        const raw = overrides[cat.name];
        const score = raw === '' || raw == null ? (EXAMPLE_SCORES[cat.name] ?? 85) : Number(raw);
        if (Number.isNaN(score)) return sum;
        return sum + (cat.weight * score) / 100;
    }, 0);

    const reachable = [...course.cutoffs]
        .filter((cutoff) => cutoff.min > 0)
        .sort((a, b) => b.min - a.min)
        .map((cutoff) => ({ letter: cutoff.l, need: ((cutoff.min - rest) / finalCat.weight) * 100 }))
        .filter((option) => option.need <= 100);

    if (!reachable.length) return null;
    const best = reachable[0];
    const percent = Math.max(0, Math.ceil(best.need - 1e-9));
    const article = /^A/i.test(best.letter) ? 'an' : 'a';
    return {
        percent,
        letter: best.letter,
        article,
        sentence: `${percent}% on the final for ${article} ${best.letter}`,
    };
}

export function examNote(courses) {
    if (!courses.length) return '';
    const shares = courses.map((course) => Math.round(
        course.cats
            .filter((cat) => /exam/i.test(cat.name))
            .reduce((sum, cat) => sum + (cat.weight || 0), 0),
    ));
    if (shares.every((share) => share === shares[0])) {
        if (courses.length === 1) return `${shares[0]}% of this grade is exams.`;
        return `All ${spell(courses.length)} put ${shares[0]}% on exams.`;
    }
    return `${courses.map((course, index) => `${course.code} ${shares[index]}%`).join(', ')} on exams.`;
}
