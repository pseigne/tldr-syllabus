import { useRef, useSyncExternalStore } from 'react';
import { formatLong, formatShort } from '../lib/format.js';
import { fractionForDate, weekCenter, weekContaining, weekFromFraction } from '../lib/weeks.js';
import { useReducedMotion } from './useTheme.js';

function useWindowWidth() {
    return useSyncExternalStore(
        (listener) => {
            window.addEventListener('resize', listener);
            return () => window.removeEventListener('resize', listener);
        },
        () => window.innerWidth,
        () => 1200,
    );
}

function Ticks({ count, compact, flat }) {
    const days = count * 7;
    const height = compact ? 38 : 46;
    const dayLen = compact ? 7 : 9;
    const weekLen = flat ? 8 : (compact ? 16 : 20);
    const lines = [];
    for (let index = 1; index < days; index += 1) {
        const weekTick = index % 7 === 0;
        if (flat && !weekTick) continue;
        lines.push(
            <line
                key={index}
                className={weekTick ? 'a' : 'b'}
                x1={index}
                x2={index}
                y1="0"
                y2={weekTick ? weekLen : dayLen}
                vectorEffect="non-scaling-stroke"
            />,
        );
    }
    return (
        <svg viewBox={`0 0 ${days} ${height}`} preserveAspectRatio="none" aria-hidden="true" shapeRendering="crispEdges">
            <g strokeWidth="1">{lines}</g>
        </svg>
    );
}

export function MiniRuler({ term, today, marks }) {
    const todayFraction = fractionForDate(term, today);
    return (
        <div className="mini" aria-hidden="true">
            {term.rows.filter((row) => row.isBreak).map((row) => (
                <b key={row.week} style={{ left: `${((row.week - 1) / term.count) * 100}%`, width: `${100 / term.count}%` }} />
            ))}
            <Ticks count={term.count} compact />
            {marks.map((mark) => <s key={`${mark.event}-${mark.date_iso}`} style={{ left: `${mark.fraction * 100}%` }} />)}
            {todayFraction !== null && todayFraction >= 0 && todayFraction <= 1 ? <u style={{ left: `${todayFraction * 100}%` }} /> : null}
        </div>
    );
}

export default function Ruler({
    term,
    today,
    marks,
    cursorWeek,
    liveFraction = null,
    flat = false,
    compact = false,
    nextId,
    onWeek,
    onOpen,
    valueText,
}) {
    const reduced = useReducedMotion();
    const bodyRef = useRef(null);
    const width = useWindowWidth();
    const activeWeek = cursorWeek || weekContaining(term, today) || 1;
    const cursorFraction = liveFraction != null
        ? liveFraction
        : (cursorWeek ? weekCenter(term, cursorWeek) : fractionForDate(term, today));
    const shown = cursorFraction === null ? null : Math.min(1, Math.max(0, cursorFraction));
    const pastWeek = weekContaining(term, today) || 0;

    const hidden = new Set();
    if (!compact && !flat) {
        const rulerWidth = Math.max(280, width - (width < 768 ? 32 : 80));
        const placed = [...marks].filter((mark) => mark.fraction <= 0.86).sort((a, b) => a.fraction - b.fraction);
        for (let index = 1; index < placed.length; index += 1) {
            const previous = placed[index - 1];
            const current = placed[index];
            if ((current.fraction - previous.fraction) * rulerWidth >= 64) continue;
            const todayFraction = fractionForDate(term, today) ?? 0;
            const drop = Math.abs(previous.fraction - todayFraction) <= Math.abs(current.fraction - todayFraction) ? current : previous;
            hidden.add(drop.date_iso + drop.event);
        }
    }

    const move = (week, haptic) => {
        const next = Math.min(term.count, Math.max(1, week));
        if (haptic && !reduced && next !== activeWeek && navigator.vibrate) navigator.vibrate(4);
        onWeek?.(next);
    };

    const fromPointer = (event, commit) => {
        const rect = bodyRef.current.getBoundingClientRect();
        const fraction = Math.min(0.999, Math.max(0, (event.clientX - rect.left) / rect.width));
        const week = weekFromFraction(term, fraction);
        if (commit) move(week, true);
        else onWeek?.(week, { live: true, fraction });
    };

    const onKeyDown = (event) => {
        const map = { ArrowLeft: -1, ArrowRight: 1, PageUp: -4, PageDown: 4 };
        if (event.key in map) {
            event.preventDefault();
            move(activeWeek + map[event.key], true);
        } else if (event.key === 'Home') {
            event.preventDefault();
            const home = weekContaining(term, today);
            if (home) move(home, false);
        } else if (event.key === 'End') {
            event.preventDefault();
            move(term.count, true);
        }
    };

    return (
        <div
            className={`ruler${compact ? ' compact' : ''}${flat ? ' flat' : ''}`}
            role="slider"
            tabIndex={0}
            aria-valuemin={1}
            aria-valuemax={term.count}
            aria-valuenow={activeWeek}
            aria-valuetext={valueText || `Week ${activeWeek} of ${term.count}${term.estimated ? ', dates estimated' : ''}`}
            aria-label="Semester week"
            onKeyDown={onKeyDown}
            onPointerDown={(event) => {
                bodyRef.current.setPointerCapture?.(event.pointerId);
                fromPointer(event, false);
            }}
            onPointerMove={(event) => {
                if (event.currentTarget.hasPointerCapture?.(event.pointerId)) fromPointer(event, false);
            }}
            onPointerUp={(event) => fromPointer(event, true)}
        >
            <div className="rl" ref={bodyRef}>
                {term.rows.filter((row) => row.isBreak).map((row) => (
                    <div key={row.week} className="gap" style={{ left: `${((row.week - 1) / term.count) * 100}%`, width: `${100 / term.count}%` }}>
                        <span>Break</span>
                    </div>
                ))}
                <Ticks count={term.count} compact={compact} flat={flat} />
                <div className="n" aria-hidden="true" style={{ gridTemplateColumns: `repeat(${term.count}, 1fr)` }}>
                    {term.rows.map((row) => <span key={row.week} className={row.week < pastWeek ? 'past' : ''}>{row.week}</span>)}
                </div>
            </div>
            {marks.map((mark) => {
                const key = mark.date_iso + mark.event;
                const end = mark.fraction > 0.86;
                const hide = compact || flat || hidden.has(key);
                return (
                    <button
                        key={key}
                        type="button"
                        className={`mk${mark.event === nextId ? ' next' : ''}${end ? ' l' : ''}`}
                        style={{ left: `${Math.min(100, mark.fraction * 100)}%`, fontSize: hide ? 0 : undefined, paddingLeft: hide ? 0 : undefined }}
                        aria-label={`${mark.label}, ${formatLong(mark.date)}`}
                        onClick={(event) => {
                            event.stopPropagation();
                            onOpen?.(mark);
                        }}
                    >
                        {hide ? '' : mark.label}
                    </button>
                );
            })}
            {shown !== null ? (
                <div className="rcur grab" style={{ left: `${shown * 100}%` }}>
                    <span>{liveFraction != null || (cursorWeek && cursorWeek !== weekContaining(term, today)) ? `Week ${activeWeek}` : 'Today'}</span>
                </div>
            ) : null}
            <span className="sr">{marks.map((mark) => `${mark.label} ${formatShort(mark.date)}`).join(', ')}</span>
        </div>
    );
}
