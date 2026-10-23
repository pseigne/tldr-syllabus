import { useEffect, useId, useRef, useState } from 'react';
import { orderCourses } from './buildTerm.js';
import { collisions } from './collisions.js';
import { cellLabel } from './format.js';
import { desktopGrid, layoutCallouts } from './layout.js';
import { cellFill, cellTextColor } from './palette.js';

function Hatch({ id, color }) {
    return (
        <pattern id={id} width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="5" stroke={color} strokeWidth="2" />
        </pattern>
    );
}

export default function Heatmap({ term, selectedIndex, hoveredCode, palette, phone, onOpen, onClose, onAdd, children }) {
    const box = useRef(null);
    const [width, setWidth] = useState(720);
    const hatchId = `hatch-${useId().replace(/:/g, '')}`;
    const rows = orderCourses(term.courses, selectedIndex);
    const found = collisions(term);

    useEffect(() => {
        const element = box.current;
        if (!element) return undefined;
        const measure = () => setWidth(element.clientWidth || 720);
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(element);
        return () => observer.disconnect();
    }, []);

    const openFrom = (event, week) => {
        const bounds = box.current.getBoundingClientRect();
        const rect = event.currentTarget.getBoundingClientRect();
        const chart = box.current.querySelector('.ghost-row') || box.current.querySelector('svg');
        const chartBottom = chart.getBoundingClientRect().bottom - bounds.top;
        onOpen(week, {
            columnLeft: rect.left - bounds.left,
            columnRight: rect.right - bounds.left,
            rowTop: rect.top - bounds.top,
            rowBottom: rect.bottom - bounds.top,
            gridBottom: chartBottom,
            boxWidth: bounds.width,
            boxHeight: bounds.height,
        });
    };

    const cellProps = (week) => ({
        className: 'cell',
        tabIndex: 0,
        role: 'button',
        'data-week': week.n,
        onMouseEnter: (event) => {
            if (!phone) openFrom(event, week);
        },
        onMouseLeave: () => {
            if (!phone) onClose();
        },
        onClick: (event) => openFrom(event, week),
        onKeyDown: (event) => {
            if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                openFrom(event, week);
            }
        },
    });

    return (
        <div className="heat" ref={box} data-testid="heatmap">
            {phone
                ? <Phone rows={rows} term={term} found={found} width={width} palette={palette} hatchId={hatchId} selectedCode={rows[0]?.code} hoveredCode={hoveredCode} cellProps={cellProps} />
                : <Desktop rows={rows} term={term} found={found} width={width} palette={palette} hatchId={hatchId} selectedCode={rows[0]?.code} hoveredCode={hoveredCode} cellProps={cellProps} />}
            {term.oneCourse ? (
                <button type="button" className="ghost-row" onClick={onAdd}>
                    Add another syllabus to see its weeks here
                </button>
            ) : null}
            {children}
        </div>
    );
}

