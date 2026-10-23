import { Navigate, Route, Routes, useParams } from 'react-router-dom';
import { useSyllabi } from './context/AllSyllabiContext.jsx';
import Layout from './navigation/Layout.jsx';
import Welcome from './Welcome.jsx';
import Overview from './syllabus-tabs/Overview/Overview.jsx';
import Calendar from './syllabus-tabs/Calendar/Calendar.jsx';
import Grades from './syllabus-tabs/Grading/Grading.jsx';
import Staff from './syllabus-tabs/Staff/Staff.jsx';
import More from './syllabus-tabs/More.jsx';
import { useTheme } from './semester/useTheme.js';

function HomeGate() {
    const { courses } = useSyllabi();
    if (!courses.length) return <Welcome />;
    const stored = localStorage.getItem('syllabus:currentId');
    const current = courses.find((course) => course.id === stored) || courses[0];
    return <Navigate to={`/c/${current.id}/overview`} replace />;
}

function LegacyRedirect() {
    const { courses } = useSyllabi();
    const params = useParams();
    const tab = params['*'] === 'grading' || params['*'] === 'what-if' ? 'grades' : (params['*'] || 'overview');
    if (!courses.length) return <Navigate to="/welcome" replace />;
    const stored = localStorage.getItem('syllabus:currentId');
    const current = courses.find((course) => course.id === stored) || courses[0];
    return <Navigate to={`/c/${current.id}/${tab}`} replace />;
}

export default function App() {
    useTheme();
    return (
        <Routes>
            <Route path="/" element={<HomeGate />} />
            <Route path="/welcome" element={<Welcome />} />
            <Route path="/c/:courseId" element={<Layout />}>
                <Route index element={<Navigate to="overview" replace />} />
                <Route path="overview" element={<Overview />} />
                <Route path="calendar" element={<Calendar />} />
                <Route path="grades" element={<Grades />} />
                <Route path="staff" element={<Staff />} />
                <Route path="more" element={<More />} />
            </Route>
            <Route path="*" element={<LegacyRedirect />} />
        </Routes>
    );
}
