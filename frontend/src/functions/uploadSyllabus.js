const API_BASE = (import.meta.env.VITE_SYLLABUS_API_URL || 'https://api.pierceseigne.com').replace(/\/$/, '');

export const DEFAULT_LIMITS = { max_mb: 10, max_pages: 30, daily_limit: 3 };

export class UploadError extends Error {
    constructor(code, message, extra = {}) {
        super(message);
        this.name = 'UploadError';
        this.code = code;
        this.extra = extra;
    }
}

export function limitsSentence(limits = DEFAULT_LIMITS) {
    const maxMb = limits.max_mb ?? DEFAULT_LIMITS.max_mb;
    const maxPages = limits.max_pages ?? DEFAULT_LIMITS.max_pages;
    const daily = limits.daily_limit ?? DEFAULT_LIMITS.daily_limit;
    return `PDF only, up to ${maxMb} MB and ${maxPages} pages. ${daily === 3 ? 'Three' : daily} a day.`;
}

export function limitsBits(limits = DEFAULT_LIMITS) {
    const maxMb = limits.max_mb ?? DEFAULT_LIMITS.max_mb;
    const maxPages = limits.max_pages ?? DEFAULT_LIMITS.max_pages;
    const daily = limits.daily_limit ?? DEFAULT_LIMITS.daily_limit;
    return ['PDF only', `Up to ${maxMb} MB`, `Up to ${maxPages} pages`, `${daily} a day`];
}

const COPY = {
    not_syllabus: {
        title: "This doesn't look like a syllabus",
        body: (file) => `We couldn't find course details in ${file}. If it is a syllabus, it may be scanned pages without selectable text.`,
        buttons: ['try', 'demos'],
    },
    not_pdf: {
        title: "That's not a PDF",
        body: () => "Choose a PDF file. Word docs and images aren't supported yet.",
        buttons: ['choose'],
    },
    too_large: {
        title: 'That PDF is over 10 MB',
        body: () => 'Try a smaller export, or remove images from the file.',
        buttons: ['choose'],
    },
    too_long: {
        title: 'That PDF is too long to read',
        body: () => 'We can read up to about 30 pages of text. Try just the syllabus pages.',
        buttons: ['choose'],
    },
    analyzer_asleep: {
        title: "The analyzer didn't start",
        body: () => 'Try again in a few minutes, or explore a demo course.',
        buttons: ['retry', 'demos'],
    },
    timeout: {
        title: 'That took too long',
        body: () => "The analyzer didn't finish in time. Big or image-heavy PDFs take longer. Try again, or try a shorter file.",
        buttons: ['retry', 'cancel'],
    },
    uploads_paused: {
        title: 'Uploads are paused right now',
        body: () => "New syllabi can't be read, but the demo courses work fully.",
        buttons: ['demos'],
    },
    quota: {
        title: "You've read 3 syllabi today",
        body: () => 'You can add more tomorrow. Your courses are saved in this browser.',
        buttons: ['ok'],
    },
    offline: {
        title: "You're offline",
        body: () => 'Check your connection and try again.',
        buttons: ['retry'],
    },
    internal: {
        title: 'Something went wrong on our side',
        body: () => 'Nothing was saved. Try again in a minute.',
        buttons: ['retry'],
    },
    busy: {
        title: 'The analyzer is busy',
        body: () => 'Try again in a moment.',
        buttons: ['retry', 'cancel'],
    },
};

export function describeUploadError(error, fileName = 'that file') {
    const code = error?.code && COPY[error.code] ? error.code : (error?.name === 'TimeoutError' ? 'timeout' : 'internal');
    const entry = COPY[code];
    return {
        code,
        title: entry.title,
        body: entry.body(fileName),
        buttons: entry.buttons,
        saved: false,
    };
}

function throwIfAborted(signal) {
    if (signal?.aborted) {
        throw new DOMException('Aborted', 'AbortError');
    }
}

function delay(ms, signal) {
    return new Promise((resolve, reject) => {
        const timer = setTimeout(resolve, ms);
        const onAbort = () => {
            clearTimeout(timer);
            reject(new DOMException('Aborted', 'AbortError'));
        };
        if (signal) signal.addEventListener('abort', onAbort, { once: true });
    });
}

export async function fetchHealth(signal) {
    const response = await fetch(`${API_BASE}/health`, { signal });
    if (!response.ok) throw new UploadError('internal', 'Health check failed');
    return response.json();
}

function statusCode(status) {
    if (status === 413) return 'too_large';
    if (status === 504) return 'timeout';
    if (status === 429) return 'quota';
    if (status === 503) return 'uploads_paused';
    if (status >= 500) return 'internal';
    return 'not_syllabus';
}

export async function uploadSyllabus(file, { onPhase = () => {}, signal, limits = DEFAULT_LIMITS } = {}) {
    onPhase('checking', { elapsed: 0 });
    throwIfAborted(signal);
    if (!file) throw new UploadError('not_pdf', "That's not a PDF.");
    if (!file.name.toLowerCase().endsWith('.pdf') && file.type && file.type !== 'application/pdf') {
        throw new UploadError('not_pdf', "That's not a PDF.");
    }
    if (!file.name.toLowerCase().endsWith('.pdf')) throw new UploadError('not_pdf', "That's not a PDF.");
    const maxBytes = (limits.max_mb ?? DEFAULT_LIMITS.max_mb) * 1024 * 1024;
    if (file.size > maxBytes) throw new UploadError('too_large', 'That PDF is over 10 MB.');

    onPhase('waking', { elapsed: 0 });
    const deadline = Date.now() + 100_000;
    let ready = false;
    while (Date.now() < deadline && !ready) {
        throwIfAborted(signal);
        try {
            const poll = signal ? AbortSignal.any([signal, AbortSignal.timeout(15_000)]) : AbortSignal.timeout(15_000);
            const health = await fetchHealth(poll);
            if (!health.uploads_enabled) throw new UploadError('uploads_paused', 'Uploads are paused right now.');
            ready = true;
        } catch (error) {
            if (error?.name === 'AbortError') throw error;
            if (error instanceof UploadError && error.code === 'uploads_paused') throw error;
            if (typeof navigator !== 'undefined' && navigator.onLine === false) {
                throw new UploadError('offline', "You're offline.");
            }
        }
        if (!ready) await delay(3000, signal);
    }
    if (!ready) throw new UploadError('analyzer_asleep', "The analyzer didn't start.");

    onPhase('reading', { elapsed: 0 });
    const formData = new FormData();
    formData.append('file', file);
    const timeout = AbortSignal.timeout(210_000);
    const requestSignal = signal ? AbortSignal.any([signal, timeout]) : timeout;
    let response;
    try {
        response = await fetch(`${API_BASE}/upload`, { method: 'POST', body: formData, signal: requestSignal });
    } catch (error) {
        if (error?.name === 'AbortError') {
            if (signal?.aborted) throw error;
            throw new UploadError('timeout', 'That took too long.');
        }
        if (error?.name === 'TimeoutError') throw new UploadError('timeout', 'That took too long.');
        throw new UploadError('offline', "You're offline.");
    }
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
        throw new UploadError(data.code || statusCode(response.status), data.message || data.error || 'Something went wrong', data);
    }
    return data;
}
