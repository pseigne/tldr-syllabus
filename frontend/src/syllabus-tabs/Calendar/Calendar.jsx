import { useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useSyllabi } from '../../context/AllSyllabiContext.jsx';
import { deadlinePhrase, joinList, tasksOf, todayFor, viewCourse, weekPhrase } from '../../lib/courseView.js';
import { downloadIcsFile } from '../../functions/downloadIcsFile.js';
import { formatRange, formatShort, formatTimeRange, groupSections, hasPlaceholderSources, sentenceCase, sentenceEvent } from '../../lib/format.js';
import { addDays, parseISODate, toISODate } from '../../lib/weeks.js';
import Ruler from '../../semester/Ruler.jsx';
import { PageRef, PlaceholderFoot, Section } from '../../semester/Section.jsx';
import SetTermDates from '../../semester/SetTermDates.jsx';
import SourceSheet from '../../semester/SourceSheet.jsx';
import { usePhone } from '../../semester/useTheme.js';

const DAY_INDEX = { sunday: 0, monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6 };
const RRULE = { sunday: 'SU', monday: 'MO', tuesday: 'TU', wednesday: 'WE', thursday: 'TH', friday: 'FR', saturday: 'SA' };

export default function Calendar() {
    const phone = usePhone();
    const { courseId } = useParams();
    const { courses, updateCourse } = useSyllabi();
    const course = courses.find((item) => item.id === courseId);
    const [scrub, setScrub] = useState(null);
    const [live, setLive] = useState(null);
    const [datesOpen, setDatesOpen] = useState(false);
    const [fact, setFact] = useState(null);
    const today = todayFor(course || {});
    const view = useMemo(() => (course ? viewCourse(course, today) : null), [course, today]);
    if (!course || !view) return null;
    const active = scrub || view.todayWeek || 1;
    const row = view.term.rows[active - 1];
    const sections = groupSections(course.class_sessions);
    const section = sections[course.user?.section_index] || sections[0];
    const dated = Boolean(course.user?.term_start && course.user?.term_end);
    const weekMarks = view.marks.filter((mark) => mark.week === active);
    const topic = (row?.topics || []).find((item) => !item.is_break) || row?.topics?.[0];
    const duplicates = view.term.rows.filter((item) => item.topics.length > 1);
    const nextRow = view.term.rows[active] || null;
    const nextMarks = view.marks.filter((mark) => mark.week === active + 1);

    const events = [];
    if (section && row?.monday && !row.isBreak) {
        section.meetings.forEach((meeting) => {
            const index = DAY_INDEX[String(meeting.day_of_week || '').toLowerCase()];
            if (index === undefined) return;
            const date = addDays(row.monday, index === 0 ? 6 : index - 1);
            const detail = formatTimeRange(meeting.start_time_24h, meeting.end_time_24h) || 'Time not listed';
            events.push({
                sort: index === 0 ? 7 : index,
                day: formatShort(date).slice(0, 3),
                date: date.getDate(),
                title: meeting.type || 'Lecture',
                detail,
                due: false,
                source: meeting.source,
                fact: {
                    title: meeting.type || 'Lecture',
                    text: detail,
                    source: meeting.source,
                    quote: meeting.source?.source_quote,
                    key: `class:${meeting.day_of_week}:${meeting.start_time_24h}`,
                },
            });
        });
    }
    weekMarks.forEach((mark) => {
        const index = mark.date.getDay();
        events.push({
            sort: index === 0 ? 7 : index,
            day: formatShort(mark.date).slice(0, 3),
            date: mark.date.getDate(),
            title: sentenceCase(mark.event),
            detail: mark.time_text || 'Time not listed',
            due: true,
            mark,
            source: mark.source,
        });
    });
    const undated = (row?.topics || []).flatMap((item) => tasksOf(item)).map((task) => sentenceCase(task));
    if (undated.length) {
        const topicSource = (row.topics || []).find((item) => item.source) || row.topics?.[0];
        events.push({
            sort: 8,
            any: true,
            title: joinList(undated),
            detail: 'Due days aren’t in the syllabus',
            due: true,
            source: topicSource?.source,
            fact: {
                title: joinList(undated),
                text: joinList(undated),
                source: topicSource?.source,
                quote: topicSource?.source?.source_quote,
                key: `week:${active}:tasks`,
            },
        });
    }
    events.sort((a, b) => a.sort - b.sort || Number(a.due) - Number(b.due));
    const lectureCount = events.filter((event) => !event.due && !event.any).length;
    const deadlineBit = weekMarks.length === 1 ? 'One deadline' : weekMarks.length ? `${weekMarks.length} deadlines` : 'No deadlines';
    const lectureBit = lectureCount === 2 ? 'two lectures' : lectureCount === 1 ? 'one lecture' : lectureCount ? `${lectureCount} lectures` : '';
    const summary = lectureBit ? `${deadlineBit}, ${lectureBit}` : deadlineBit;
    const weekTitle = row?.isBreak && weekMarks.length === 0 ? 'Spring Break' : (topic?.topic_name || `Week ${active}`);
    const duplicateNote = duplicates.length
        ? `† The syllabus lists two rows as Week ${duplicates[0].week}, ${duplicates[0].topics.map((topicRow) => topicRow.topic_name).join(' and ')}. Both are shown as written.`
        : '';

    const download = () => {
        const code = course.course_code || 'Course';
        const deadlineEvents = view.marks.map((mark) => ({ title: `${mark.event} - ${code}`, date: mark.date_iso }));
        const lectures = [];
        if (dated && section) {
            const start = parseISODate(course.user.term_start);
            const end = parseISODate(course.user.term_end);
            section.meetings.forEach((meeting) => {
                const index = DAY_INDEX[String(meeting.day_of_week || '').toLowerCase()];
                if (!start || !end || index === undefined) return;
                const first = new Date(start);
                const delta = ((index - first.getDay()) + 7) % 7;
                first.setDate(first.getDate() + delta);
                if (first > end) return;
                lectures.push({
                    title: `${meeting.type || 'Lecture'} - ${code}`,
                    date: toISODate(first),
                    startTime: meeting.start_time_24h,
                    endTime: meeting.end_time_24h,
                    recurrenceRule: `FREQ=WEEKLY;BYDAY=${RRULE[String(meeting.day_of_week).toLowerCase()]};UNTIL=${toISODate(end).replace(/-/g, '')}T235959Z`,
                });
            });
        }
        downloadIcsFile(`${code} deadlines`, [...deadlineEvents, ...lectures]);
    };
    const calendarLabel = dated
        ? `Add ${view.marks.length} deadlines and lectures (.ics)`
        : (phone ? 'Deadlines only' : `Add ${view.marks.length} deadlines (.ics)`);

    return (
        <div>
            <section className="cal-hero" aria-live="polite">
                <div className="cal-title">
                    <h1 className="h1">{weekTitle}</h1>
                    <div className="cal-sum">
                        <p className="when desk-phrase">{weekPhrase(row)}</p>
                        <p className="hero-line">{summary}</p>
                        <p className="when phone-phrase">{weekPhrase(row, 'compact')}</p>
                    </div>
                </div>
                <Ruler term={view.term} today={today} marks={view.marks} cursorWeek={scrub} liveFraction={live} compact={phone} flat={row?.isBreak && weekMarks.length === 0} nextId={view.next?.event} onWeek={(week, meta) => {
                    if (meta?.live) {
                        setLive(meta.fraction);
                        setScrub(week);
                        return;
                    }
                    setLive(null);
                    setScrub(week === view.todayWeek ? null : week);
                }} onOpen={(mark) => setFact(markFact(mark))} />
                <p className="note" id="estimate-note">Drag the cursor or use ← → to move through the term. {view.term.estimated ? <>Dates are estimated from the {view.term.anchor?.event?.toLowerCase() || 'a dated class'} on {view.term.anchor ? formatShort(parseISODate(view.term.anchor.date)) : 'the syllabus'}. <button type="button" className="link" onClick={() => setDatesOpen(true)}>Set term dates</button></> : 'Week dates use the term dates you set.'} {scrub ? <> <button type="button" className="link" onClick={() => setScrub(null)}>Back to today</button></> : null}</p>
            </section>
            <div className="bento cal-split">
                <div className="col-main">
                    <Section title="Schedule" className="phone-hide">
                        <table className="tbl schedule-table">
                            <thead>
                                <tr>
                                    <th>Week</th>
                                    <th>Dates {view.term.estimated ? <span className="badge est" aria-describedby="estimate-note">(estimated)</span> : ''}</th>
                                    <th>Topic</th>
                                    <th>Work</th>
                                </tr>
                            </thead>
                            <tbody>
                                {view.term.rows.flatMap((item) => {
                                    const rows = item.topics.length ? item.topics : [{ topic_name: '—', readings_or_tasks: [] }];
                                    return rows.map((topicRow, index) => {
                                        const dup = item.topics.length > 1;
                                        const label = dup && index > 0 ? `${item.week}†` : item.week;
                                        const work = joinList(tasksOf(topicRow).map((task) => sentenceCase(task)));
                                        return (
                                            <tr key={`${item.week}-${topicRow.topic_name}-${index}`} className={`${item.week === active ? 'cur' : ''} ${item.week < (view.todayWeek || 0) ? 'past' : ''} ${topicRow.is_break || /break/i.test(topicRow.topic_name || '') ? 'brk' : ''}`} aria-current={item.week === active && index === 0 ? 'true' : undefined}>
                                                <td>{label}</td>
                                                <td className="m">{item.monday ? formatRange(item.monday, item.sunday) : '—'}</td>
                                                <td>{topicRow.topic_name}</td>
                                                <td>{work || '—'}</td>
                                            </tr>
                                        );
                                    });
                                })}
                            </tbody>
                        </table>
                        {duplicateNote ? <p className="foot">{duplicateNote}</p> : null}
                    </Section>
                </div>
                <div className="col-side">
                    <Section title="This week" className="phone-bare">
                        <div className="ag">
                            {events.length ? events.map((event) => (
                                <div key={`${event.title}-${event.date}-${event.sort}`} style={{ display: 'contents' }}>
                                    <div className={`day${event.any ? ' any' : ''}`}>
                                        {event.any ? <span>Any day</span> : <><b>{event.date}</b><span>{event.day}</span></>}
                                    </div>
                                    <div className={`ev${event.due ? ' due' : ''}`}>
                                        <div><div className="ti">{event.title}</div><div className="tm">{event.detail}</div></div>
                                        {event.source?.page ? <PageRef source={event.source} onOpen={() => setFact(event.mark ? markFact(event.mark) : event.fact)} /> : null}
                                    </div>
                                </div>
                            )) : <p className="tile-empty">Nothing listed for this week besides the topic.</p>}
                        </div>
                    </Section>
                    {phone && (nextMarks.length || nextRow) ? (
                        <Section title="Next week">
                            {nextMarks.length ? (
                                <div className="ag">
                                    {nextMarks.map((mark) => (
                                        <div key={`${mark.event}-${mark.date_iso}`} style={{ display: 'contents' }}>
                                            <div className="day"><b>{mark.date.getDate()}</b><span>{formatShort(mark.date).slice(0, 3)}</span></div>
                                            <div className="ev due">
                                                <div><div className="ti">{sentenceEvent(mark.event)}</div><div className="tm">{mark.time_text || 'Time and room not listed'}</div></div>
                                                <PageRef source={mark.source} onOpen={() => setFact(markFact(mark))} />
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : <p>{nextRow.topics[0]?.topic_name || '—'}</p>}
                        </Section>
                    ) : null}
                    {phone && duplicateNote ? <p className="foot">{duplicateNote}</p> : null}
                    <Section title="Exam and project dates" action={<span className="badge est">year assumed</span>}>
                        <ul className="list">
                            {view.marks.map((mark) => {
                                const item = deadlinePhrase(mark, today, course.semester_year);
                                return (
                                    <li key={`${mark.event}-${mark.date_iso}`}>
                                        <span className="d">{item.when}</span>
                                        <span>{item.name}</span>
                                        <PageRef source={mark.source} onOpen={() => setFact(markFact(mark))} />
                                    </li>
                                );
                            })}
                        </ul>
                        {course.term_label ? <p className="foot">Year taken from "{course.term_label}".</p> : null}
                    </Section>
                    <Section title="Add to your calendar">
                        <p className="note">{dated ? 'Lectures use the term dates you set.' : 'The syllabus doesn’t say when the term starts or ends. Set those and we’ll add your Tue and Thu lectures too.'}</p>
                        <div className="actions">
                            <button type="button" className="pill quiet" onClick={download}>{calendarLabel}</button>
                            <button type="button" className="pill solid" onClick={() => setDatesOpen(true)}>Set term dates</button>
                        </div>
                    </Section>
                </div>
            </div>
            <PlaceholderFoot show={hasPlaceholderSources(course)} />
            {datesOpen ? <SetTermDates course={course} phone={phone} onClose={() => setDatesOpen(false)} onSave={(user) => { updateCourse(course.id, (current) => ({ ...current, user: { ...current.user, ...user } })); setDatesOpen(false); }} /> : null}
            <SourceSheet fact={fact} course={course} phone={phone} onClose={() => setFact(null)} onEdit={() => setFact(null)} />
        </div>
    );
}

function markFact(mark) {
    return {
        title: `${sentenceEvent(mark.event)}, ${formatShort(mark.date)}`,
        text: mark.event,
        source: mark.source,
        quote: mark.source?.source_quote,
        year_stated: mark.year_stated,
        key: `date:${mark.index}`,
        date: mark.date,
        long: true,
    };
}
