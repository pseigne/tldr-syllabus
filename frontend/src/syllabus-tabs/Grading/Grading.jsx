import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useSyllabi } from '../../context/AllSyllabiContext.jsx';
import { computeWhatIf, cutoffRows, formatTenth, gradeParts, partShortName, roundUpTenth, sanitizeScore, weightsSummary } from '../../lib/grades.js';
import { hasPlaceholderSources } from '../../lib/format.js';
import GradeScale from '../../semester/GradeScale.jsx';
import { PageRef, PlaceholderFoot, Section } from '../../semester/Section.jsx';
import SourceSheet from '../../semester/SourceSheet.jsx';
import { usePhone } from '../../semester/useTheme.js';

function article(letter) {
    return /^[aeiou]/i.test(letter || '') ? 'an' : 'a';
}

export default function Grades() {
    const phone = usePhone();
    const { courseId } = useParams();
    const { courses, updateCourse } = useSyllabi();
    const course = courses.find((item) => item.id === courseId);
    const [aim, setAim] = useState('');
    const [clearing, setClearing] = useState(false);
    const [fact, setFact] = useState(null);
    if (!course) return null;
    const parts = gradeParts(course.grade_makeup);
    const scores = course.user?.scores || {};
    const result = computeWhatIf(parts, scores, course.grade_cutoffs);
    const weights = weightsSummary(parts);
    const letters = cutoffRows(course.grade_cutoffs);
    const chosen = letters.find((item) => item.letter === aim)
        || letters.find((item) => item.letter === result.currentLetter)
        || letters[1]
        || letters[0]
        || null;
    const needed = chosen && result.largestBlank ? result.neededOn(result.largestBlank.index, chosen.min) : null;
    const outOfReach = chosen ? result.max + 0.05 < chosen.min || (needed && needed.score > 100) : false;
    const alreadySafe = chosen && !result.empty && result.min + 1e-9 >= chosen.min;
    const gaps = letters.flatMap((item) => (item.gapAbove ? [`${formatTenth(item.gapAbove.from)} to ${formatTenth(item.gapAbove.to)}`] : []));
    const source = parts.find((part) => part.source?.page)?.source || course.grade_cutoffs?.find((item) => item.source?.page)?.source;

    const setScore = (index, value) => {
        const next = sanitizeScore(value);
        if (next === null) return;
        updateCourse(course.id, (current) => ({
            ...current,
            user: { ...current.user, scores: { ...current.user.scores, [index]: next } },
        }));
    };

    let line = null;
    if (!letters.length) {
        line = 'What-if still shows percentages.';
    } else if (result.empty && chosen) {
        line = `For ${article(chosen.letter)} ${chosen.letter} you'd need to average ${formatTenth(chosen.min).replace(/\.0$/, '')}% across everything.`;
    } else if (alreadySafe && chosen) {
        line = `You'll keep ${article(chosen.letter)} ${chosen.letter} even with 0 on the rest.`;
    } else if (outOfReach && chosen) {
        line = `${article(chosen.letter) === 'an' ? 'An' : 'A'} ${chosen.letter} isn't possible from here. Your best case is ${formatTenth(result.max)}%.`;
    } else if (needed && result.largestBlank && chosen) {
        const credit = needed.assumptions[0];
        const higher = letters.find((item) => item.min > chosen.min);
        line = (
            <>
                <strong>{chosen.letter} needs {roundUpTenth(needed.score).toFixed(1)}% on {partShortName(result.largestBlank.title)}</strong>
                {credit ? `, counting the ${formatTenth(credit.weight).replace(/\.0$/, '')}% attendance credit` : ''}.
                {' '}Best case is {formatTenth(result.max)}%{higher ? `; ${article(higher.letter)} ${higher.letter} needs ${formatTenth(higher.min).replace(/\.0$/, '')}` : ''}.
            </>
        );
    }

    const openPart = (part) => setFact({
        title: part.title,
        text: part.title,
        source: part.source,
        quote: part.source?.source_quote,
        key: `grade:${part.index}`,
    });

    return (
        <div className="bento">
            <section className="cd" aria-label="Grade so far">
                <div className="big" aria-hidden="true">{result.current === null ? '––' : formatTenth(result.current)}<small>%</small></div>
                <div>
                    <div className="what">{result.current === null ? 'Enter a score to see your grade' : `${result.currentLetter || 'No letter'} so far`}</div>
                    <p className="when">
                        {result.empty ? 'Blank parts don\'t count as zero.' : `From ${result.enteredCount} of ${result.partCount} parts, ${Math.round(result.enteredWeight)}% of the grade`}
                        {source ? <> · <PageRef source={source} onOpen={() => openPart(parts.find((part) => part.source === source) || parts[0])} /></> : null}
                    </p>
                </div>
                <div style={{ gridColumn: '1 / -1', marginTop: 12 }}>
                    {letters.length ? <GradeScale current={result.current} letter={result.currentLetter} min={result.empty ? null : result.min} max={result.empty ? null : result.max} cutoffs={letters} /> : <p className="tile-empty">No letter-grade scale in this syllabus</p>}
                </div>
            </section>
            <div className="col-main">
                <Section title="How you're graded" action={<PageRef source={source} onOpen={() => source && openPart(parts[0])} />}>
                    <table className="tbl schedule-table">
                        <thead>
                            <tr><th>Part</th><th>Count</th><th>Drops</th><th>Weight</th><th>Your score</th></tr>
                        </thead>
                        <tbody>
                            {result.rows.map((row) => (
                                <tr key={row.id}>
                                    <td>
                                        {row.title}
                                        {needed && result.largestBlank?.index === row.index && chosen && !outOfReach ? <div className="small">needs {roundUpTenth(needed.score).toFixed(1)} for {chosen.letter}</div> : null}
                                    </td>
                                    <td className="m">{row.count ?? '—'}</td>
                                    <td className="m">{row.drops || '—'}</td>
                                    <td>{row.weightMissing ? <span className="miss">weight not listed</span> : `${formatTenth(row.weight).replace(/\.0$/, '')}%`}</td>
                                    <td>
                                        <label className="input score">
                                            <input inputMode="decimal" placeholder="Score" aria-label={`${row.title} score`} value={scores[row.index] ?? ''} onChange={(event) => setScore(row.index, event.target.value)} />
                                            <span className="u">%</span>
                                        </label>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                    <div className="phone-only">
                        {result.rows.map((row) => (
                            <div className="person" key={row.id}>
                                <div>
                                    <div className="who">{row.title}</div>
                                    <div className="small">{row.weightMissing ? 'weight not listed' : `${formatTenth(row.weight).replace(/\.0$/, '')}%`}{row.drops ? ` · drops ${row.drops}` : ''}</div>
                                </div>
                                <label className="input score">
                                    <input inputMode="decimal" placeholder="Score" aria-label={`${row.title} score`} value={scores[row.index] ?? ''} onChange={(event) => setScore(row.index, event.target.value)} />
                                    <span className="u">%</span>
                                </label>
                            </div>
                        ))}
                    </div>
                    <p className="small" style={{ marginTop: 12 }}>Enter your average for each part, after drops. Scores stay in this browser.</p>
                    {weights.ok ? <p className="small">Weights add up to 100%.</p> : null}
                    {!weights.ok && weights.total !== null ? <p className="small">These weights add up to {formatTenth(weights.total).replace(/\.0$/, '')}%, as written. We scale to what's listed.</p> : null}
                    {(course.warnings || []).includes('scheme_inferred') ? <p className="small">Point totals aren't listed, so these are read as weights.</p> : null}
                    {clearing ? (
                        <p style={{ marginTop: 12 }}>Clear all {result.enteredCount} scores? <button type="button" className="link" onClick={() => setClearing(false)}>Keep</button> <button type="button" className="link" onClick={() => { updateCourse(course.id, (current) => ({ ...current, user: { ...current.user, scores: {} } })); setClearing(false); }}>Clear</button></p>
                    ) : (
                        <button type="button" className="link" onClick={() => setClearing(true)}>Clear scores</button>
                    )}
                </Section>
            </div>
            <div className="col-side">
                <Section title="Aim for">
                    {letters.length ? (
                        <>
                            <div
                                className="aim"
                                role="radiogroup"
                                aria-label="Aim for"
                                onKeyDown={(event) => {
                                    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
                                    if (!step) return;
                                    event.preventDefault();
                                    const shown = letters.slice(0, 3);
                                    const index = Math.max(0, shown.findIndex((item) => item.letter === chosen?.letter));
                                    const next = shown[(index + step + shown.length) % shown.length];
                                    const reach = result.max + 0.05 < next.min && result.enteredCount > 0;
                                    if (!reach) setAim(next.letter);
                                }}
                            >
                                {letters.slice(0, 3).map((item) => {
                                    const reach = result.max + 0.05 < item.min;
                                    const on = chosen?.letter === item.letter;
                                    return (
                                        <button key={item.letter} type="button" role="radio" aria-checked={on} className={on ? 'on' : ''} disabled={reach && result.enteredCount > 0} onClick={() => setAim(item.letter)}>
                                            {item.letter}{reach && result.enteredCount > 0 ? ' · out of reach' : ''}
                                        </button>
                                    );
                                })}
                            </div>
                            <p style={{ marginTop: 12 }}>{line}</p>
                        </>
                    ) : <p className="tile-empty">No letter-grade scale in this syllabus</p>}
                </Section>
                <Section title="Letter grades">
                    {letters.length ? (
                        <>
                            <dl className="cut schedule-table">
                                {letters.map((item) => (
                                    <div key={item.letter} style={{ display: 'contents' }}>
                                        <dt className={item.letter === result.currentLetter ? 'on' : ''}>{item.letter}</dt>
                                        <dd className={item.letter === result.currentLetter ? 'on' : ''}>{item.range}</dd>
                                    </div>
                                ))}
                            </dl>
                            <p className="phone-only">{letters.map((item) => `${item.letter} ${item.short}`).join(' · ')}</p>
                            {gaps.length ? <p className="small gap-note">The syllabus leaves gaps ({gaps.join(', ')}). Shown as written.</p> : null}
                        </>
                    ) : <p className="tile-empty">No letter-grade scale in this syllabus</p>}
                </Section>
            </div>
            <PlaceholderFoot show={hasPlaceholderSources(course)} />
            <SourceSheet
                fact={fact}
                course={course}
                phone={phone}
                onClose={() => setFact(null)}
                onEdit={(text) => {
                    updateCourse(course.id, (current) => ({
                        ...current,
                        user: { ...current.user, edits: { ...current.user.edits, [fact.key]: text } },
                    }));
                    setFact(null);
                }}
            />
        </div>
    );
}
