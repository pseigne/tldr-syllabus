import { useEffect, useSyncExternalStore } from 'react';

const KEY = 'syllabus:theme';
let mode = typeof localStorage === 'undefined' ? 'system' : (localStorage.getItem(KEY) || 'system');
const listeners = new Set();

function subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
}

function currentMode() {
    return mode;
}

export function resolveTheme(choice) {
    if (choice === 'dark' || choice === 'light') return choice;
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function applyTheme(choice) {
    document.documentElement.dataset.theme = resolveTheme(choice);
    document.documentElement.dataset.themeChoice = choice;
}

function emit(next) {
    mode = next;
    localStorage.setItem(KEY, next);
    applyTheme(next);
    listeners.forEach((listener) => listener());
}

export function useTheme() {
    const choice = useSyncExternalStore(subscribe, currentMode, () => 'system');
    useEffect(() => {
        applyTheme(choice);
        if (choice !== 'system') return undefined;
        const media = window.matchMedia('(prefers-color-scheme: dark)');
        const onChange = () => applyTheme('system');
        media.addEventListener('change', onChange);
        return () => media.removeEventListener('change', onChange);
    }, [choice]);
    return { mode: choice, setMode: emit };
}

export function usePhone() {
    const query = '(max-width: 767px)';
    const subscribeMedia = (listener) => {
        const media = window.matchMedia(query);
        media.addEventListener('change', listener);
        return () => media.removeEventListener('change', listener);
    };
    return useSyncExternalStore(subscribeMedia, () => window.matchMedia(query).matches, () => false);
}

export function useReducedMotion() {
    const query = '(prefers-reduced-motion: reduce)';
    const subscribeMedia = (listener) => {
        const media = window.matchMedia(query);
        media.addEventListener('change', listener);
        return () => media.removeEventListener('change', listener);
    };
    return useSyncExternalStore(subscribeMedia, () => window.matchMedia(query).matches, () => false);
}
