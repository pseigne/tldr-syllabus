/** Honest grade math. Empty scores are not zero, and a missing weight is not 0%. */

import { sentenceCase } from './format.js';

export function numberOrNull(value) {
    if (value === null || value === undefined || value === '') return null;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
}

function trimNum(value) {
    const rounded = Math.round(value * 10) / 10;
    return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

export function gradeParts(gradeMakeup) {
    const items = Array.isArray(gradeMakeup) ? gradeMakeup : [];
    const explicit = items.some((item) => numberOrNull(item?.weight_percentage) !== null);
    const pointValues = items.map((item) => numberOrNull(item?.total_points));
    const pointsTotal = pointValues.reduce((sum, value) => sum + (value ?? 0), 0);

    return items.map((item, index) => {
        const statedWeight = numberOrNull(item?.weight_percentage);
        let weight = null;
        if (statedWeight !== null) {
            weight = statedWeight;
        } else if (!explicit && pointValues[index] !== null && pointsTotal > 0) {
            weight = (pointValues[index] / pointsTotal) * 100;
        }
        return {
            index,
            id: `${item?.assignment_category ?? 'part'}-${index}`,
            title: sentenceCase(item?.assignment_category ?? 'Assignment'),
            count: numberOrNull(item?.count),
            drops: numberOrNull(item?.drop_lowest) ?? 0,
            weight,
            weightMissing: weight === null,
            points: pointValues[index],
            source: item?.source ?? null,
        };
    });
}

export function weightsSummary(parts) {
    const listed = parts.filter((part) => part.weight !== null);
    const total = listed.reduce((sum, part) => sum + part.weight, 0);
    return {
        total: listed.length ? Math.round(total * 10) / 10 : null,
        ok: listed.length > 0 && Math.abs(total - 100) <= 0.5,
        missing: parts.some((part) => part.weightMissing),
    };
}

export function sortedCutoffs(cutoffs) {
    return (Array.isArray(cutoffs) ? cutoffs : [])
        .map((cutoff) => ({
            letter: cutoff.letter_grade,
            min: numberOrNull(cutoff.min_percent),
            max: numberOrNull(cutoff.max_percent),
            source: cutoff.source ?? null,
        }))
        .filter((cutoff) => cutoff.letter && cutoff.min !== null)
        .sort((a, b) => b.min - a.min);
}

/** Letter as written. A stated max is a real ceiling; gaps between max and the next min match nothing. */
export function letterFor(percent, cutoffs) {
    if (percent === null || percent === undefined || Number.isNaN(percent)) return null;
    const usable = sortedCutoffs(cutoffs);
    for (let index = 0; index < usable.length; index += 1) {
        const cutoff = usable[index];
        const higher = usable[index - 1] ?? null;
        if (percent + 1e-9 < cutoff.min) continue;
        if (cutoff.max === null) return cutoff.letter;
        const sharesBoundary = higher && Math.abs(cutoff.max - higher.min) < 0.051;
        if (sharesBoundary) return cutoff.letter;
        if (percent <= cutoff.max + 1e-9) return cutoff.letter;
        if (higher && percent + 1e-9 < higher.min) return null;
    }
    return null;
}

export function cutoffRows(cutoffs) {
    const usable = sortedCutoffs(cutoffs);
    return usable.map((cutoff, index) => {
        const higher = usable[index - 1] ?? null;
        const gapAbove = cutoff.max !== null && higher && cutoff.max + 0.051 < higher.min
            ? { from: cutoff.max, to: higher.min }
            : null;
        let range;
        let short;
        if (!higher) {
            range = `${trimNum(cutoff.min)} and up`;
            short = `${trimNum(cutoff.min)}+`;
        } else if (gapAbove) {
            range = `${trimNum(cutoff.min)} to ${trimNum(cutoff.max)}`;
            short = `${trimNum(cutoff.min)}+`;
        } else if (cutoff.min <= 0) {
            range = `under ${trimNum(higher.min)}`;
            short = `<${trimNum(higher.min)}`;
        } else {
            range = `${trimNum(cutoff.min)} to under ${trimNum(higher.min)}`;
            short = `${trimNum(cutoff.min)}+`;
        }
        return { ...cutoff, range, short, gapAbove };
    });
}

export function roundUpTenth(value) {
    if (!Number.isFinite(value)) return null;
    return Math.ceil(value * 10 - 1e-9) / 10;
}

export function formatTenth(value) {
    if (!Number.isFinite(value)) return '';
    return (Math.round(value * 10) / 10).toFixed(1);
}

/** Accept 0–100 with at most one decimal while the user is typing. Empty is not graded. */
export function sanitizeScore(value) {
    const text = String(value ?? '');
    if (text === '') return '';
    if (!/^\d{0,3}(\.\d?)?$/.test(text)) return null;
    if (text === '.') return null;
    const numeric = Number(text);
    if (text.endsWith('.')) {
        if (numeric > 100) return null;
        return text;
    }
    if (!Number.isFinite(numeric) || numeric > 100) return null;
    return text;
}

export function parseScore(raw) {
    if (raw === null || raw === undefined) return null;
    const text = String(raw).trim();
    if (!text || text === '.') return null;
    const value = Number(text);
    if (!Number.isFinite(value) || value < 0 || value > 100) return null;
    return value;
}

function isAttendance(part) {
    return /attend/i.test(part.title || '');
}

export function computeWhatIf(parts, scores, cutoffs) {
    const rows = parts.map((part) => {
        const raw = scores?.[part.index] ?? scores?.[String(part.index)] ?? '';
        const text = raw === null || raw === undefined ? '' : String(raw);
        const score = parseScore(text);
        return { ...part, raw: text, entered: score !== null, score };
    });
    const counted = rows.filter((row) => row.weight !== null);
    const entered = counted.filter((row) => row.entered);
    const blanks = counted.filter((row) => !row.entered);
    const enteredWeight = entered.reduce((sum, row) => sum + row.weight, 0);
    const contribution = entered.reduce((sum, row) => sum + (row.score * row.weight) / 100, 0);
    const current = enteredWeight > 0
        ? entered.reduce((sum, row) => sum + row.score * row.weight, 0) / enteredWeight
        : null;
    const max = contribution + blanks.reduce((sum, row) => sum + row.weight, 0);
    const letters = cutoffRows(cutoffs);
    const largestBlank = [...blanks].sort((a, b) => b.weight - a.weight)[0] ?? null;

    function assumedScore(row, targetIndex) {
        if (row.index === targetIndex) return 0;
        if (row.entered) return row.score;
        if (isAttendance(row)) return 100;
        return 0;
    }

    function neededOn(partIndex, targetMin) {
        const part = rows.find((row) => row.index === partIndex);
        if (!part || part.weight === null || part.weight <= 0 || targetMin === null) return null;
        let other = 0;
        const assumptions = [];
        for (const row of rows) {
            if (row.index === partIndex || row.weight === null) continue;
            const assumed = assumedScore(row, partIndex);
            other += (assumed * row.weight) / 100;
            if (!row.entered && isAttendance(row)) {
                assumptions.push(row);
            }
        }
        return {
            score: (targetMin - other) / (part.weight / 100),
            assumptions,
        };
    }

    return {
        rows,
        enteredCount: entered.length,
        partCount: counted.length,
        enteredWeight,
        totalWeight: counted.reduce((sum, row) => sum + row.weight, 0),
        contribution,
        current,
        currentLetter: current === null ? null : letterFor(current, cutoffs),
        min: contribution,
        max,
        letters,
        largestBlank,
        neededOn,
        empty: entered.length === 0,
    };
}

export function partShortName(title) {
    if (/final/i.test(title || '')) return 'the final';
    if (/midterm/i.test(title || '')) return 'the midterm';
    return (title || 'that part').toLowerCase();
}
