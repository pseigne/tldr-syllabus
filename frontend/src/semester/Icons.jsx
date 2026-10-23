export function Icon({ name, size = 16 }) {
    const common = {
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.7,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': true,
        width: size,
        height: size,
    };
    const paths = {
        chevron: <path d="m7 10 5 5 5-5" />,
        close: <><path d="M6 6l12 12" /><path d="M18 6 6 18" /></>,
        check: <path d="m5 12 5 5L20 7" />,
        mail: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></>,
        copy: <><rect x="9" y="9" width="11" height="11" rx="2" /><path d="M5 15V5h10" /></>,
        more: <><circle cx="6" cy="12" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="18" cy="12" r="1" /></>,
        stop: <rect x="6" y="6" width="12" height="12" rx="1" />,
        warn: <><path d="M12 4 3 19h18L12 4z" /><path d="M12 10v4" /><path d="M12 17h.01" /></>,
        overview: <><rect x="4" y="4" width="7" height="7" rx="1" /><rect x="13" y="4" width="7" height="7" rx="1" /><rect x="4" y="13" width="7" height="7" rx="1" /><rect x="13" y="13" width="7" height="7" rx="1" /></>,
        calendar: <><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M8 3v4M16 3v4M4 10h16" /></>,
        grades: <><path d="M5 19V9" /><path d="M12 19V5" /><path d="M19 19v-7" /></>,
        staff: <><path d="M8 13a3 3 0 1 0-3-3 3 3 0 0 0 3 3z" /><path d="M16 13a2.5 2.5 0 1 0-2.5-2.5A2.5 2.5 0 0 0 16 13z" /><path d="M3 19c.6-2 2.4-3 5-3s4.4 1 5 3" /><path d="M14 16c.4-1.2 1.6-2 3.2-2 1.8 0 3 .8 3.8 2" /></>,
        userPlus: <><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M19 8v6" /><path d="M22 11h-6" /></>,
        menu: <><path d="M5 7h14" /><path d="M5 12h14" /><path d="M5 17h14" /></>,
    };
    return <svg {...common}>{paths[name]}</svg>;
}
