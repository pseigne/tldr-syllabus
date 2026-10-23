import { useState } from 'react';
import { NavLink, Outlet, useNavigate, useParams } from 'react-router-dom';
import { useSyllabi } from '../context/AllSyllabiContext.jsx';
import { formatShort, shortCode, shortTerm } from '../lib/format.js';
import { todayFor } from '../lib/courseView.js';
import CourseSwitcher from '../semester/CourseSwitcher.jsx';
import { Icon } from '../semester/Icons.jsx';
import { Toast } from '../semester/Sheet.jsx';
import UploadSheet from '../semester/UploadSheet.jsx';
import { usePhone } from '../semester/useTheme.js';

const TABS = [
    ['overview', 'Overview', 'overview'],
    ['calendar', 'Calendar', 'calendar'],
    ['grades', 'Grades', 'grades'],
    ['staff', 'Staff', 'staff'],
    ['more', 'More', 'menu'],
];

export default function Layout() {
    const phone = usePhone();
    const navigate = useNavigate();
    const { courseId } = useParams();
    const { courses, uploadsEnabled, limits, addCourse, addAllDemos, removeCourse, toast, pauseToast, resumeToast } = useSyllabi();
    const course = courses.find((item) => item.id === courseId);
    const [switcher, setSwitcher] = useState(false);
    const [anchor, setAnchor] = useState(null);
    const [upload, setUpload] = useState(false);
    if (!course) {
        return <main className="wrap"><p>That course isn't in this browser.</p></main>;
    }
    const today = todayFor(course);
    const openSwitcher = (event) => {
        setAnchor(event.currentTarget.getBoundingClientRect());
        setSwitcher(true);
    };
    return (
        <div>
            <a className="skip" href="#content">Skip to content</a>
            <header className="top">
                <button type="button" className="switch" aria-haspopup="dialog" aria-expanded={switcher} onClick={openSwitcher}>
                    <b>{shortCode(course.course_code)}</b>
                    <span>{course.course_title}</span>
                    <Icon name="chevron" />
                </button>
                <nav className="seg" aria-label="Sections">
                    {TABS.map(([path, label]) => (
                        <NavLink key={path} to={`/c/${course.id}/${path}`} className={({ isActive }) => (isActive ? 'on' : undefined)}>
                            {label}
                        </NavLink>
                    ))}
                </nav>
                {course.is_demo ? <span className="demo">Demo course · today is {formatShort(today)}</span> : <span className="demo" />}
            </header>
            <header className="ptop">
                <button type="button" className="switch" aria-haspopup="dialog" aria-expanded={switcher} onClick={openSwitcher}>
                    <b>{shortCode(course.course_code)}</b>
                    <span>{shortTerm(course)}</span>
                    <Icon name="chevron" />
                </button>
                {course.is_demo ? <span className="demo">Demo · {formatShort(today)}</span> : null}
            </header>
            <main id="content" className="wrap"><Outlet /></main>
            <nav className="tabbar" aria-label="Sections">
                {TABS.map(([path, label, icon]) => (
                    <NavLink key={path} to={`/c/${course.id}/${path}`} className={({ isActive }) => (isActive ? 'on' : undefined)}>
                        <Icon name={icon} size={22} />
                        {label}
                    </NavLink>
                ))}
            </nav>
            <CourseSwitcher
                open={switcher}
                phone={phone}
                anchor={anchor}
                courses={courses}
                currentId={course.id}
                uploadsEnabled={uploadsEnabled}
                onClose={() => setSwitcher(false)}
                onPick={(item) => {
                    const tab = window.location.hash.match(/\/(overview|calendar|grades|staff|more)(?:$|[/?#])/)?.[1] || 'overview';
                    setSwitcher(false);
                    navigate(`/c/${item.id}/${tab}`);
                }}
                onAdd={() => { setSwitcher(false); setUpload(true); }}
                onRemove={(id) => { setSwitcher(false); removeCourse(id); }}
            />
            <UploadSheet
                open={upload}
                phone={phone}
                limits={limits}
                onClose={() => setUpload(false)}
                onAdded={(data, file) => { setUpload(false); addCourse(data, file); }}
                onDemos={() => { setUpload(false); addAllDemos(); }}
            />
            <Toast toast={toast ? { message: toast.message, action: toast.action, actionLabel: 'Undo' } : null} onPause={pauseToast} onResume={resumeToast} />
        </div>
    );
}
