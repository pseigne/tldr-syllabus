import { useEffect, useState } from 'react';
import { useSyllabi } from '../context/AllSyllabiContext';
import { footnote, meetingLine, orderCourses } from './buildTerm.js';
import { heroHeadline, heroSub, weekPoints } from './collisions.js';
import { useChrome } from './chrome.jsx';
import { fmtPct, formatLong, weekSpanTitle } from './format.js';
import Heatmap from './Heatmap.jsx';
import { placePopover } from './layout.js';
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
                <h4>{week.mon ? weekSpanTitle(week.mon) : `Week of ${week.label}`}</h4>
                <div className="r"><span /><span>Nothing due in any course. Rest.</span><span /></div>
            </>
        );
    }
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
            <h4>{week.mon ? weekSpanTitle(week.mon) : `Week of ${week.label}`}</h4>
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

function stripSegments(cats, palette) {
    return cats.filter((cat) => cat.weight).reduce((acc, cat) => {
        const exam = /exam/i.test(cat.name);
        const fill = exam ? palette.acc : mix(palette.r0, palette.ink3, [0.55, 0.3, 0.75, 0.45][acc.shade % 4]);
        return {
            shade: acc.shade + (exam ? 0 : 1),
            items: [...acc.items, { name: cat.name, weight: cat.weight, fill }],
        };
    }, { shade: 0, items: [] }).items;
}

export default function TermView() {
    const { term, dark, setDark, hovered, openUploader } = useChrome();
    const { currentIndex } = useSyllabi();
    const phone = usePhone();
    const selected = term.courses.find((course) => course.index === currentIndex) || term.courses[0];
    const [open, setOpen] = useState(null);
    const [openSeg, setOpenSeg] = useState(null);
    const [editing, setEditing] = useState(false);
    const [scores, setScores] = useState({});
    const palette = dark ? PALETTE.dark : PALETTE.light;
    const viewKey = `${selected?.code ?? ''}|${phone}|${dark}`;
    const [viewed, setViewed] = useState(viewKey);
    if (viewed !== viewKey) {
        setViewed(viewKey);
        setOpen(null);
        setOpenSeg(null);
    }

    const measurePop = (node) => {
        if (!node) return;
        const height = node.offsetHeight;
        setOpen((current) => {
            if (!current || Math.abs(height - (current.measured || 0)) <= 1) return current;
            return { ...current, measured: height };
        });
    };

    if (!selected) return null;

    const ordered = orderCourses(term.courses, selected.index);
    const need = finalNeed(selected, editing ? scores : {});
    const note = examNote(ordered);
    const percent = note.match(/\d+%/);
    const place = open ? placePopover({
        columnLeft: open.columnLeft,
        columnRight: open.columnRight,
        rowTop: open.rowTop,
        rowBottom: open.rowBottom,
        gridBottom: open.gridBottom,
        boxWidth: open.boxWidth,
        boxHeight: open.boxHeight,
        popWidth: 340,
        popHeight: open.measured || 200,
        phone,
    }) : null;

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
                    onAdd={openUploader}
                    onOpen={(week, anchor) => setOpen((current) => {
                        if (phone && current && current.week.n === week.n && Boolean(current.week.nodate) === Boolean(week.nodate)) return null;
                        return { week, ...anchor, measured: current?.measured };
                    })}
                    onClose={() => {
                        if (!phone) setOpen(null);
                    }}
                >
                    {open ? (
                        <div
                            ref={measurePop}
                            className={`pop on${phone ? ' phone' : ''}`}
                            data-testid="popover"
                            data-flipped={place.flipped ? 'true' : 'false'}
                            style={{ left: place.left, top: place.top, width: place.width }}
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
                        <colgroup>
                            <col className="pol-code" />
                            <col className="pol-ai" />
                            <col className="pol-share" />
                            <col className="pol-share" />
                            <col className="pol-share" />
                        </colgroup>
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
                            const segments = stripSegments(cats, palette);
                            const mine = course.code === selected.code;
                            return (
                                <div key={course.code} style={{ display: 'contents' }}>
                                    <span className={mine ? 'lbl' : 'lbl dim'}>{course.code}</span>
                                    <div className="mk-bars">
                                        <div className="strip" role="group" aria-label={segments.map((segment) => `${segment.name} ${segment.weight}%`).join(', ')}>
                                            {segments.map((segment) => {
                                                const key = `${course.code}-${segment.name}`;
                                                const tip = `${segment.name} · ${fmtPct(segment.weight)}`;
                                                return (
                                                    <button
                                                        key={segment.name}
                                                        type="button"
                                                        className={`seg${openSeg === key ? ' on' : ''}`}
                                                        style={{ flexGrow: segment.weight, background: segment.fill }}
                                                        aria-label={tip}
                                                        onClick={() => setOpenSeg((current) => (current === key ? null : key))}
                                                    >
                                                        <span className="seg-tip">{tip}</span>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                        {mine ? <div className="cat-line">{segments.map((segment) => segment.name).join(' · ')}</div> : null}
                                    </div>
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