function Desktop({ rows, term, found, width, palette, hatchId, selectedCode, hoveredCode, cellProps }) {
    const weeks = term.weeks;
    const grid = desktopGrid({ width, weekCount: weeks.length });
    const { cw, svgWidth, xAt, undatedX } = grid;
    const showTogether = rows.length > 1;
    const layout = layoutCallouts({
        labels: found.map((callout) => ({
            id: callout.week.n,
            text: callout.annotation,
            columnLeft: xAt(callout.week.n - 1),
            columnRight: xAt(callout.week.n - 1) + cw,
        })),
        boundsWidth: svgWidth,
    });
    const top = layout.cellTop;
    const heights = rows.map((course) => (course.code === selectedCode ? 54 : 38));
    const stacked = heights.reduce((acc, height) => ({
        y: acc.y + height + 6,
        positions: [...acc.positions, acc.y],
    }), { y: top, positions: [] });
    const ys = stacked.positions;
    const togetherH = 44;
    const togetherTop = stacked.y + (showTogether ? 14 : 0);
    const height = showTogether ? togetherTop + togetherH + 28 : stacked.y + 8;
    const totals = weeks.map((_, index) => term.courses.reduce((sum, course) => sum + (course.weekly[index] || 0), 0));
    const peak = Math.max(...totals, 0);
    const placed = new Map(layout.placements.map((placement) => [placement.id, placement]));

    return (
        <svg width={svgWidth} height={height} role="group" aria-label="Share of each course grade due by week">
            <defs><Hatch id={hatchId} color={palette.hatch} /></defs>
            {found.map((callout) => {
                const placement = placed.get(callout.week.n);
                const last = rows.length - 1;
                const ringTop = top - 3;
                const stemTop = placement.bottom + 2;
                const blocker = layout.placements.find((other) => (
                    other.id !== placement.id
                    && placement.x > other.left
                    && placement.x < other.right
                    && other.top < ringTop
                    && other.bottom > stemTop
                ));
                const stemBottom = blocker ? Math.min(ringTop, blocker.top - 2) : ringTop;
                return (
                    <g key={callout.week.n}>
                        {stemBottom > stemTop + 4 ? (
                            <line x1={placement.x} x2={placement.x} y1={stemTop} y2={stemBottom} stroke={palette.ink} strokeWidth="1" />
                        ) : null}
                        <text className="ann" x={placement.x} y={placement.y} textAnchor={placement.anchor} fontSize="15" fill={palette.ink}>
                            {callout.annotation}
                        </text>
                        <rect
                            className="ring"
                            x={xAt(callout.week.n - 1) - 2}
                            y={top - 3}
                            width={cw + 2}
                            height={ys[last] + heights[last] - top + 6}
                            rx="6"
                            fill="none"
                            stroke={palette.ink}
                            strokeWidth="1.25"
                        />
                    </g>
                );
            })}
            {rows.map((course, row) => {
                const y = ys[row];
                const rowHeight = heights[row];
                const mine = course.code === selectedCode;
                const dim = hoveredCode && hoveredCode !== course.code;
                const undated = course.undated.reduce((sum, item) => sum + item.weight, 0);
                return (
                    <g key={course.code} className="row-in" style={{ animationDelay: `${row * 0.15}s`, opacity: dim ? 0.28 : 1, transition: 'opacity .2s' }}>
                        <text x="0" y={y + rowHeight / 2 + 5} fontSize={mine ? 15 : 13} fontWeight={mine ? 600 : 400} fill={mine ? palette.ink : palette.ink2}>
                            {course.code}
                        </text>
                        {weeks.map((week, index) => {
                            const value = course.weekly[index] || 0;
                            const label = cellLabel(value);
                            const show = label && (mine || value >= 10);
                            const x = xAt(index) + 1.5;
                            return (
                                <g key={week.n} {...cellProps(week)} data-course={course.code} aria-label={`${course.code}, week of ${week.label}${label ? `, ${label} percent` : ', nothing due'}`}>
                                    <rect
                                        x={x}
                                        y={y}
                                        width={cw - 3}
                                        height={rowHeight}
                                        rx="5"
                                        fill={week.brk ? `url(#${hatchId})` : value ? cellFill(value, palette) : palette.empty}
                                    />
                                    {show ? (
                                        <text
                                            x={x + (cw - 3) / 2}
                                            y={y + rowHeight / 2 + (mine && value >= 10 ? 6 : 4)}
                                            textAnchor="middle"
                                            fontSize={mine && value >= 10 ? 16 : 11}
                                            fontWeight={value >= 10 ? 600 : 400}
                                            fill={cellTextColor(value, palette)}
                                        >
                                            {label}
                                        </text>
                                    ) : null}
                                </g>
                            );
                        })}
                        <g {...cellProps({ n: 'nodate', label: 'no date', brk: false, nodate: true })} data-kind="nodate" data-course={course.code} aria-label={`${course.code}, no date, ${Math.round(undated)} percent`}>
                            <rect x={undatedX} y={y} width={cw * 1.2} height={rowHeight} rx="5" fill={undated ? `url(#${hatchId})` : palette.empty} stroke={undated ? palette.hatch : 'none'} />
                            {undated ? (
                                <text x={undatedX + cw * 0.6} y={y + rowHeight / 2 + 5} textAnchor="middle" fontSize={mine ? 14 : 12} fontWeight="600" fill={palette.ink}>
                                    {Math.round(undated)}
                                </text>
                            ) : null}
                        </g>
                    </g>
                );
            })}
            {weeks.map((week, index) => (
                <text key={week.n} x={xAt(index) + cw / 2} y={layout.weekLabelBaseline} textAnchor="middle" fontSize="11" fill={week.brk ? palette.ink3 : palette.ink2}>
                    {week.brk ? 'break' : week.label.replace(' ', '\u00a0')}
                </text>
            ))}
            <text x={undatedX + cw * 0.6} y={layout.weekLabelBaseline} textAnchor="middle" fontSize="11" fill={palette.ink2}>no date</text>
            {showTogether ? (
                <g>
                    <text x="0" y={togetherTop + togetherH - 14} fontSize="12" fill={palette.ink3}>Together</text>
                    <text x="0" y={togetherTop + togetherH} fontSize="11" fill={palette.ink3}>{`points of ${term.totalPoints}`}</text>
                    <line x1={grid.left} x2={xAt(weeks.length)} y1={togetherTop + togetherH} y2={togetherTop + togetherH} stroke={palette.line} />
                    {totals.map((value, index) => {
                        const bar = peak ? (value / peak) * togetherH : 0;
                        const hot = value > 0 && value === peak;
                        return (
                            <g key={weeks[index].n}>
                                <rect x={xAt(index) + cw * 0.3} y={togetherTop + togetherH - bar} width={cw * 0.4} height={bar} rx="1.5" fill={hot ? palette.acc : palette.ink3} />
                                {value >= 15 ? (
                                    <text x={xAt(index) + cw / 2} y={togetherTop + togetherH - bar - 5} textAnchor="middle" fontSize="11" fontWeight={hot ? 600 : 400} fill={hot ? palette.acc : palette.ink2}>
                                        {Math.round(value)}
                                    </text>
                                ) : null}
                            </g>
                        );
                    })}
                </g>
            ) : null}
        </svg>
    );
}

