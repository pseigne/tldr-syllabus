import assert from 'node:assert/strict';
import test from 'node:test';
import { buildTerm, fractionForDate, weekContaining } from './weeks.js';
import { migrateSyllabus } from './schema.js';

test('week dates are estimated from the midterm anchor', () => {
    const course = migrateSyllabus({
        course_code: 'CS571',
        course_title: 'Building User Interfaces',
        semester_season: 'Spring',
        semester_year: 2026,
        important_dates: [{ event: 'Midterm Exam', date_iso: '2026-03-12', is_deadline: true }],
        schedule_of_topics: [
            { week_or_date: 'Week 8', topic_name: 'Web Dev 5 & Midterm Exam' },
            { week_or_date: 'Week 11', topic_name: 'Spring Break' },
            { week_or_date: 'Week 15', topic_name: 'Final Exam' },
        ],
    });
    const term = buildTerm(course);
    const week7 = term.rows[6];
    assert.equal(week7.estimated, true);
    assert.equal(week7.monday.getFullYear(), 2026);
    assert.equal(week7.monday.getMonth(), 2);
    assert.equal(week7.monday.getDate(), 2);
    assert.equal(week7.sunday.getDate(), 8);
    assert.equal(weekContaining(term, new Date(2026, 2, 2)), 7);
    assert.equal(fractionForDate(term, new Date(2026, 2, 2)).toFixed(2), '0.40');
    assert.equal(course.schema_version, 2);
    assert.equal(course.important_dates[0].source.confidence, 'inferred');
    assert.equal(course.important_dates[0].source.page, null);
    assert.equal(course.is_demo, true);
});

test('v1 storage does not pretend quotes were stated', () => {
    const course = migrateSyllabus({
        course_code: 'HIST 101',
        course_title: 'Uploaded',
        grade_makeup: [{ assignment_category: 'Exam', weight_percentage: null }],
        policies: [{ policy_name: 'Late', summary: 'None' }],
    });
    assert.equal(course.schema_version, 2);
    assert.equal(course.is_demo, false);
    assert.equal(course.grade_makeup[0].weight_stated, false);
    assert.equal(course.policies[0].source.confidence, 'inferred');
    assert.equal(course.uploaded_pdf_data_url, undefined);
});
