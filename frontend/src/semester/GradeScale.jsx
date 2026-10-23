import { formatTenth } from '../lib/grades.js';

function pos(value) {
    return Math.min(100, Math.max(0, ((value - 60) / 40) * 100));
}

export default function GradeScale({ current, letter, min, max, cutoffs }) {
    const ticks = [];
    for (let value = 61; value < 100; value += 1) ticks.push(value);
    const flags = (cutoffs || []).filter((cutoff) => cutoff.min >= 60);
    const gaps = [];
    const sorted = [...(cutoffs || [])].sort((a, b) => a.min - b.min);
    for (let index = 0; index < sorted.length - 1; index += 1) {
        const cutoff = sorted[index];
        const higher = sorted[index + 1];
        if (cutoff.max !== null && cutoff.max + 0.05 < higher.min && higher.min >= 60) {
            gaps.push({ from: Math.max(60, cutoff.max), to: higher.min });
        }
    }
    return (
        <div className="gs">
            <div className="rl">
                {min !== null && max !== null ? <div className="band" style={{ left: `${pos(min)}%`, width: `${Math.max(0, pos(max) - pos(min))}%` }} /> : null}
                {gaps.map((gap) => (
                    <div key={`${gap.from}-${gap.to}`} className="band" style={{ left: `${pos(gap.from)}%`, width: `${Math.max(1, pos(gap.to) - pos(gap.from))}%` }} />
                ))}
                <svg viewBox="0 0 40 46" preserveAspectRatio="none" aria-hidden="true" shapeRendering="crispEdges">
                    <g strokeWidth="1">
                        {ticks.map((value) => {
                            const strong = value % 5 === 0;
                            const x = value - 60;
                            return <line key={value} className={strong ? 'a' : 'b'} x1={x} x2={x} y1="0" y2={strong ? 20 : 9} vectorEffect="non-scaling-stroke" />;
                        })}
                    </g>
                </svg>
                <div className="lab" aria-hidden="true">
                    {[60, 65, 70, 75, 80, 85, 90, 95].map((value) => (
                        <span key={value} style={{ left: `${pos(value)}%` }}>{value}</span>
                    ))}
                </div>
            </div>
            {flags.map((cutoff) => (
                <span key={cutoff.letter} className={`mk${cutoff.letter === letter ? ' next' : ''}`} style={{ left: `${pos(cutoff.min)}%` }}>
                    {cutoff.letter} <span className="wide-num">{Math.round(cutoff.min)}</span>
                </span>
            ))}
            {current !== null ? (
                <div className="rcur" style={{ left: `${pos(current)}%` }} aria-hidden="true">
                    <span>{formatTenth(current)}</span>
                </div>
            ) : null}
            {min !== null && max !== null ? (
                <p className="small" style={{ marginTop: 8 }}>Where you could finish: {formatTenth(min)}–{formatTenth(max)}</p>
            ) : null}
        </div>
    );
}