function Phone({ rows, term, found, width, palette, hatchId, selectedCode, hoveredCode, cellProps }) {
    const showTogether = rows.length > 1;
    const left = 58;
    const gutter = showTogether ? 46 : 8;
    const cw = Math.max(52, (width - left - gutter) / Math.max(rows.length, 1));
    const rowHeight = 30;
    const lines = [];
    term.weeks.forEach((week, index) => {
        lines.push({ week, index });
        const callout = found.find((entry) => entry.week.n === week.n);
        if (callout) lines.push({ callout });
    });
    lines.push({ undated: true });
    const height = 36 + lines.length * (rowHeight + 4) + 8;
    const totals = term.weeks.map((_, index) => term.courses.reduce((sum, course) => sum + (course.weekly[index] || 0), 0));
    const peak = Math.max(...totals, 0);
    const rowTops = [...lines.keys()].map((index) => 36 + index * (rowHeight + 4));
    const svgWidth = Math.max(width, left + cw * rows.length + gutter);
    const labelSpace = 22;
    const barMax = Math.max(16, gutter - labelSpace - 4);

    return (
        <svg width={svgWidth} height={height} role="group" aria-label="Share of each course grade due by week">
            <defs><Hatch id={hatchId} color={palette.hatch} /></defs>
            {rows.map((course, index) => (
                <text key={course.code} x={left + index * cw + cw / 2} y="20" textAnchor="middle" fontSize="12" fontWeight={course.code === selectedCode ? 600 : 400} fill={course.code === selectedCode ? palette.ink : palette.ink2}>
                    {course.code}
                </text>
            ))}
            {showTogether ? <text x={svgWidth} y="20" textAnchor="end" fontSize="11" fill={palette.ink3}>together</text> : null}
            {lines.map((line, lineIndex) => {
                const rowY = rowTops[lineIndex];
                if (line.callout) {
                    return (
                        <text key={`ann-${line.callout.week.n}`} className="ann" x={left} y={rowY + 19} fontSize="14" fill={palette.ink}>
                            {line.callout.phone}
                        </text>
                    );
                }
                if (line.undated) {
                    return (
                        <g key="nodate">
                            <text x="0" y={rowY + 20} fontSize="12" fill={palette.ink2}>No date</text>
                            {rows.map((course, index) => {
                                const undated = course.undated.reduce((sum, item) => sum + item.weight, 0);
                                return (
                                    <g key={course.code} {...cellProps({ n: 'nodate', label: 'no date', brk: false, nodate: true })} data-kind="nodate" data-course={course.code}>
                                        <rect x={left + index * cw + 2} y={rowY} width={cw - 4} height={rowHeight} rx="5" fill={undated ? `url(#${hatchId})` : palette.empty} stroke={undated ? palette.hatch : 'none'} />
                                        {undated ? (
                                            <text x={left + index * cw + cw / 2} y={rowY + 20} textAnchor="middle" fontSize="12" fontWeight="600" fill={palette.ink}>
                                                {Math.round(undated)}
                                            </text>
                                        ) : null}
                                    </g>
                                );
                            })}
                        </g>
                    );
                }
                const { week, index } = line;
                const total = totals[index];
                const bar = peak ? (total / peak) * barMax : 0;
                const hot = total > 0 && total === peak;
                const barRight = svgWidth - (showTogether ? labelSpace : 0);
                return (
                    <g key={week.n}>
                        <text x="0" y={rowY + 20} fontSize="12" fill={palette.ink2}>{week.brk ? 'Break' : week.label}</text>
                        {rows.map((course, column) => {
                            const value = course.weekly[index] || 0;
                            const label = cellLabel(value);
                            const x = left + column * cw + 2;
                            const dim = hoveredCode && hoveredCode !== course.code;
                            return (
                                <g key={course.code} {...cellProps(week)} data-course={course.code} opacity={dim ? 0.28 : 1} aria-label={`${course.code}, week of ${week.label}${label ? `, ${label} percent` : ''}`}>
                                    <rect x={x} y={rowY} width={cw - 4} height={rowHeight} rx="5" fill={week.brk ? `url(#${hatchId})` : value ? cellFill(value, palette) : palette.empty} />
                                    {label ? (
                                        <text x={x + (cw - 4) / 2} y={rowY + 20} textAnchor="middle" fontSize="12" fontWeight={value >= 10 ? 600 : 400} fill={cellTextColor(value, palette)}>
                                            {label}
                                        </text>
                                    ) : null}
                                </g>
                            );
                        })}
                        {showTogether ? (
                            <g>
                                <rect x={barRight - bar} y={rowY + rowHeight / 2 - 3} width={bar} height="6" rx="2" fill={hot ? palette.acc : palette.ink3} />
                                {total >= 15 ? (
                                    <text x={svgWidth - 1} y={rowY + 20} textAnchor="end" fontSize="11" fontWeight={hot ? 600 : 400} fill={hot ? palette.acc : palette.ink2}>
                                        {Math.round(total)}
                                    </text>
                                ) : null}
                            </g>
                        ) : null}
                    </g>
                );
            })}
        </svg>
    );
}
