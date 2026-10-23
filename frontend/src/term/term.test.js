import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { buildTerm, footnote } from './buildTerm.js';
import { collisions, heroHeadline, heroSub } from './collisions.js';
import { finalNeed } from './whatIf.js';

function load(name) {
    return JSON.parse(readFileSync(new URL(`../assets/tests/${name}.json`, import.meta.url)));
}

const cs571 = load('cs571');
const econ = load('econ');
const english = load('english');

function close(actual, expected, label) {
    expected.forEach((value, index) => {
        assert.ok(Math.abs(actual[index] - value) < 0.03, `${label} week ${index + 1}: ${actual[index]} vs ${value}`);
    });
}

test('three demo courses reproduce the week grid, including inferred Mondays', () => {
    const term = buildTerm([cs571, econ, english]);
    assert.equal(term.anchor.inferred, true);
    assert.equal(term.anchor.monday, '2026-01-19');
    assert.equal(term.weeks[0].label, 'Jan 19');
    assert.equal(term.breakInfo.inferred, true);
    assert.equal(term.breakInfo.week, 11);
    assert.equal(term.weeks[10].brk, true);
    assert.equal(term.weeks[10].label, 'Mar 30');
    assert.equal(term.courses.map((course) => course.code).join(','), 'CS571,ECON 695,ENGL 360');
    close(term.courses[0].weekly, [3.74, 2.83, 3.74, 3.74, 3.74, 3.74, 3.74, 20, 3.74, 3.74, 0, 3.74, 3.74, 3.74, 25, 0], 'CS571');
    close(term.courses[1].weekly, [0, 0, 0, 0, 0, 0, 0, 15, 0, 0, 0, 0, 0, 0, 30, 0], 'ECON');
    close(term.courses[2].weekly, [0, 0, 0, 0, 15, 0, 0, 20, 0, 0, 0, 0, 20, 0, 0, 25], 'ENGL');
    assert.match(footnote(term), /Week 1 = Jan 19 and the break week are inferred/);
    assert.match(footnote(term, { phone: true }), /Week 1 and the break are inferred/);
});

test('collision callouts are written from the real exam dates', () => {
    const term = buildTerm([cs571, econ, english]);
    const found = collisions(term);
    const midterms = found.find((entry) => entry.week.label === 'Mar 9');
    const finals = found.find((entry) => entry.annotation.includes('final'));
    assert.ok(midterms);
    assert.equal(midterms.annotation, 'Three midterms: Tue, Mar 10 (ECON 695, ENGL 360) and Thu, Mar 12 (CS571)');
    assert.equal(midterms.headline, 'The week of Mar 9 holds three midterms in three days');
    assert.equal(midterms.phone, '↑ Three midterms in three days');
    assert.ok(finals);
    assert.equal(finals.annotation, 'Two finals on Sun, May 3');
    assert.equal(finals.week.mon, '2026-04-27');
    assert.equal(heroHeadline(term), midterms.headline);
});

test('undated weight stays in the no-date column and is never spread across weeks', () => {
    const term = buildTerm([cs571, econ, english]);
    const econCourse = term.courses[1];
    const undated = econCourse.undated.reduce((sum, item) => sum + item.weight, 0);
    assert.equal(Math.round(undated), 55);
    assert.deepEqual(econCourse.undated.map((item) => item.cat).sort(), ['Challenge problems', 'Data analysis project', 'In-class exercises']);
    assert.equal(econCourse.weekly.filter((value) => value > 0).length, 2);
    assert.ok(!econCourse.items.some((item) => /challenge|exercise|project/i.test(item.cat)));
    const econTotal = econCourse.weekly.reduce((sum, value) => sum + value, 0) + undated;
    assert.ok(Math.abs(econTotal - 100) < 0.2);

    const cs = term.courses[0];
    assert.equal(Math.round(cs.undated.reduce((sum, item) => sum + item.weight, 0)), 11);
    assert.ok(!cs.items.some((item) => item.cat === 'Web project' || item.cat === 'Attendance'));
    const dated = cs.weekly.reduce((sum, value) => sum + value, 0);
    assert.ok(Math.abs(dated - 89) < 0.2, `dated weight ${dated} should leave the undated 11% out`);
});

test('one uploaded course is a single row and asks for another', () => {
    const term = buildTerm([cs571]);
    assert.equal(term.courses.length, 1);
    assert.equal(term.oneCourse, true);
    assert.equal(collisions(term).length, 0);
    assert.match(heroHeadline(term), /week of Apr 27/);
    assert.match(heroSub(term, term.courses[0]), /Add another syllabus/);
    assert.match(footnote(term), /inferred/);
    assert.equal(term.anchor.monday, '2026-01-19');
});

test('a written schedule date is not labelled as inferred', () => {
    const term = buildTerm([{
        course_code: 'HIST 200',
        course_title: 'A survey',
        semester_season: 'Fall',
        semester_year: 2026,
        grade_makeup: [{ assignment_category: 'Essay', weight_percentage: 100, count: 1, drop_lowest: 0 }],
        grade_cutoffs: [],
        important_dates: [],
        schedule_of_topics: [{ week_or_date: '2026-09-08', topic_name: 'First meeting', readings_or_tasks: [] }],
        policies: [],
        staff: [],
        class_sessions: [],
        resources: [],
    }]);
    assert.equal(term.anchor.inferred, false);
    assert.equal(term.anchor.monday, '2026-09-07');
    assert.equal(term.weeks[0].label, 'Sep 7');
    assert.doesNotMatch(footnote(term), /inferred/);
    assert.equal(term.courses[0].weekly.every((value) => value === 0), true);
    assert.equal(term.courses[0].undated[0].weight, 100);
});

test('the example what-if for CS571 is 83% on the final for an AB', () => {
    const term = buildTerm([cs571]);
    const need = finalNeed(term.courses[0]);
    assert.equal(need.sentence, '83% on the final for an AB');
});
