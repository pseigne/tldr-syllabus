import { useId } from 'react';
import { cellFill } from './palette.js';

export default function WeekSpark({ course, weeks, palette }) {
    const hatchId = `spark-${useId().replace(/:/g, '')}`;
    const undated = course.undated.reduce((sum, item) => sum + item.weight, 0);
    const width = weeks.length * 10.2 + 16;

    return (
        <svg viewBox={`0 0 ${width} 12`} preserveAspectRatio="none" aria-hidden="true">
            <defs>
                <pattern id={hatchId} width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                    <line x1="0" y1="0" x2="0" y2="3" stroke={palette.hatch} strokeWidth="2" />
                </pattern>
            </defs>
            {weeks.map((week, index) => {
                const value = course.weekly[index] || 0;
                return (
                    <rect
                        key={week.n}
                        x={index * 10.2}
                        y="0"
                        width="9"
                        height="12"
                        rx="2"
                        fill={week.brk ? 'none' : value ? cellFill(value, palette) : palette.empty}
                        stroke={week.brk ? palette.hatch : 'none'}
                        strokeDasharray={week.brk ? '2 1.5' : undefined}
                    />
                );
            })}
            <rect
                x={weeks.length * 10.2 + 5}
                y="0"
                width="9"
                height="12"
                rx="2"
                fill={undated ? `url(#${hatchId})` : palette.empty}
            />
        </svg>
    );
}
