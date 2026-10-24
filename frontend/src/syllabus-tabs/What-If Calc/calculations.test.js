import test from 'node:test';
import assert from 'node:assert/strict';
import { getNumber, getAssignmentRows, getLetterGrade, getDefaultScores } from './calculations.js';
test('missing scores are not zero and defaults do not invent perfect scores', () => {
    for (const value of [null, undefined, '', ' ', Infinity, 'NA']) assert.equal(getNumber(value), null);
    assert.equal(getNumber('0'), 0);
    assert.deepEqual(getDefaultScores([{}, {}]), { 0: '', 1: '' });
});
test('point-only grades use their points when weights are absent', () => {
    assert.deepEqual(getAssignmentRows([{assignment_category: 'Labs', total_points: 400, weight_percentage: null}, {assignment_category: 'Final', total_points: 600, weight_percentage: null}]).map(row => row.weight), [40, 60]);
});
test('letters use the supplied boundaries, including missing upper bounds', () => {
    const scale = [{letter_grade:'B+',min_percent:87,max_percent:null},{letter_grade:'A-',min_percent:90,max_percent:null}];
    assert.equal(getLetterGrade(91, scale), 'A-');
    assert.equal(getLetterGrade(88, scale), 'B+');
    assert.equal(getLetterGrade(80, scale), null);
});
