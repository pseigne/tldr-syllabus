export const PALETTE = {
    light: {
        bg: '#faf9f6',
        ink: '#1b1d21',
        ink2: '#53565c',
        ink3: '#8b8d91',
        line: '#e3e1db',
        empty: '#f0eee8',
        hatch: '#cfccc3',
        sel: '#ffffff',
        acc: '#1d4fa0',
        r0: '#e6ecf6',
        r1: '#1d4fa0',
        txtOn: '#ffffff',
    },
    dark: {
        bg: '#121417',
        ink: '#eceae5',
        ink2: '#a9abb0',
        ink3: '#73767c',
        line: '#2a2d32',
        empty: '#1a1d21',
        hatch: '#3a3d42',
        sel: '#1a1d21',
        acc: '#7eaaf5',
        r0: '#1c2636',
        r1: '#8db6ff',
        txtOn: '#0d1320',
    },
};

function channelsOf(color) {
    if (Array.isArray(color)) return color;
    if (color.startsWith('#')) {
        return [1, 3, 5].map((index) => parseInt(color.slice(index, index + 2), 16));
    }
    return color.match(/\d+/g).slice(0, 3).map(Number);
}

function rgb(channels) {
    return `rgb(${channels.join(',')})`;
}

export function mix(a, b, t) {
    const from = channelsOf(a);
    const to = channelsOf(b);
    const channels = from.map((channel, index) => Math.round(channel + (to[index] - channel) * t));
    return rgb(channels);
}

export function ramp(value, palette) {
    const t = Math.pow(Math.min(value, 30) / 30, 0.75);
    return mix(palette.r0, palette.r1, t);
}

function linear(channel) {
    const unit = channel / 255;
    return unit <= 0.04045 ? unit / 12.92 : ((unit + 0.055) / 1.055) ** 2.4;
}

export function luminance(color) {
    const [red, green, blue] = channelsOf(color).map(linear);
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

export function contrastRatio(a, b) {
    const lighter = Math.max(luminance(a), luminance(b));
    const darker = Math.min(luminance(a), luminance(b));
    return (lighter + 0.05) / (darker + 0.05);
}

function nudgeToward(from, toward, text) {
    if (contrastRatio(from, text) >= 4.5) return from;
    let low = 0;
    let high = 1;
    let best = toward;
    for (let step = 0; step < 20; step += 1) {
        const t = (low + high) / 2;
        const mixed = from.map((channel, index) => Math.round(channel + (toward[index] - channel) * t));
        if (contrastRatio(mixed, text) >= 4.5) {
            best = mixed;
            high = t;
        } else {
            low = t;
        }
    }
    return best;
}

function distance(a, b) {
    return Math.hypot(...a.map((channel, index) => channel - b[index]));
}

export function cellPresentation(value, palette) {
    const designed = channelsOf(ramp(value, palette));
    const baseText = channelsOf(palette.ink2);
    const onText = channelsOf(palette.txtOn);
    const towardBase = nudgeToward(designed, channelsOf(palette.r0), baseText);
    const towardEnd = nudgeToward(designed, channelsOf(palette.r1), onText);
    const baseDistance = distance(designed, towardBase);
    const endDistance = distance(designed, towardEnd);
    const useEnd = value >= 14 ? endDistance <= baseDistance : endDistance < baseDistance;
    return {
        fill: rgb(useEnd ? towardEnd : towardBase),
        text: useEnd ? palette.txtOn : palette.ink2,
    };
}

export function cellFill(value, palette) {
    return cellPresentation(value, palette).fill;
}

export function cellTextColor(value, palette) {
    return cellPresentation(value, palette).text;
}
