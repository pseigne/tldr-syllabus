import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { buildTerm, footnote } from './buildTerm.js';
import { collisions, heroHeadline, heroSub } from './collisions.js';
import { cellLabel, weekSpanTitle } from './format.js';
import { desktopGrid, layoutCallouts, placePopover } from './layout.js';
import { PALETTE, cellFill, cellTextColor, contrastRatio, luminance, ramp } from './palette.js';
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
    assert.equal(midterms.annotation, 'Three midterms in three days, Mar 10\u201312');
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
    assert.equal(heroHeadline(term), 'The week of Apr 27 holds 25% of this grade');
    assert.match(heroSub(term, term.courses[0]), /% of grade due each week/);
    assert.match(heroSub(term, term.courses[0]), /Add another syllabus/);
    assert.equal(cellLabel(25), '25');
    assert.equal(cellLabel(3.74), '3.7');
    assert.equal(cellLabel(20).includes('%'), false);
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

test('week titles use an en dash and name the second month when the week crosses one', () => {
    assert.equal(weekSpanTitle('2026-03-09'), 'Week of Mar 9 \u2013 15');
    assert.equal(weekSpanTitle('2026-03-30'), 'Week of Mar 30 \u2013 Apr 5');
});

function boxesOverlap(a, b) {
    return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

test('callouts sit on their own columns, clear the week labels, and share a line only when they fit', () => {
    const term = buildTerm([cs571, econ, english]);
    const found = collisions(term);
    const grid = desktopGrid({ width: 1060, weekCount: term.weeks.length });
    const labels = found.map((entry) => ({
        id: entry.week.label,
        text: entry.annotation,
        columnLeft: grid.xAt(entry.week.n - 1),
        columnRight: grid.xAt(entry.week.n - 1) + grid.cw,
    }));
    const layout = layoutCallouts({ labels, boundsWidth: grid.svgWidth });
    const mar = layout.placements.find((placement) => placement.id === 'Mar 9');
    const finals = layout.placements.find((placement) => placement.id === 'Apr 27');
    const marLabel = labels.find((label) => label.id === 'Mar 9');
    const finalsLabel = labels.find((label) => label.id === 'Apr 27');
    assert.equal(layout.lineCount, 1);
    assert.equal(mar.y, finals.y);
    assert.equal(mar.anchor, 'start');
    assert.equal(mar.x, marLabel.columnLeft);
    assert.equal(finals.anchor, 'start');
    assert.equal(finals.x, finalsLabel.columnLeft);
    layout.placements.forEach((placement, index) => {
        layout.placements.slice(index + 1).forEach((other) => {
            assert.equal(boxesOverlap(placement, other), false);
        });
        assert.ok(layout.weekLabelTop - placement.bottom >= 12);
    });

    const apart = layoutCallouts({
        labels: [
            { id: 'a', text: 'Quiz', columnLeft: 80, columnRight: 130 },
            { id: 'b', text: 'Paper', columnLeft: 520, columnRight: 570 },
        ],
        boundsWidth: 900,
    });
    assert.equal(apart.lineCount, 1);
    assert.equal(apart.placements[0].y, apart.placements[1].y);

    const crowded = layoutCallouts({
        labels: [
            { id: 'left', text: 'A long note that runs across the middle of the chart', columnLeft: 80, columnRight: 140 },
            { id: 'right', text: 'Another long note that also runs across', columnLeft: 300, columnRight: 360 },
        ],
        boundsWidth: 640,
    });
    const leftCallout = crowded.placements.find((placement) => placement.id === 'left');
    const rightCallout = crowded.placements.find((placement) => placement.id === 'right');
    assert.ok(crowded.lineCount >= 2);
    assert.ok(leftCallout.y < rightCallout.y);
    assert.equal(boxesOverlap(leftCallout, rightCallout), false);

    const empty = layoutCallouts({ labels: [], boundsWidth: 900 });
    assert.equal(empty.lineCount, 0);
    assert.ok(empty.cellTop < 40);
});

test('the desktop popover sits below the grid and flips at the right edge', () => {
    const cells = [
        { left: 400, top: 90, right: 452, bottom: 144 },
        { left: 400, top: 150, right: 452, bottom: 188 },
    ];
    const ring = { left: 398, top: 78, right: 454, bottom: 194 };
    const gridBottom = 250;
    const mid = placePopover({
        columnLeft: 400,
        columnRight: 452,
        rowTop: 90,
        rowBottom: 144,
        gridBottom,
        boxWidth: 1060,
        popWidth: 340,
        popHeight: 210,
    });
    const midBox = { left: mid.left, top: mid.top, right: mid.left + mid.width, bottom: mid.top + mid.height };
    assert.equal(mid.flipped, false);
    assert.equal(mid.left, 400);
    assert.equal(mid.width, 340);
    assert.ok(mid.top >= gridBottom);
    [...cells, ring].forEach((obstacle) => {
        assert.equal(boxesOverlap(midBox, obstacle), false);
    });

    const edgeCells = [
        { left: 900, top: 90, right: 960, bottom: 144 },
        { left: 900, top: 150, right: 960, bottom: 188 },
    ];
    const edgeRing = { left: 898, top: 78, right: 962, bottom: 194 };
    const edge = placePopover({
        columnLeft: 900,
        columnRight: 960,
        rowTop: 90,
        rowBottom: 144,
        gridBottom,
        boxWidth: 1060,
        popWidth: 340,
        popHeight: 210,
    });
    const edgeBox = { left: edge.left, top: edge.top, right: edge.left + edge.width, bottom: edge.top + edge.height };
    assert.equal(edge.flipped, true);
    assert.equal(edge.left, 960 - 340);
    assert.ok(edge.top >= gridBottom);
    [...edgeCells, edgeRing].forEach((obstacle) => {
        assert.equal(boxesOverlap(edgeBox, obstacle), false);
    });

    const phone = placePopover({
        columnLeft: 20,
        columnRight: 300,
        rowTop: 500,
        rowBottom: 534,
        boxWidth: 360,
        boxHeight: 640,
        popWidth: 340,
        popHeight: 200,
        phone: true,
    });
    const covers = phone.top < 534 && phone.top + phone.height > 500;
    assert.equal(covers, false);
});

test('every labeled ramp step keeps its text at 4.5:1 in both modes', () => {
    const samples = [2, 2.83, 3.7, 3.74, ...Array.from({ length: 29 }, (_, index) => index + 2)];
    ['light', 'dark'].forEach((mode) => {
        const palette = PALETTE[mode];
        samples.forEach((value) => {
            const fill = cellFill(value, palette);
            const text = cellTextColor(value, palette);
            const ratio = contrastRatio(fill, text);
            assert.ok(ratio >= 4.5, `${mode} ${value} contrast ${ratio.toFixed(2)}`);
        });
        assert.ok(contrastRatio(palette.ink2, palette.bg) >= 4.5);
        assert.ok(contrastRatio(palette.acc, palette.bg) >= 4.5);
    });
    const dark = PALETTE.dark;
    assert.ok(contrastRatio(ramp(3.7, dark), dark.ink2) < 4.5);
    assert.ok(luminance(cellFill(3.7, dark)) < luminance(ramp(3.7, dark)));
    assert.ok(contrastRatio(cellFill(3.7, dark), cellTextColor(3.7, dark)) >= 4.5);
});

test('the example what-if for CS571 is 83% on the final for an AB', () => {
    const term = buildTerm([cs571]);
    const need = finalNeed(term.courses[0]);
    assert.equal(need.sentence, '83% on the final for an AB');
});
