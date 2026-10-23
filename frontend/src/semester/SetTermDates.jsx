import { useMemo, useState } from 'react';
import { formatShort } from '../lib/format.js';
import { addDays, mondayOf, parseISODate, weekContaining, buildTerm } from '../lib/weeks.js';
import { groupSections } from '../lib/format.js';
import Sheet from './Sheet.jsx';

export default function SetTermDates({ course, phone, onClose, onSave }) {
    const [start, setStart] = useState(course.user?.term_start || '');
    const [end, setEnd] = useState(course.user?.term_end || '');
    const [section, setSection] = useState(course.user?.section_index || 0);
    const sections = groupSections(course.class_sessions);
    const anchor = buildTerm(course).anchor;
    const check = useMemo(() => {
        const first = parseISODate(start);
        const last = parseISODate(end);
        if (!first || !last || last <= first) return '';
        const monday = mondayOf(first);
        if (!anchor) return `With a ${formatShort(first)} start, week dates follow that Monday.`;
        const anchorDate = parseISODate(anchor.date);
        const listed = anchor.week;
        const actual = weekContaining({ startMonday: monday, count: 40 }, anchorDate);
        const weekStart = addDays(monday, (listed - 1) * 7);
        const weekEnd = addDays(weekStart, 6);
        if (actual === listed) {
            return `With a ${formatShort(first)} start, Week ${listed} is ${formatShort(weekStart).replace(/^...?, /, '')}–${weekEnd.getDate()}, which matches the ${anchor.event.toLowerCase()} on ${formatShort(anchorDate)}.`;
        }
        return `With these dates the ${anchor.event.toLowerCase()} (${formatShort(anchorDate)}) falls in Week ${actual}, but the syllabus lists it in Week ${listed}. Double-check the first day.`;
    }, [anchor, end, start]);
    const valid = Boolean(parseISODate(start) && parseISODate(end) && parseISODate(end) > parseISODate(start));
    return (
        <Sheet
            open
            variant={phone ? 'sheet' : 'dialog'}
            title="When does class meet?"
            onClose={onClose}
            footer={(
                <>
                    <button type="button" className="pill quiet" onClick={onClose}>Cancel</button>
                    <button type="button" className="pill solid" disabled={!valid} onClick={() => onSave({ term_start: start, term_end: end, section_index: section })}>Save dates</button>
                </>
            )}
        >
            <p>The syllabus doesn't give the first or last day of class. Add them and we'll stop estimating week dates and add your lectures to the calendar.</p>
            <div className="two" style={{ marginTop: 16 }}>
                <label className="field">First day of class
                    <span className="input"><input className="bare" type="date" value={start} onChange={(event) => setStart(event.target.value)} /></span>
                </label>
                <label className="field">Last day of class
                    <span className="input"><input className="bare" type="date" value={end} onChange={(event) => setEnd(event.target.value)} /></span>
                </label>
            </div>
            {sections.length > 1 ? (
                <fieldset style={{ border: 0, marginTop: 16, padding: 0 }}>
                    <legend className="small" style={{ fontWeight: 600, marginBottom: 8 }}>Your lecture</legend>
                    {sections.map((item) => (
                        <label key={item.label} className={`radio${section === item.index ? ' on' : ''}`}>
                            <input type="radio" name="section" checked={section === item.index} onChange={() => setSection(item.index)} />
                            <span className="dot" aria-hidden="true" />
                            <span>{item.label}</span>
                        </label>
                    ))}
                </fieldset>
            ) : null}
            {check ? <p className="term-check">{check}</p> : null}
        </Sheet>
    );
}
