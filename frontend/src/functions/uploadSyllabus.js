import { UNREACHABLE, isNetworkFailure, uploadErrorMessage } from './uploadErrors.js';

const API_BASE = (import.meta.env.VITE_SYLLABUS_API_URL || 'https://api.pierceseigne.com').replace(/\/$/, '');

export async function uploadSyllabus(input, onStatus = () => {}) {
    const file = input.files?.[0];
    if (!file) throw new Error('Choose a PDF first.');
    if (!file.name.toLowerCase().endsWith('.pdf')) throw new Error('Choose a PDF file.');
    if (file.size > 10 * 1024 * 1024) throw new Error('The PDF must be 10 MB or smaller.');
    if (navigator.onLine === false) throw new Error(UNREACHABLE);
    onStatus('Starting the analyzer. This can take about a minute after inactivity.');
    const deadline = Date.now() + 100_000;
    let ready = false;
    while (Date.now() < deadline && !ready) {
        try {
            const response = await fetch(`${API_BASE}/health`, { signal: AbortSignal.timeout(15_000) });
            if (response.ok) {
                const health = await response.json();
                if (!health.uploads_enabled) throw new Error('Live uploads are unavailable. You can still try the demo syllabi.');
                ready = true;
            }
        } catch (error) {
            if (error.message.includes('Live uploads')) throw error;
        }
        if (!ready) await new Promise(resolve => setTimeout(resolve, 3000));
    }
    if (!ready) throw new Error('The analyzer could not start. Try again later or explore the demo syllabi.');
    onStatus('Reading and organizing your syllabus...');
    const formData = new FormData();
    formData.append('file', file);
    let response;
    try {
        response = await fetch(`${API_BASE}/upload`, {
            method: 'POST', body: formData, signal: AbortSignal.timeout(210_000),
        });
    } catch (error) {
        if (isNetworkFailure(error)) throw new Error(UNREACHABLE);
        throw error;
    }
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(uploadErrorMessage(response.status, data));
    return data;
}
