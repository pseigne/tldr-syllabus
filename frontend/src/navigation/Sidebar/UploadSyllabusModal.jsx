import React, { useRef, useState } from 'react';
import { Button, Modal } from 'react-bootstrap';
import { describeUploadError, uploadSyllabus } from '../../functions/uploadSyllabus';

export default function UploadSyllabusModal({ show, onHide, onSyllabusAdded }) {
    const fileInputRef = useRef(null);
    const abortRef = useRef(null);
    const [phase, setPhase] = useState('');
    const [errorInfo, setErrorInfo] = useState(null);
    const [confirmStop, setConfirmStop] = useState(false);
    const [fileName, setFileName] = useState('');

    const reset = () => {
        setPhase('');
        setErrorInfo(null);
        setConfirmStop(false);
        setFileName('');
        if (fileInputRef.current) fileInputRef.current.value = '';
    };

    const close = () => {
        if (phase && phase !== 'done') return;
        reset();
        onHide();
    };

    const handleUpload = async () => {
        const file = fileInputRef.current?.files?.[0];
        if (!file) {
            setErrorInfo(describeUploadError({ code: 'not_pdf' }, 'that file'));
            return;
        }
        const controller = new AbortController();
        abortRef.current = controller;
        setErrorInfo(null);
        setConfirmStop(false);
        setFileName(file.name);
        try {
            const data = await uploadSyllabus(file, {
                signal: controller.signal,
                onPhase: (next) => setPhase(next),
            });
            onSyllabusAdded({
                ...data,
                uploaded_pdf_name: file.name,
            });
            reset();
            onHide();
        } catch (error) {
            if (error?.name === 'AbortError') {
                setPhase('');
                setConfirmStop(false);
                return;
            }
            setErrorInfo(describeUploadError(error, file.name));
            setPhase('');
        } finally {
            abortRef.current = null;
        }
    };

    const stop = () => {
        abortRef.current?.abort();
        setConfirmStop(false);
        setPhase('');
    };

    const busy = Boolean(phase) && !errorInfo;

    return (
        <Modal show={show} onHide={close} backdrop={busy ? 'static' : true} keyboard={!busy}>
            <Modal.Header closeButton={!busy}>
                <Modal.Title>{errorInfo ? errorInfo.title : 'Add a syllabus'}</Modal.Title>
            </Modal.Header>
            <Modal.Body>
                {errorInfo ? (
                    <>
                        <p>{errorInfo.body}</p>
                        <p className="mb-0">Nothing was saved.</p>
                    </>
                ) : confirmStop ? (
                    <>
                        <p className="fw-semibold">Stop reading this syllabus?</p>
                        <p className="mb-0">Nothing will be saved. You can try again any time.</p>
                    </>
                ) : (
                    <>
                        <p>We'll pull out deadlines, grading, staff and policies, and link each one to its page.</p>
                        <label htmlFor="syllabus-upload" className="form-label">Syllabus PDF</label>
                        <input
                            ref={fileInputRef}
                            type="file"
                            id="syllabus-upload"
                            name="syllabus-upload"
                            accept="application/pdf,.pdf"
                            className="form-control"
                            disabled={busy}
                            onChange={(event) => setFileName(event.target.files?.[0]?.name || '')}
                        />
                        {fileName ? <p className="mt-3 mb-0">{fileName} · ready</p> : null}
                        {phase ? (
                            <p className="mt-3 mb-0" role="status">
                                {phase === 'checking' ? 'Checked the file' : phase === 'waking' ? 'Woke the analyzer' : 'Reading your syllabus'}
                            </p>
                        ) : null}
                    </>
                )}
            </Modal.Body>
            <Modal.Footer>
                {errorInfo ? (
                    <Button onClick={() => { setErrorInfo(null); }}>OK</Button>
                ) : confirmStop ? (
                    <>
                        <Button variant="secondary" onClick={() => setConfirmStop(false)}>Keep going</Button>
                        <Button variant="danger" onClick={stop}>Stop</Button>
                    </>
                ) : (
                    <>
                        <Button variant="secondary" onClick={busy ? () => setConfirmStop(true) : close} disabled={false}>
                            {busy ? 'Stop' : 'Cancel'}
                        </Button>
                        <Button onClick={handleUpload} disabled={busy || !fileName}>Read syllabus</Button>
                    </>
                )}
            </Modal.Footer>
        </Modal>
    );
}
