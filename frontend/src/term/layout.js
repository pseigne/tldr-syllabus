const CALLOUT_FONT = 15;
const WIDTH_FACTOR = 0.5;
const ASCENT = CALLOUT_FONT * 0.8;
const DESCENT = 4;
const LINE_GAP = 6;
const CLEARANCE = 12;
const LABEL_GAP = 8;
const PAD = 4;
const WEEK_FONT = 11;
const WEEK_ASCENT = WEEK_FONT;
const WEEK_DESCENT = 2;
const WEEK_TO_CELL = 8;
const TOP_PAD = 4;

export function estimateLabelWidth(text, fontSize = CALLOUT_FONT) {
    return String(text || '').length * fontSize * WIDTH_FACTOR;
}

export function desktopGrid({ width, weekCount }) {
    const left = 96;
    const gap = 0.7;
    const natural = Math.max(width - left - 8, 240) / (weekCount + gap + 1.2);
    const cw = Math.max(34, natural);
    const svgWidth = Math.max(width, left + (weekCount + gap + 1.2) * cw + 8);
    const xAt = (index) => left + index * cw;
    return {
        left,
        gap,
        cw,
        svgWidth,
        xAt,
        undatedX: left + (weekCount + gap) * cw,
    };
}

function anchorFor(label, width, boundsWidth) {
    const roomRight = boundsWidth - PAD - label.columnLeft;
    const roomLeft = label.columnRight - PAD;
    const startFits = width <= roomRight && label.columnLeft >= PAD;
    const endFits = width <= roomLeft;
    if (startFits && (!endFits || roomRight >= roomLeft)) return 'start';
    if (endFits) return 'end';
    return roomRight >= roomLeft ? 'start' : 'end';
}

export function layoutCallouts({ labels, boundsWidth }) {
    const ordered = [...labels].sort((a, b) => a.columnLeft - b.columnLeft || a.columnRight - b.columnRight);
    const boxes = ordered.map((label) => {
        const width = estimateLabelWidth(label.text);
        const anchor = anchorFor(label, width, boundsWidth);
        const x = anchor === 'start' ? label.columnLeft : label.columnRight;
        const left = anchor === 'start' ? label.columnLeft : label.columnRight - width;
        return {
            ...label,
            anchor,
            width,
            x,
            left,
            right: left + width,
            center: (label.columnLeft + label.columnRight) / 2,
        };
    });

    const lines = [];
    boxes.forEach((box) => {
        let line = 0;
        while (lines[line] && lines[line].some((other) => box.left < other.right + LABEL_GAP && box.right > other.left - LABEL_GAP)) {
            line += 1;
        }
        if (!lines[line]) lines[line] = [];
        lines[line].push(box);
        box.line = line;
    });

    const lineCount = lines.length;
    const linePitch = ASCENT + DESCENT + LINE_GAP;
    const calloutBlock = lineCount === 0
        ? 0
        : lineCount * (ASCENT + DESCENT) + (lineCount - 1) * LINE_GAP + CLEARANCE;
    const cellTop = Math.ceil(TOP_PAD + calloutBlock + WEEK_ASCENT + WEEK_DESCENT + WEEK_TO_CELL);
    const weekLabelBaseline = cellTop - WEEK_TO_CELL - WEEK_DESCENT;
    const weekLabelTop = weekLabelBaseline - WEEK_ASCENT;

    const placements = boxes.map((box) => {
        const y = weekLabelTop - CLEARANCE - DESCENT - box.line * linePitch;
        return {
            id: box.id,
            x: box.x,
            y,
            anchor: box.anchor,
            line: box.line,
            left: box.left,
            right: box.right,
            top: y - ASCENT,
            bottom: y + DESCENT,
            center: box.center,
        };
    });

    return {
        placements,
        lineCount,
        cellTop,
        weekLabelBaseline,
        weekLabelTop,
        clearance: CLEARANCE,
    };
}

export function placePopover({
    columnLeft,
    columnRight,
    rowTop,
    rowBottom,
    boxWidth,
    boxHeight = Infinity,
    popWidth = 340,
    popHeight = 180,
    phone = false,
    gap = 10,
    margin = 8,
}) {
    const width = phone ? Math.min(popWidth, Math.max(160, boxWidth - margin * 2)) : popWidth;
    if (phone) {
        let top = rowBottom + gap;
        if (top + popHeight > boxHeight - margin) top = rowTop - gap - popHeight;
        if (top < margin) top = rowBottom + gap;
        const coversRow = top < rowBottom && top + popHeight > rowTop;
        if (coversRow) top = rowBottom + gap;
        return { left: margin, top, width, height: popHeight, flipped: false };
    }

    let left = columnRight + gap;
    let flipped = false;
    if (left + width > boxWidth - margin) {
        const flippedLeft = columnLeft - gap - width;
        if (flippedLeft >= margin) {
            left = flippedLeft;
            flipped = true;
        } else {
            const roomRight = boxWidth - margin - columnRight - gap;
            const roomLeft = columnLeft - gap - margin;
            if (roomLeft > roomRight) {
                left = margin;
                flipped = true;
            } else {
                left = Math.max(margin, boxWidth - margin - width);
            }
        }
    }
    let top = rowTop;
    if (Number.isFinite(boxHeight) && top + popHeight > boxHeight - margin) {
        top = Math.max(margin, boxHeight - margin - popHeight);
    }
    return { left, top, width, height: popHeight, flipped };
}
