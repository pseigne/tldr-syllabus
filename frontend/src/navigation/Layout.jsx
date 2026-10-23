import { useEffect, useMemo, useState } from 'react';
import { useSyllabi } from '../context/AllSyllabiContext';
import { ChromeProvider } from '../term/chrome.jsx';
import { buildTerm } from '../term/buildTerm.js';
import TermView from '../term/TermView.jsx';
import Sidebar from './Sidebar/Sidebar';
import '../term/term.css';

export default function Layout() {
    const { allSyllabi } = useSyllabi();
    const [dark, setDark] = useState(() => localStorage.getItem('syllabus:theme') === 'dark');
    const [hovered, setHovered] = useState(null);
    const [uploaderOpen, setUploaderOpen] = useState(false);
    const term = useMemo(() => buildTerm(allSyllabi), [allSyllabi]);

    useEffect(() => {
        localStorage.setItem('syllabus:theme', dark ? 'dark' : 'light');
    }, [dark]);

    return (
        <ChromeProvider value={{
            dark,
            setDark,
            hovered,
            setHovered,
            term,
            openUploader: () => setUploaderOpen(true),
            uploaderOpen,
            closeUploader: () => setUploaderOpen(false),
        }}>
            <div className={`term-shell${dark ? ' dark' : ''}`} data-theme={dark ? 'dark' : 'light'}>
                <Sidebar />
                <TermView />
            </div>
        </ChromeProvider>
    );
}
