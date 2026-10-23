import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useSyllabi } from '../../context/AllSyllabiContext.jsx';
import { deadlinePhrase, joinList, tasksOf, todayFor, viewCourse, weekPhrase } from '../../lib/courseView.js';
import { describeMeetings, groupSections, groupStaff, hasPlaceholderSources, joinNames, sentenceCase, sentenceEvent } from '../../lib/format.js';
import { gradeParts } from '../../lib/grades.js';
import Ruler from '../../semester/Ruler.jsx';
import { PageRef, PlaceholderFoot, Section } from '../../semester/Section.jsx';
import SetTermDates from '../../semester/SetTermDates.jsx';
import SourceSheet from '../../semester/SourceSheet.jsx';
import { usePhone, useReducedMotion } from '../../semester/useTheme.js';

function workLine(topics) {
    const tasks = topics.flatMap((topic) => tasksOf(topic)).map((task) => sentenceCase(task));
    if (!tasks.length) return 'Nothing listed for this week besides the topic.';
    return <>Work: <strong>{joinList(tasks)}</strong>. The syllabus doesn’t say which days they’re due.</>;
}

export default function Overview() {
    const phone = usePhone();
    const { courseId } = useParams();
    const { courses, updateCourse } = useSyllabi();
    const course = courses.find((item) => item.id === courseId);
    const reduced = useReducedMotion();
    const [scrub, setScrub] = useState(null);
    const [live, setLive] = useState(null);
    const [datesOpen, setDatesOpen] = useState(false);
    const [why, setWhy] = useState(false);
    const [fact, setFact] = useState(null);
    if (!course) return null;
    const today = todayFor(course);
    const view = viewCourse(course, today);
    const active = scrub || view.todayWeek || 1;
    const row = view.term.rows[active - 1];
    const weekMarks = view.marks.filter((mark) => mark.week === active);
    const breakDelight = Boolean(row?.isBreak && weekMarks.length === 0);
    const shownTopics = breakDelight ? row.topics.filter((topic) => /break/i.test(topic.topic_name || '')) : row?.topics || [];
    const duplicate = (row?.topics || []).find((topic) => !/break/i.test(topic.topic_name || ''));
    const next = view.next;
    const phrase = next ? deadlinePhrase(next, today, course.semester_year) : null;
    const staff = groupStaff(course.staff);
    const sections = groupSections(course.class_sessions);
    const section = sections[course.user?.section_index] || sections[0];
    const late = (course.policies || []).find((policy) => /late/i.test(`${policy.policy_name} ${policy.summary}`));
    const lateCount = late?.summary?.match(/(\d+)\s+late days/i)?.[1];
    const ai = (course.policies || []).find((policy) => /artificial|\bai\b/i.test(`${policy.policy_name} ${policy.summary}`));
    const parts = gradeParts(course.grade_makeup).filter((part) => part.weight !== null);
    const ranked = [...parts].sort((a, b) => b.weight - a.weight || a.index - b.index);
    const half = Math.ceil(ranked.length / 2);
    const weightTotal = parts.reduce((sum, part) => sum + part.weight, 0) || 1;
    const missing = [
        !course.user?.term_start && !course.term_start ? 'First and last day of class' : null,
        'classroom',
        !(course.staff || []).some((person) => person.officeHours) ? 'office hours' : null,
        'homework due days',
    ].filter(Boolean);
    const estimateId = 'estimate-note';
    const anchor = view.term.anchor;
    const estimate = view.term.estimated && anchor
        ? `Week dates are estimated from the ${anchor.event.toLowerCase()} on ${phraseDate(anchor.date)}; the syllabus doesn’t give a first day of class.`
        : 'The syllabus doesn’t give a first day of class.';

    const openMark = (mark) => setFact({
        title: `${sentenceEvent(mark.event)}, ${phraseDate(mark.date_iso)}`,
        text: mark.event,
        source: mark.source,
        quote: mark.source?.source_quote,
        year_stated: mark.year_stated,
        key: `date:${mark.index}`,
        date: mark.date,
        long: true,
    });

    return (
        <>
            <div className="bento">
                <section className="cd" aria-live="polite">
                    {breakDelight ? (
                        <>
                            <h1 className="h1 break-title">Spring Break</h1>
                            <div>
                                <div className="what">No deadlines. Go outside.</div>
                                <p className="when">{weekPhrase(row)}</p>
                            </div>
                        </>
                    ) : view.ended ? (
                        <h1 className="h1">This term ended {phraseDate(view.last)}.</h1>
                    ) : !next ? (
                        <h1 className="h1">No more deadlines this term.</h1>
                    ) : (
                        <>
                            <div className="big">{phrase.days >= 2 ? <Countdown days={phrase.days} reduced={reduced} /> : phrase.relative}{phrase.days >= 2 ? <small>days</small> : null}</div>
                            <div>
                                <div className="what">until the {phrase.name.toLowerCase()}</div>
                                <p className="when">{phrase.when}{next.source?.page ? <> · <PageRef source={next.source} onOpen={() => openMark(next)} /></> : null}</p>
                            </div>
                        </>
                    )}
                    <Ruler
                        term={view.term}
                        today={today}
                        marks={view.marks}
                        cursorWeek={scrub}
                        liveFraction={live}
                        flat={breakDelight}
                        compact={phone}
                        nextId={next?.event}
                        onWeek={(week, meta) => {
                            if (meta?.live) {
                                setLive(meta.fraction);
                                setScrub(week);
                                return;
                            }
                            setLive(null);
                            setScrub(week === view.todayWeek ? null : week);
                        }}
                        onOpen={openMark}
                        valueText={`Week ${active} of ${view.term.count}${view.term.estimated ? ', dates estimated' : ''}${breakDelight ? '. Spring Break. No deadlines this week.' : ''}`}
                    />
                    <p className="note estimate-row" id={estimateId}>
                        <span className="schedule-table">Week {active} of {view.term.count}. {estimate} </span>
                        <span className="phone-only">Week {active} of {view.term.count} · dates {view.term.estimated ? 'estimated' : 'set'}</span>
                        <span>
                            {view.term.estimated ? <button type="button" className="link" onClick={() => (phone ? setWhy(true) : setDatesOpen(true))}>{phone ? 'Why estimated?' : 'Set term dates'}</button> : null}
                            {scrub ? <> <button type="button" className="link" onClick={() => setScrub(null)}>Back to today</button></> : null}
                        </span>
                    </p>
                    {breakDelight && duplicate ? (
                        <p className="note">Another row is also labelled Week {row.week} ({duplicate.topic_name}{tasksOf(duplicate).length ? `, with ${joinList(tasksOf(duplicate))}` : ''}). We kept both, as written.</p>
                    ) : null}
                </section>
                <div className="col-main">
                    <Section title={breakDelight ? 'This week' : 'This week'} action={<PageRef source={shownTopics[0]?.source} onOpen={() => setFact(topicFact(shownTopics[0]))} />}>
                        <div className="h3">{shownTopics[0]?.topic_name || 'Nothing listed'}</div>
                        <p className="hero-line">{workLine(shownTopics.length ? shownTopics : row?.topics || [])}</p>
                    </Section>
                    <Section title={breakDelight ? 'After Spring Break' : 'Coming up'} action={<PageRef source={view.upcoming[0]?.source} onOpen={() => view.upcoming[0] && openMark(view.upcoming[0])} />}>
                        <ul className="list">
                            {(breakDelight ? view.marks.filter((mark) => mark.week > active) : view.upcoming).slice(0, 3).map((mark) => {
                                const item = deadlinePhrase(mark, today, course.semester_year);
                                const on = mark === next && !breakDelight;
                                return (
                                    <li key={`${mark.event}-${mark.date_iso}`} className={on ? 'next' : ''}>
                                        <span className="d">{item.when}</span>
                                        <span>{item.name}</span>
                                        <span className={on ? '' : 'd'}>{item.relative}</span>
                                    </li>
                                );
                            })}
                        </ul>
                        {!view.upcoming.length ? <p className="tile-empty">No more deadlines this term.</p> : null}
                    </Section>
                    <Section className="phone-hide" title="Teaching team" action={<PageRef source={staff.instructors[0]?.source} onOpen={() => setFact(personFact(staff.instructors[0]))} />}>
                        <p>{joinNames(staff.instructors) || 'Instructors'} {staff.instructors.length > 1 ? 'teach' : staff.instructors.length === 1 ? 'teaches' : 'aren’t listed'}; {staff.assistants.length ? `${staff.assistants.length === 1 ? 'one TA assists' : `${countWord(staff.assistants.length)} TAs assist`}.` : 'no TAs are listed.'} {!(course.staff || []).some((person) => person.officeHours) ? <span style={{ color: 'var(--muted)' }}>Office hours aren’t in the syllabus.</span> : null} <Link className="link" to={`/c/${course.id}/staff`}>All staff</Link></p>
                    </Section>
                    <Section className="phone-hide" title="Not in the syllabus">
                        <p style={{ color: 'var(--muted)' }}>{missing.join(', ')}.</p>
                    </Section>
                </div>
                <div className="col-side">
                    <Section title="Late days" action={<PageRef source={late?.source} onOpen={() => setFact({ title: sentenceCase(late?.policy_name || 'Late days'), text: late?.summary, source: late?.source, quote: late?.source?.source_quote, key: 'late' })} />}>
                        {lateCount ? (
                            <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: 18 }}>
                                <div className="num">{lateCount}</div>
                                <p style={{ color: 'var(--muted)' }}>
                                    <span className="phone-hide">for homework, then 10% off per day. Activities and project milestones get one day at most, 5% off per hour.</span>
                                    <span className="phone-only">for homework, then 10% off per day.</span>
                                </p>
                            </div>
                        ) : <p className="tile-empty">{late?.summary || 'Late days aren’t listed.'}</p>}
                    </Section>
                    <Section className="phone-hide" title="Grade weights" action={<PageRef source={parts[0]?.source} onOpen={() => setFact({ title: 'Grade weights', text: 'Grade weights', source: parts[0]?.source, quote: parts[0]?.source?.source_quote, key: 'weights' })} />}>
                        <div className="bar" role="img" aria-label={ranked.map((part) => `${part.title} ${Math.round(part.weight)}`).join(', ')}>
                            {ranked.map((part) => <i key={part.id} style={{ width: `${(part.weight / weightTotal) * 100}%` }}>{part.weight >= 8 ? Math.round(part.weight) : ''}</i>)}
                        </div>
                        <div className="weight-legend">
                            {ranked.slice(0, half).map((part, index) => {
                                const pair = [part, ranked[half + index]].filter(Boolean);
                                return pair.map((item, side) => (
                                    <div key={item.id} className={`cell${index === 0 ? ' top' : ''}`} style={{ gridColumn: side + 1, gridRow: index + 1 }}>
                                        <span>{item.title}</span>
                                        <span>{Math.round(item.weight)}%</span>
                                    </div>
                                ));
                            })}
                        </div>
                    </Section>
                    <Section title="Class" action={<PageRef source={section?.meetings?.[0]?.source} onOpen={() => setFact({ title: 'Class', text: section?.label, source: section?.meetings?.[0]?.source, quote: section?.meetings?.[0]?.source?.source_quote, key: 'class' })} />}>
                        {section ? <p><strong>{describeMeetings(section.meetings)}</strong> <span style={{ color: 'var(--muted)' }}>· your section</span> <button type="button" className="link" onClick={() => setDatesOpen(true)}>Change</button></p> : <p className="tile-empty">Class meeting times aren’t listed.</p>}
                    </Section>
                    <Section className="phone-hide" title="AI use" action={<PageRef source={ai?.source} onOpen={() => setFact({ title: 'AI use', text: ai?.summary, source: ai?.source, quote: ai?.source?.source_quote, key: 'ai' })} />}>
                        <p>{ai?.summary || <span className="miss">not listed</span>}</p>
                    </Section>
                </div>
                <PlaceholderFoot show={hasPlaceholderSources(course)} />
            </div>
            {datesOpen ? (
                <SetTermDates
                    course={course}
                    phone={phone}
                    onClose={() => setDatesOpen(false)}
                    onSave={(user) => {
                        updateCourse(course.id, (current) => ({ ...current, user: { ...current.user, ...user } }));
                        setDatesOpen(false);
                    }}
                />
            ) : null}
            {why ? (
                <SetTermDates course={course} phone={phone} onClose={() => setWhy(false)} onSave={(user) => { updateCourse(course.id, (current) => ({ ...current, user: { ...current.user, ...user } })); setWhy(false); }} />
            ) : null}
            <SourceSheet fact={fact} course={course} phone={phone} onClose={() => setFact(null)} onEdit={(text) => {
                updateCourse(course.id, (current) => ({ ...current, user: { ...current.user, edits: { ...current.user.edits, [fact.key]: text } } }));
                setFact(null);
            }} />
        </>
    );
}

function countWord(count) {
    const words = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
    return words[count - 1] || String(count);
}

function phraseDate(value) {
    const date = typeof value === 'string' ? new Date(`${value}T00:00:00`) : value;
    return new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric' }).format(date);
}

function Countdown({ days, reduced }) {
    const text = String(days);
    if (reduced) return text;
    return <span className="roll">{[...text].map((digit, index) => <i key={`${text}-${index}`}>{digit}</i>)}</span>;
}

function topicFact(topic) {
    if (!topic) return null;
    return { title: topic.topic_name, text: topic.topic_name, source: topic.source, quote: topic.source?.source_quote, key: `topic:${topic.topic_name}` };
}

function personFact(person) {
    if (!person) return null;
    return { title: person.name, text: person.name, source: person.source, quote: person.source?.source_quote, key: `person:${person.name}` };
}
