import assert from 'node:assert/strict';
import test from 'node:test';
import { formatRange, sentenceCase, sentenceEvent, shortCode } from './format.js';

test('ranges print both months when they differ', () => {
    assert.equal(formatRange(new Date(2026, 0, 26), new Date(2026, 1, 1)), 'Jan 26–Feb 1');
    assert.equal(formatRange(new Date(2026, 1, 23), new Date(2026, 2, 1)), 'Feb 23–Mar 1');
    assert.equal(formatRange(new Date(2026, 3, 27), new Date(2026, 4, 3)), 'Apr 27–May 3');
    assert.equal(formatRange(new Date(2026, 0, 19), new Date(2026, 0, 25)), 'Jan 19–25');
});

test('sentence case is applied at display time', () => {
    assert.equal(sentenceCase('Web Project Proposal'), 'Web project proposal');
    assert.equal(sentenceCase('In-Class Activities'), 'In-class activities');
    assert.equal(sentenceCase('Midterm Exam'), 'Midterm exam');
    assert.equal(sentenceCase('Final Exam'), 'Final exam');
    assert.equal(sentenceCase('Web Project'), 'Web project');
    assert.equal(sentenceCase('Late Work'), 'Late work');
    assert.equal(sentenceCase('Academic Integrity'), 'Academic integrity');
    assert.equal(sentenceCase('HW6 and ICA F'), 'HW6 and ICA F');
    assert.equal(sentenceCase('JavaScript and React.dev'), 'JavaScript and React.dev');
    assert.equal(sentenceEvent('Web Project Proposal Due'), 'Web project proposal');
    assert.equal(sentenceCase('Web Project Proposal Due'), 'Web project proposal due');
});

test('short course codes drop the department string', () => {
    assert.equal(shortCode('English/History/Religious Studies 360'), 'ENGL 360');
    assert.equal(shortCode('CS571'), 'CS571');
    assert.equal(shortCode('ECON 695'), 'ECON 695');
});
