import { useEffect, useState } from 'react';
import { useSyllabi } from '../context/AllSyllabiContext';
import { footnote, meetingLine, orderCourses } from './buildTerm.js';
import { heroHeadline, heroSub, weekPoints } from './collisions.js';
import { useChrome } from './chrome.jsx';
import { addDays, fmtPct, formatLong, labelOf } from './format.js';
import Heatmap from './Heatmap.jsx';
import { PALETTE, mix } from './palette.js';
import { EXAMPLE_SCORES, examNote, finalNeed } from './whatIf.js';

function usePhone() {
    const query = '(max-width: 760px)';
    const [phone, setPhone] = useState(() => window.matchMedia(query).matches);
    useEffect(() => {
        const media = window.matchMedia(query);
        const onChange = () => setPhone(media.matches);
        media.addEventListener('change', onChange);
        return () => media.removeEventListener('change', onChange);
    }, []);
    return phone;
}

function stated(value) {
    return value || <span className="ns">not stated</span>;
}

function PopBody({ term, week, selectedIndex }) {
    if (week.nodate) {
        const rows = orderCourses(term.courses, selectedIndex).flatMap((course) => {
            if (!course.undated.length) {
                return [{ key: course.code, code: course.code, mine: course.index === selectedIndex, text: 'everything is dated', weight: '' }];
            }
            return course.undated.map((item) => ({
                key: `${course.code}-${item.cat}`,
                code: course.code,
                mine: course.index === selectedIndex,
                text: item.cat,
                weight: fmtPct(item.weight),
            }));
        });
        return (
            <>
                <h4>No date</h4>
                {rows.map((row) => (
                    <div className={`r ${row.mine ? 'me' : ''}`} key={row.key}>
                        <span>{row.code}</span>
                        <span>{row.text}</span>
                        <span>{row.weight}</span>
                    </div>
                ))}
                <p className="f">Undated weight stays in this column. It is not spread across the weeks.</p>
            </>
        );
    }
    if (week.brk) {
        return (
            <>
                <h4>Week of {week.label}</h4>
                <div className="r"><span /><span>Nothing due in any course. Rest.</span><span /></div>
            </>
        );
    }
    const end = week.mon ? labelOf(addDays(week.mon, 6)) : '';
    const rows = orderCourses(term.courses, selectedIndex).flatMap((course) => {
        const items = course.items.filter((item) => item.week === week.n && item.weight);
        if (!items.length) {
            return [{ key: `${course.code}-empty`, code: course.code, mine: course.index === selectedIndex, text: 'nothing dated', weight: '' }];
        }
        return items.map((item) => ({
            key: `${course.code}-${item.label}-${item.date || ''}`,
            code: course.code,
            mine: course.index === selectedIndex,
            text: item.date ? `${item.label} · ${formatLong(item.date)}` : item.label,
            weight: fmtPct(item.weight),
        }));
    });
    const points = Math.round(weekPoints(term, week.n));
    return (
        <>
            <h4>Week of {week.label}{end ? ` – ${end}` : ''}</h4>
            {rows.map((row) => (
                <div className={`r ${row.mine ? 'me' : ''}`} key={row.key}>
                    <span>{row.code}</span>
                    <span>{row.text}</span>
                    <span>{row.weight}</span>
                </div>
            ))}
            <p className="f">{points} of your {term.totalPoints} course points are due this week.</p>
        </>
    );
}

