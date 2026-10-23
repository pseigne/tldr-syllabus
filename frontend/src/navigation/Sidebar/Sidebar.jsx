import { useState } from 'react';
import { saveSyllabi } from '../../functions/saveSyllabi';
import { useSyllabi } from '../../context/AllSyllabiContext';
import { useChrome } from '../../term/chrome.jsx';
import { PALETTE } from '../../term/palette.js';
import WeekSpark from '../../term/WeekSpark.jsx';
import UploadSyllabusModal from './UploadSyllabusModal';

export default function Sidebar() {
    const { allSyllabi, setAllSyllabi, setCurrentSyllabusIndex, currentIndex } = useSyllabi();
    const { term, dark, setHovered } = useChrome();
    const [showModal, setShowModal] = useState(false);
    const palette = dark ? PALETTE.dark : PALETTE.light;

    const changeSyllabus = (index) => {
        setCurrentSyllabusIndex(index);
        localStorage.setItem('syllabus:currentSyllabusIndex', index);
    };

    const handleSyllabusAdded = (data) => {
        const updatedSyllabi = [...allSyllabi, data];
        setAllSyllabi(updatedSyllabi);
        saveSyllabi(updatedSyllabi);
        changeSyllabus(updatedSyllabi.length - 1);
    };

    const handleRemoveSyllabus = (indexToRemove) => {
        const course = allSyllabi[indexToRemove];
        const courseName = course?.course_code ?? 'this syllabus';
        if (!window.confirm(`Remove ${courseName}?`)) return;

        const updatedSyllabi = allSyllabi.filter((_, index) => index !== indexToRemove);
        setAllSyllabi(updatedSyllabi);
        saveSyllabi(updatedSyllabi);

        let nextIndex = currentIndex;
        if (updatedSyllabi.length === 0) nextIndex = 0;
        else if (indexToRemove === currentIndex) nextIndex = Math.min(indexToRemove, updatedSyllabi.length - 1);
        else if (indexToRemove < currentIndex) nextIndex = currentIndex - 1;
        changeSyllabus(nextIndex);
    };

    const handleViewPdf = (index) => {
        const course = allSyllabi[index];
        const pdfDataUrl = course?.uploaded_pdf_data_url;
        if (!pdfDataUrl) return;
        try {
            const parts = pdfDataUrl.split(',');
            const byteString = atob(parts[1]);
            const mimeString = parts[0].split(':')[1].split(';')[0];
            const buffer = new ArrayBuffer(byteString.length);
            const bytes = new Uint8Array(buffer);
            for (let i = 0; i < byteString.length; i += 1) bytes[i] = byteString.charCodeAt(i);
            const blobUrl = URL.createObjectURL(new Blob([buffer], { type: mimeString }));
            window.open(blobUrl, '_blank', 'noopener,noreferrer');
        } catch (error) {
            console.error('Error opening PDF:', error);
            window.alert('Failed to open PDF. The data might be corrupted.');
        }
    };

    return (
        <aside className="term-side">
            <div className="brand">Syllabus</div>
            <div className="side-h">Your term · each square is one week</div>
            <div className="course-list">
                {term.courses.map((course) => {
                    const active = course.index === currentIndex;
                    const hasPdf = Boolean(allSyllabi[course.index]?.uploaded_pdf_data_url);
                    return (
                        <div
                            key={`${course.fullCode}-${course.index}`}
                            className={`course${active ? ' current' : ''}`}
                            onMouseEnter={() => setHovered(course.code)}
                            onMouseLeave={() => setHovered(null)}
                        >
                            <button type="button" className="course-main" aria-current={active ? 'true' : undefined} onClick={() => changeSyllabus(course.index)}>
                                <b>{course.code}</b>
                                <small>{course.title}</small>
                                <WeekSpark course={course} weeks={term.weeks} palette={palette} />
                            </button>
                            <div className="course-tools">
                                {hasPdf ? (
                                    <button type="button" className="icon-btn" aria-label={`View ${course.code} PDF`} onClick={() => handleViewPdf(course.index)}>
                                        <img src={`${import.meta.env.BASE_URL}icons/view.png`} alt="" />
                                    </button>
                                ) : null}
                                <button type="button" className="icon-btn" aria-label={`Remove ${course.code}`} onClick={() => handleRemoveSyllabus(course.index)}>
                                    ×
                                </button>
                            </div>
                        </div>
                    );
                })}
            </div>
            <div className="add-wrap">
                <button type="button" className="add" onClick={() => setShowModal(true)}>Add a syllabus</button>
                <p>Each syllabus adds a row. Weeks where courses pile up show themselves.</p>
            </div>
            <UploadSyllabusModal show={showModal} onHide={() => setShowModal(false)} onSyllabusAdded={handleSyllabusAdded} />
        </aside>
    );
}
