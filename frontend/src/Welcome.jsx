import { useState } from 'react';
import { demoCourses, useSyllabi } from './context/AllSyllabiContext.jsx';
import { limitsSentence } from './functions/uploadSyllabus.js';
import { dayDiff, relativeLabel, schoolName, sentenceEvent, termPhrase } from './lib/format.js';
import { todayFor, viewCourse } from './lib/courseView.js';
import { MiniRuler } from './semester/Ruler.jsx';
import UploadSheet from './semester/UploadSheet.jsx';

export default function Welcome() {
    const { uploadsEnabled, limits, addCourse, addDemo, addAllDemos } = useSyllabi();
    const [upload, setUpload] = useState(false);
    const demos = demoCourses();
    return (
        <div>
            <a className="skip" href="#content">Skip to content</a>
            <header className="top"><span className="word">tl;dr syllabus</span></header>
            <header className="ptop"><span className="word">tl;dr syllabus</span></header>
            <main id="content" className="welcome">
                <h1 className="h1" style={{ fontSize: 'clamp(36px, 6vw, 64px)' }}>Your whole term,<br />on one ruler.</h1>
                <p className="lead" style={{ maxWidth: 560, marginTop: 16 }}>Deadlines, grading and staff pulled from your syllabus, each linked back to the page it came from.</p>
                {uploadsEnabled ? (
                    <p className="lead" style={{ marginTop: 28 }}>{limitsSentence(limits || {})}</p>
                ) : (
                    <p id="paused" className="lead" style={{ marginTop: 28 }}><strong>Uploads are paused right now.</strong> New syllabi can't be read; the three demo courses work fully.</p>
                )}
                <div className="actions">
                    {uploadsEnabled ? (
                        <>
                            <button type="button" className="pill solid" onClick={() => setUpload(true)}>Upload a syllabus</button>
                            <button type="button" className="pill quiet" onClick={addAllDemos}>Explore demo courses</button>
                        </>
                    ) : (
                        <>
                            <button type="button" className="pill solid" onClick={addAllDemos}>Explore demo courses</button>
                            <button type="button" className="pill" aria-disabled="true" aria-describedby="paused" onClick={(event) => event.preventDefault()}>Upload a syllabus</button>
                        </>
                    )}
                </div>
                <section className="demo-list">
                    <h2 className="cap">Try a demo course</h2>
                    {demos.map((course) => {
                        const today = todayFor(course);
                        const view = viewCourse(course, today);
                        const next = view.next;
                        const days = next ? dayDiff(today, next.date) : null;
                        return (
                            <button key={course.id} type="button" className="course course-hit" onClick={() => addDemo(course)}>
                                <span className="code">{course.course_code}</span>
                                <span>
                                    <span>{course.course_title}</span>
                                    <span className="meta">{[schoolName(course.university_name), termPhrase(course)].filter(Boolean).join(' · ')}</span>
                                    <span className="meta">{next ? `${sentenceEvent(next.event)} in ${relativeLabel(days)}` : 'No dated deadlines'}</span>
                                </span>
                                <span style={{ width: 120 }} aria-hidden="true"><MiniRuler term={view.term} today={today} marks={view.marks} /></span>
                                <span className="sr">{next ? `${sentenceEvent(next.event)} in ${relativeLabel(days)}` : 'No dated deadlines'}</span>
                            </button>
                        );
                    })}
                </section>
                <p className="foot" style={{ marginTop: 28 }}>Demo courses run on a pretend date, Mon, Mar 2, 2026.</p>
            </main>
            <UploadSheet
                open={upload}
                phone={window.matchMedia('(max-width: 767px)').matches}
                limits={limits}
                onClose={() => setUpload(false)}
                onAdded={(data, file) => { setUpload(false); addCourse(data, file); }}
                onDemos={() => { setUpload(false); addAllDemos(); }}
            />
        </div>
    );
}
