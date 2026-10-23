/* eslint react-refresh/only-export-components: off -- Context module exports the provider and hooks together. */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import cs571 from '../assets/tests/cs571.json';
import econ from '../assets/tests/econ.json';
import english from '../assets/tests/english.json';
import { fetchHealth } from '../functions/uploadSyllabus.js';
import { saveSyllabi } from '../functions/saveSyllabi.js';
import { importPdfDataUrl, savePdfBlob } from '../lib/pdfStore.js';
import { migrateSyllabus, readStoredSyllabi } from '../lib/schema.js';

const DEMO_FILES = [cs571, econ, english];
const SyllabiContext = createContext(null);

export function demoCourses() {
    return DEMO_FILES.map((file) => migrateSyllabus({ ...file, is_demo: true }));
}

export function SyllabiProvider({ children }) {
    const navigate = useNavigate();
    const [courses, setCourses] = useState(() => readStoredSyllabi().map((item) => item.course));
    const [toast, setToast] = useState(null);
    const [health, setHealth] = useState(null);
    const timer = useRef(null);

    useEffect(() => {
        const stored = readStoredSyllabi();
        stored.forEach((item) => {
            if (item.pdf) void importPdfDataUrl(item.course.id, item.pdf).catch(() => {});
        });
        if (stored.some((item) => item.pdf)) saveSyllabi(stored.map((item) => item.course));
    }, []);

    useEffect(() => {
        const controller = new AbortController();
        fetchHealth(controller.signal).then(setHealth).catch(() => setHealth({ uploads_enabled: false }));
        return () => controller.abort();
    }, []);

    const persist = useCallback((next) => {
        setCourses(next);
        saveSyllabi(next);
    }, []);

    const clearToastLater = useCallback(() => {
        clearTimeout(timer.current);
        timer.current = setTimeout(() => setToast(null), 6000);
    }, []);

    const showToast = useCallback((message, action) => {
        setToast({ message, action });
        clearToastLater();
    }, [clearToastLater]);

    const openCourse = useCallback((course) => {
        localStorage.setItem('syllabus:currentId', course.id);
        navigate(`/c/${course.id}/overview`);
    }, [navigate]);

    const addCourse = useCallback((data, file) => {
        const course = migrateSyllabus({ ...data, is_demo: false, id: `up-${Date.now()}` });
        if (file) void savePdfBlob(course.id, file).catch(() => {});
        persist([...courses, course]);
        showToast(`${course.course_code || 'Course'} added`);
        openCourse(course);
        return course;
    }, [courses, openCourse, persist, showToast]);

    const addDemo = useCallback((source) => {
        const course = migrateSyllabus({ ...source, is_demo: true });
        const existing = courses.find((item) => item.id === course.id);
        if (existing) {
            openCourse(existing);
            return existing;
        }
        persist([...courses, course]);
        openCourse(course);
        return course;
    }, [courses, openCourse, persist]);

    const addAllDemos = useCallback(() => {
        const next = [...courses];
        let first = null;
        demoCourses().forEach((course) => {
            if (!first) first = next.find((item) => item.id === course.id) || course;
            if (!next.some((item) => item.id === course.id)) next.push(course);
        });
        persist(next);
        if (first) openCourse(first);
    }, [courses, openCourse, persist]);

    const updateCourse = useCallback((id, updater) => {
        persist(courses.map((course) => (course.id === id ? updater(course) : course)));
    }, [courses, persist]);

    const removeCourse = useCallback((id) => {
        const index = courses.findIndex((course) => course.id === id);
        if (index < 0) return;
        const removed = courses[index];
        const next = courses.filter((course) => course.id !== id);
        persist(next);
        const fallback = next[Math.min(index, next.length - 1)];
        if (fallback) openCourse(fallback);
        else navigate('/welcome');
        showToast(`${removed.course_code || 'Course'} removed`, () => {
            const restored = [...next];
            restored.splice(Math.min(index, restored.length), 0, removed);
            persist(restored);
            openCourse(removed);
            setToast(null);
        });
    }, [courses, navigate, openCourse, persist, showToast]);

    const value = useMemo(() => ({
        courses,
        toast,
        health,
        uploadsEnabled: health?.uploads_enabled === true,
        limits: health,
        addCourse,
        addDemo,
        addAllDemos,
        updateCourse,
        removeCourse,
        showToast,
        dismissToast: () => setToast(null),
        pauseToast: () => clearTimeout(timer.current),
        resumeToast: () => { if (toast) clearToastLater(); },
    }), [addAllDemos, addCourse, addDemo, clearToastLater, courses, health, removeCourse, showToast, toast, updateCourse]);

    return <SyllabiContext.Provider value={value}>{children}</SyllabiContext.Provider>;
}

export function useSyllabi() {
    return useContext(SyllabiContext);
}

export function useCurrentSyllabus() {
    const { courses } = useSyllabi();
    const { courseId } = useParams();
    if (courseId) return courses.find((course) => course.id === courseId) || null;
    const stored = localStorage.getItem('syllabus:currentId');
    return courses.find((course) => course.id === stored) || null;
}

export default SyllabiContext;
