export const UNREACHABLE = 'Couldn’t reach the server. Check your connection and try again.';

export function isNetworkFailure(error) {
    return error instanceof TypeError && error.name !== 'AbortError' && error.name !== 'TimeoutError';
}

export function resetTime(resetAt, { locale, timeZone } = {}) {
    const when = new Date(resetAt);
    if (!resetAt || Number.isNaN(when.getTime())) return '';
    return when.toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit', timeZone });
}

export function uploadErrorMessage(status, data = {}, options = {}) {
    const base = data.error || data.message || 'The analyzer is unavailable. Try a demo syllabus instead.';
    if (status === 429 && data.code === 'quota') {
        const time = resetTime(data.reset_at, options);
        return time ? `${base} You can upload more after ${time}.` : base;
    }
    return base;
}