export default function TermView() {
    const { term, dark, setDark, hovered } = useChrome();
    const { currentIndex } = useSyllabi();
    const phone = usePhone();
    const selected = term.courses.find((course) => course.index === currentIndex) || term.courses[0];
    const [open, setOpen] = useState(null);
    const [editing, setEditing] = useState(false);
    const [scores, setScores] = useState({});
    const palette = dark ? PALETTE.dark : PALETTE.light;

    useEffect(() => {
        setOpen(null);
    }, [selected?.code, phone, dark]);

    if (!selected) return null;

    const ordered = orderCourses(term.courses, selected.index);
    const need = finalNeed(selected, editing ? scores : {});
    const note = examNote(ordered);
    const percent = note.match(/\d+%/);

    return (
        <main className="term-main">
            <div className="eyebrow-row">
                <div className="eyebrow">
                    {selected.term || 'Your term'}
                    {' · '}
                    {term.courses.length}
                    {' '}
                    {term.courses.length === 1 ? 'course' : 'courses'}
                </div>
                <button type="button" className="theme" aria-pressed={dark} onClick={() => setDark((value) => !value)}>
                    {dark ? 'Light mode' : 'Dark mode'}
                </button>
            </div>
            <h1>{selected.code} <span>{selected.title}</span></h1>
            <div className="meta">{meetingLine(selected)}</div>

            <section className="hero">
                <h2 data-testid="hero-title">{heroHeadline(term)}</h2>
                <p className="sub" data-testid="hero-sub">{heroSub(term, selected)}</p>
                <Heatmap
                    term={term}
                    selectedIndex={selected.index}
                    hoveredCode={hovered}
                    palette={palette}
                    phone={phone}
                    onOpen={(week, x, y) => setOpen((current) => {
                        if (phone && current && current.week.n === week.n && Boolean(current.week.nodate) === Boolean(week.nodate)) return null;
                        return { week, x, y };
                    })}
                    onClose={() => {
                        if (!phone) setOpen(null);
                    }}
                >
                    {open ? (
                        <div
                            className={`pop on${phone ? ' phone' : ''}`}
                            data-testid="popover"
                            style={{
                                left: phone ? 0 : `clamp(0px, ${open.x - 150}px, calc(100% - 310px))`,
                                top: open.y + 8,
                            }}
                        >
                            <PopBody term={term} week={open.week} selectedIndex={selected.index} />
                        </div>
                    ) : null}
                </Heatmap>
                <p className="week-note" data-testid="week-note">{footnote(term, { phone })}</p>
            </section>

            <section className="lower">
                <div>
                    <h3>Rules, side by side</h3>
                    <p className="s">Read from each syllabus. A dashed box means it doesn’t say.</p>
                    <table className="pol">
                        <thead>
                            <tr>
                                <th />
                                <th>AI use</th>
                                <th>Late work</th>
                                <th>Attendance</th>
                                <th>Office hours</th>
                            </tr>
                        </thead>
                        <tbody>
                            {ordered.map((course) => (
                                <tr key={course.code} className={course.code === selected.code ? 'me' : ''}>
                                    <td>{course.code}</td>
                                    <td data-h="AI use">{stated(course.rules.ai)}</td>
                                    <td data-h="Late work">{stated(course.rules.late)}</td>
                                    <td data-h="Attendance">{stated(course.rules.attend)}</td>
                                    <td data-h="Office hours">{course.rules.hours || <span className="ns">none listed</span>}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                <div>
                    <h3>What the grade is made of</h3>
                    <p className="s">Exams first, so the courses line up.</p>
                    <div className="mk">
                        {ordered.map((course) => {
                            const cats = [...course.cats].sort((a, b) => Number(/exam/i.test(b.name)) - Number(/exam/i.test(a.name)));
                            let x = 0;
                            let shade = 0;
                            return (
                                <div key={course.code} style={{ display: 'contents' }}>
                                    <span className={course.code === selected.code ? 'lbl' : 'lbl dim'}>{course.code}</span>
                                    <svg viewBox="0 0 100 16" preserveAspectRatio="none" role="img" aria-label={cats.map((cat) => `${cat.name} ${cat.weight == null ? 'unstated' : `${cat.weight}%`}`).join(', ')}>
                                        {cats.map((cat) => {
                                            if (!cat.weight) return null;
                                            const exam = /exam/i.test(cat.name);
                                            const fill = exam ? palette.acc : mix(palette.r0, palette.ink3, [0.55, 0.3, 0.75, 0.45][shade++ % 4]);
                                            const rect = (
                                                <rect key={cat.name} x={x + 0.25} y="0" width={Math.max(cat.weight - 0.5, 0.3)} height="16" rx="1.5" fill={fill} />
                                            );
                                            x += cat.weight;
                                            return rect;
                                        })}
                                    </svg>
                                </div>
                            );
                        })}
                    </div>
                    <p className="mk-note">
                        {percent ? <>{note.slice(0, percent.index)}<b>{percent[0]}</b>{note.slice(percent.index + percent[0].length)}</> : note}
                    </p>
                    {need ? (
                        <div className="wi">
                            <span className="quiet">{editing ? 'What-if, with the scores you enter' : 'What-if, with example scores so far'}</span>
                            <div className="big" data-testid="what-if">
                                {need.percent}% <span>on the final for {need.article} {need.letter}</span>
                            </div>
                            <button type="button" className="pill" onClick={() => setEditing((value) => !value)}>
                                {editing ? 'Use the example scores' : 'Try your own scores'}
                            </button>
                            {editing ? (
                                <div className="score-edit">
                                    {selected.cats.filter((cat) => cat.weight && !/final/i.test(cat.name)).map((cat) => (
                                        <label key={cat.name} style={{ display: 'contents' }}>
                                            <span>{cat.name}</span>
                                            <input
                                                type="number"
                                                min="0"
                                                max="100"
                                                aria-label={`${cat.name} score`}
                                                value={scores[cat.name] ?? ''}
                                                placeholder={String(EXAMPLE_SCORES[cat.name] ?? 85)}
                                                onChange={(event) => setScores((current) => ({ ...current, [cat.name]: event.target.value }))}
                                            />
                                        </label>
                                    ))}
                                </div>
                            ) : null}
                        </div>
                    ) : null}
                </div>
            </section>
        </main>
    );
}
