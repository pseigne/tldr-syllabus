import { useState } from 'react';
import { dayDiff, relativeLabel, sentenceEvent } from '../lib/format.js';
import { todayFor, viewCourse } from '../lib/courseView.js';
import { Icon } from './Icons.jsx';
import Sheet from './Sheet.jsx';

function nextLine(course) {
    const today = todayFor(course);
    const { next } = viewCourse(course, today);
    if (!next) return 'No more deadlines';
    const days = dayDiff(today, next.date);
    const name = sentenceEvent(next.event).replace(/^Web project /i, '');
    return `${name} in ${relativeLabel(days) || 'the past'}`.replace(' in Today', ' today').replace(' in Tomorrow', ' tomorrow');
}

export default function CourseSwitcher({
    open, phone, anchor, courses, currentId, uploadsEnabled, onClose, onPick, onAdd, onRemove,
}) {
    const [pending, setPending] = useState(null);
    if (!open) return null;
    const course = courses.find((item) => item.id === pending);
    const style = phone || !anchor ? undefined : {
        position: 'fixed',
        top: anchor.bottom + 8,
        left: Math.max(16, Math.min(anchor.left, window.innerWidth - 396)),
    };
    return (
        <Sheet
            open
            variant={phone ? 'sheet' : 'pop'}
            title={course ? (phone ? `Remove ${course.course_code}?` : 'Your courses') : 'Your courses'}
            onClose={() => { setPending(null); onClose(); }}
            style={style}
            footer={course ? (
                <>
                    <button type="button" className="pill quiet" onClick={() => setPending(null)}>Keep it</button>
                    <button type="button" className="pill accent" onClick={() => { onRemove(course.id); setPending(null); }}>Remove course</button>
                </>
            ) : null}
        >
            {course ? (
                <>
                    <p className="h3">Remove {course.course_code} from this browser?</p>
                    <p className="small" style={{ marginTop: 8 }}>
                        Your what-if scores and term dates for it go too. {course.is_demo
                            ? 'You can add the demo courses back from the welcome screen.'
                            : "To get it back you'd upload the PDF again, which counts toward today's limit."}
                    </p>
                </>
            ) : (
                <>
                    {courses.map((item) => {
                        return (
                            <div key={item.id} className={`course${item.id === currentId ? ' on' : ''}`}>
                                <button type="button" onClick={() => onPick(item)} style={{ display: 'contents' }}>
                                    <span className="code">{item.course_code}</span>
                                    <span>
                                        <span>{item.course_title}</span>
                                        <span className="meta" style={{ display: 'block', color: 'var(--muted)', fontSize: 12 }}>{nextLine(item)}</span>
                                    </span>
                                </button>
                                <button type="button" className="ibtn" aria-label={`Options for ${item.course_code}`} onClick={() => setPending(item.id)}>
                                    <Icon name="more" />
                                </button>
                            </div>
                        );
                    })}
                    <div style={{ padding: '8px 12px 4px' }}>
                        <button type="button" className="pill solid" style={{ width: '100%' }} aria-disabled={!uploadsEnabled || undefined} disabled={!uploadsEnabled} onClick={onAdd}>Add a syllabus</button>
                        {!uploadsEnabled ? <p id="uploads-paused" className="small" style={{ marginTop: 8 }}>Uploads are paused. The demo courses are ready.</p> : null}
                    </div>
                </>
            )}
        </Sheet>
    );
}
