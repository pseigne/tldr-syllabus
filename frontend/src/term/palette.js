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

export function mix(a, b, t) {
    const parse = (hex) => [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16));
    const from = parse(a);
    const to = parse(b);
    const channels = from.map((channel, index) => Math.round(channel + (to[index] - channel) * t));
    return `rgb(${channels.join(',')})`;
}

export function ramp(value, palette) {
    const t = Math.pow(Math.min(value, 30) / 30, 0.75);
    return mix(palette.r0, palette.r1, t);
}
