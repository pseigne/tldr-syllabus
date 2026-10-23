import { useEffect, useRef, useState } from 'react';
import { describeUploadError, limitsBits, uploadSyllabus } from '../functions/uploadSyllabus.js';
import { fileSize } from '../lib/format.js';
import { Icon } from './Icons.jsx';
import Sheet from './Sheet.jsx';

const STEP_COPY = {
    checking: 'Checked the file',
    waking: 'Woke the analyzer',
    reading: 'Reading your syllabus',
};

function clock(seconds) {
    const mins = Math.floor(seconds / 60);
    const rest = seconds % 60;
    return `${mins}:${String(rest).padStart(2, '0')}`;
}

export default function UploadSheet({ open, phone, limits, onClose, onAdded, onDemos }) {
    const inputRef = useRef(null);
    const abortRef = useRef(null);
    const [file, setFile] = useState(null);
    const [phase, setPhase] = useState('');
    const [phaseTimes, setPhaseTimes] = useState({});
    const [started, setStarted] = useState(0);
    const [now, setNow] = useState(0);
    const [confirmStop, setConfirmStop] = useState(false);
    const [error, setError] = useState(null);
    const [drag, setDrag] = useState(false);

    useEffect(() => {
        if (!phase) return undefined;
        const id = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(id);
    }, [phase]);

    if (!open) return null;
    const elapsed = started ? Math.max(0, Math.floor((now - started) / 1000)) : 0;
    const bits = limitsBits(limits || {});
    const busy = Boolean(phase);

    const resetFile = () => {
        setFile(null);
        setError(null);
        setPhase('');
        setConfirmStop(false);
        if (inputRef.current) inputRef.current.value = '';
    };

    const pick = (next) => {
        setError(null);
        setFile(next || null);
    };

    const start = async () => {
        if (!file) return;
        const controller = new AbortController();
        abortRef.current = controller;
        const origin = Date.now();
        setStarted(origin);
        setNow(origin);
        setError(null);
        setConfirmStop(false);
        setPhaseTimes({ checking: 0 });
        try {
            const data = await uploadSyllabus(file, {
                signal: controller.signal,
                limits,
                onPhase: (next) => {
                    setPhase(next);
                    setPhaseTimes((times) => ({ ...times, [next]: Math.floor((Date.now() - origin) / 1000) }));
                },
            });
            resetFile();
            onAdded(data, file);
        } catch (caught) {
            if (caught?.name === 'AbortError') {
                setPhase('');
                setConfirmStop(false);
                return;
            }
            setError(describeUploadError(caught, file.name));
            setPhase('');
        }
    };

    const title = error ? error.title : confirmStop ? 'Stop reading this syllabus?' : 'Add a syllabus';
    const cells = Math.min(12, Math.floor(elapsed / 15));
    return (
        <Sheet
            open
            title={title}
            variant={phone ? 'sheet' : 'dialog'}
            dismissable={!busy}
            onClose={busy ? undefined : onClose}
            onEscape={confirmStop || busy ? () => setConfirmStop(false) : undefined}
            footer={error ? (
                <>
                    {error.buttons.includes('cancel') ? <button type="button" className="pill quiet" onClick={onClose}>Cancel</button> : null}
                    {error.buttons.includes('choose') || error.buttons.includes('try') || error.buttons.includes('retry') ? (
                        <button type="button" className="pill solid" onClick={() => { setError(null); inputRef.current?.click(); }}>
                            {error.buttons.includes('try') ? 'Try another PDF' : error.buttons.includes('retry') ? 'Try again' : 'Choose a PDF'}
                        </button>
                    ) : null}
                    {error.buttons.includes('demos') ? <button type="button" className="pill quiet" onClick={onDemos}>Explore demo courses</button> : null}
                    {error.buttons.includes('ok') ? <button type="button" className="pill solid" onClick={onClose}>OK</button> : null}
                </>
            ) : confirmStop ? (
                <>
                    <button type="button" className="pill quiet" onClick={() => setConfirmStop(false)}>Keep going</button>
                    <button type="button" className="pill accent" onClick={() => abortRef.current?.abort()}>Stop</button>
                </>
            ) : (
                <>
                    <button type="button" className="pill quiet" onClick={busy ? () => setConfirmStop(true) : onClose}>{busy ? 'Stop' : 'Cancel'}</button>
                    <button type="button" className="pill solid" disabled={!file || busy} onClick={start}>Read syllabus</button>
                </>
            )}
        >
            {error ? (
                <div className="callout warn">
                    <Icon name="warn" />
                    <div>
                        <p>{error.body}</p>
                        <p>Nothing was saved.</p>
                    </div>
                </div>
            ) : confirmStop ? (
                <p>Nothing will be saved. You can try again any time.</p>
            ) : (
                <>
                    <p className="lead" style={{ fontSize: 14, marginBottom: 16 }}>We'll pull out deadlines, grading, staff and policies, and link each one to its page.</p>
                    {!busy && !file ? (
                        <div
                            className="drop"
                            onDragOver={(event) => { event.preventDefault(); setDrag(true); }}
                            onDragLeave={() => setDrag(false)}
                            onDrop={(event) => { event.preventDefault(); setDrag(false); pick(event.dataTransfer.files?.[0]); }}
                            style={drag ? { background: 'var(--accent-soft)' } : undefined}
                        >
                            {phone ? null : <p>Drop a PDF here</p>}
                            {phone ? null : <p className="small">or</p>}
                            <button type="button" className="pill quiet" onClick={() => inputRef.current?.click()}>Choose a PDF</button>
                        </div>
                    ) : null}
                    <input ref={inputRef} type="file" accept="application/pdf,.pdf" hidden onChange={(event) => pick(event.target.files?.[0])} />
                    {file && !busy ? (
                        <div className="file">
                            <div style={{ flex: 1 }}>{file.name} · {fileSize(file.size)} · ready</div>
                            <button type="button" className="link" onClick={resetFile}>Replace</button>
                        </div>
                    ) : null}
                    {!busy ? <p className="limits">{bits.map((bit) => <span key={bit}>{bit}</span>)}</p> : null}
                    {!busy ? <p className="small" style={{ marginTop: 12 }}>Your PDF goes to our analyzer and OpenAI, then it's deleted from the server. Results stay in this browser. Don't upload anything confidential.</p> : null}
                    {busy ? (
                        <>
                            <p className="h3">Reading your syllabus</p>
                            <p className="small">Keep this open. It can take up to 3 minutes, a bit longer if the analyzer was asleep.</p>
                            <ol className="steps" aria-live="polite">
                                {['checking', 'waking', 'reading'].map((step, index) => {
                                    const order = ['checking', 'waking', 'reading'];
                                    const current = order.indexOf(phase);
                                    const state = index < current ? 'done' : index === current ? 'cur' : 'wait';
                                    return (
                                        <li key={step} className={state}>
                                            <span className="n">{state === 'done' ? <Icon name="check" /> : index + 1}</span>
                                            <span>{STEP_COPY[step]}</span>
                                            <span className="t2">{phaseTimes[step] !== undefined && state !== 'wait' ? clock(phaseTimes[step]) : ''}</span>
                                        </li>
                                    );
                                })}
                            </ol>
                            <div className="tickbar" role="progressbar" aria-valuemin={0} aria-valuemax={180} aria-valuenow={elapsed} aria-valuetext={`${elapsed} seconds elapsed`}>
                                {Array.from({ length: 12 }, (_, index) => <i key={index} className={index < cells ? 'on' : ''} />)}
                                <i className="head" />
                            </div>
                            <p className="small" style={{ display: 'flex', justifyContent: 'space-between' }}><span>{clock(elapsed)} elapsed</span><span>Up to 3 min</span></p>
                        </>
                    ) : null}
                </>
            )}
        </Sheet>
    );
}
