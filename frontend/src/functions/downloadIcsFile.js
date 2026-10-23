import { createEvents } from 'ics';

function nextDay(parts) {
    const date = new Date(parts[0], parts[1] - 1, parts[2] + 1);
    return [date.getFullYear(), date.getMonth() + 1, date.getDate()];
}

function toEvent(event) {
    const parts = event.date.split('-').map(Number);
    const description = event.description || 'Taken from the syllabus.';
    if (event.startTime) {
        const [hours, minutes] = event.startTime.split(':').map(Number);
        const [endHours, endMinutes] = (event.endTime || '').split(':').map(Number);
        const durationMinutes = Number.isFinite(endHours)
            ? Math.max(15, (endHours * 60 + endMinutes) - (hours * 60 + minutes))
            : 60;
        return {
            title: event.title,
            description,
            start: [parts[0], parts[1], parts[2], hours, minutes],
            duration: { hours: Math.floor(durationMinutes / 60), minutes: durationMinutes % 60 },
            recurrenceRule: event.recurrenceRule,
        };
    }
    return {
        title: event.title,
        description,
        start: [parts[0], parts[1], parts[2]],
        end: nextDay(parts),
    };
}

export function downloadIcsFile(filename, events) {
    const usable = (Array.isArray(events) ? events : [events]).filter((event) => event?.title && /^\d{4}-\d{2}-\d{2}$/.test(event.date || ''));
    if (!usable.length) return;
    const { error, value } = createEvents(usable.map(toEvent));
    if (error || !value) return;
    const blob = new Blob([value], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${String(filename || 'syllabus').replace(/[<>:"/\\|?*]+/g, '')}.ics`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
}
