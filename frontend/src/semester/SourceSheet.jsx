import { useState } from 'react';
import { formatLong } from '../lib/format.js';
import { loadPdfBlob } from '../lib/pdfStore.js';
import Sheet from './Sheet.jsx';

function sentence(fact, course) {
    if (fact?.source?.placeholder) return 'This page number is a placeholder until the demo data includes a verified quote.';
    if (fact?.year_stated === false && course?.term_label) {
        return `The month and day are stated. The year is assumed from "${course.term_label}".`;
    }
    if (fact?.source?.confidence === 'stated') return 'This is stated in the syllabus.';
    if (fact?.source?.confidence === 'missing') return "This isn’t in the syllabus.";
    return 'This was inferred, not read as a direct quote.';
}

export default function SourceSheet({ fact, course, phone, onClose, onEdit }) {
    const [editing, setEditing] = useState(false);
    const [draft, setDraft] = useState(fact?.text || '');
    const [pdfNote, setPdfNote] = useState('');
    if (!fact) return null;
    const page = fact.source?.page;
    const placeholder = fact.source?.placeholder || fact.source?.confidence !== 'stated';
    const openPdf = async () => {
        if (course.is_demo) return;
        const blob = await loadPdfBlob(course.id);
        if (!blob) {
            setPdfNote("This browser doesn’t have the PDF stored.");
            return;
        }
        const url = URL.createObjectURL(blob);
        window.open(page ? `${url}#page=${page}` : url, '_blank', 'noopener');
    };
    return (
        <Sheet
            open
            variant={phone ? 'sheet' : 'dialog'}
            title={fact.title}
            onClose={onClose}
            footer={(
                <>
                    <button type="button" className="pill quiet" onClick={() => setEditing(true)}>Looks wrong</button>
                    <button type="button" className="pill solid" onClick={openPdf} disabled={course.is_demo} aria-disabled={course.is_demo || undefined}>
                        {page ? `Open PDF at page ${page}` : 'Open PDF'}
                    </button>
                </>
            )}
        >
            <p className="small">{page ? <>Syllabus, page {page}{placeholder ? '*' : ''}</> : 'Syllabus'}</p>
            {fact.quote ? (
                <blockquote className="quote" style={{ marginTop: 16 }}><mark>{fact.quote}</mark></blockquote>
            ) : (
                <blockquote className="quote" style={{ marginTop: 16 }}>No verified excerpt is stored for this yet.</blockquote>
            )}
            <p style={{ marginTop: 16 }}>{fact.edited ? 'Edited by you. ' : ''}{sentence(fact, course)}</p>
            {editing ? (
                <form className="edit stack" onSubmit={(event) => { event.preventDefault(); onEdit(draft); setEditing(false); }}>
                    <label className="field">
                        <span>What it should say</span>
                        <span className="input"><input className="bare" value={draft} onChange={(event) => setDraft(event.target.value)} /></span>
                    </label>
                    <button type="submit" className="pill solid">Save</button>
                </form>
            ) : null}
            {course.is_demo ? <p className="small" style={{ marginTop: 12 }}>Demo courses don’t include the PDF.</p> : null}
            {pdfNote ? <p className="small" style={{ marginTop: 12 }}>{pdfNote}</p> : null}
            {fact.long ? <p className="sr">{formatLong(fact.date)}</p> : null}
        </Sheet>
    );
}
