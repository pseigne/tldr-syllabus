import assert from 'node:assert/strict';
import test from 'node:test';
import { computeWhatIf, cutoffRows, gradeParts, letterFor, roundUpTenth } from './grades.js';

const cs571Makeup = [
    { assignment_category: 'Homework', count: 12, drop_lowest: 0, total_points: 34, weight_percentage: 34 },
    { assignment_category: 'In-Class Activities', count: 11, drop_lowest: 1, total_points: 10, weight_percentage: 10 },
    { assignment_category: 'Web Project', count: 1, drop_lowest: 0, total_points: 10, weight_percentage: 10 },
    { assignment_category: 'Midterm Exam', count: 1, drop_lowest: 0, total_points: 20, weight_percentage: 20 },
    { assignment_category: 'Final Exam', count: 1, drop_lowest: 0, total_points: 25, weight_percentage: 25 },
    { assignment_category: 'Attendance', count: 1, drop_lowest: 0, total_points: 1, weight_percentage: 1 },
];

const cs571Cutoffs = [
    { letter_grade: 'A', max_percent: 100, min_percent: 94 },
    { letter_grade: 'AB', max_percent: 94, min_percent: 88 },
    { letter_grade: 'B', max_percent: 88, min_percent: 82 },
    { letter_grade: 'BC', max_percent: 82, min_percent: 76 },
    { letter_grade: 'C', max_percent: 76, min_percent: 70 },
    { letter_grade: 'D', max_percent: 70, min_percent: 60 },
    { letter_grade: 'F', max_percent: 60, min_percent: 0 },
];

test('a lone category with a missing weight stays listed and unscored', () => {
    const parts = gradeParts([
        { assignment_category: 'Paper', weight_percentage: null, weight_stated: false, total_points: null },
    ]);
    assert.equal(parts.length, 1);
    assert.equal(parts[0].title, 'Paper');
    assert.equal(parts[0].weight, null);
    assert.equal(parts[0].weightMissing, true);
    const result = computeWhatIf(parts, { 0: '90' }, []);
    assert.equal(result.partCount, 0);
    assert.equal(result.current, null);
});

test('blank scores are excluded and null weights stay missing', () => {
    const parts = gradeParts([
        { assignment_category: 'Homework', weight_percentage: null, total_points: null },
        { assignment_category: 'Exam', weight_percentage: 40, total_points: null },
    ]);
    assert.equal(parts[0].weight, null);
    assert.equal(parts[0].weightMissing, true);
    assert.equal(parts[1].weight, 40);
    const result = computeWhatIf(parts, { 0: '', 1: '' }, []);
    assert.equal(result.current, null);
    assert.equal(result.contribution, 0);
});

test('CS571 what-if matches the spec check', () => {
    const parts = gradeParts(cs571Makeup);
    const result = computeWhatIf(parts, { 0: '90', 1: '90', 2: '90', 3: '90.7', 4: '', 5: '' }, cs571Cutoffs);
    assert.equal(result.enteredCount, 4);
    assert.equal(Math.round(result.enteredWeight), 74);
    assert.equal(result.contribution.toFixed(2), '66.74');
    assert.equal(result.current.toFixed(1), '90.2');
    assert.equal(result.currentLetter, 'AB');
    assert.equal(result.min.toFixed(1), '66.7');
    assert.equal(result.max.toFixed(1), '92.7');
    const final = result.neededOn(4, 88);
    const mid = result.neededOn(4, 82);
    const top = result.neededOn(4, 94);
    assert.equal(roundUpTenth(final.score), 81.1);
    assert.equal(final.assumptions.length, 1);
    assert.equal(roundUpTenth(mid.score), 57.1);
    assert.ok(top.score > 100);
});

test('letter scale keeps written gaps and does not invent a max', () => {
    const cutoffs = [
        { letter_grade: 'A', min_percent: 93, max_percent: 100 },
        { letter_grade: 'AB', min_percent: 88, max_percent: 92 },
        { letter_grade: 'F', min_percent: 0, max_percent: 64 },
    ];
    assert.equal(letterFor(92.5, cutoffs), null);
    assert.equal(letterFor(92, cutoffs), 'AB');
    assert.equal(letterFor(93, cutoffs), 'A');
    const rows = cutoffRows(cutoffs);
    assert.match(rows.find((row) => row.letter === 'AB').range, /88 to 92/);
    assert.ok(rows.find((row) => row.letter === 'AB').gapAbove);
});
