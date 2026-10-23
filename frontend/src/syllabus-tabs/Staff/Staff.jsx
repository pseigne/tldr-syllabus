import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useSyllabi } from '../../context/AllSyllabiContext.jsx';
import { contactCard } from '../../functions/contactCard.js';
import { groupStaff, hasPlaceholderSources } from '../../lib/format.js';
import { Icon } from '../../semester/Icons.jsx';
import { PageRef, PlaceholderFoot, Section } from '../../semester/Section.jsx';
import SourceSheet from '../../semester/SourceSheet.jsx';
import { usePhone } from '../../semester/useTheme.js';

function Person({ person, copied, onCopy, save }) {
    return (
        <div className="person">
            <div>
                <div className="who">{person.name}</div>
                {person.email ? <div className="role">{person.email}</div> : null}
            </div>
            <div className="icon-row">
                {person.email ? <a className="ibtn" href={`mailto:${person.email}`} aria-label={`Email ${person.name}`}><Icon name="mail" /></a> : null}
                {person.email ? <button type="button" className="ibtn" aria-label={`Copy ${person.name}’s email`} onClick={() => onCopy(person)}>{copied ? <Icon name="check" /> : <Icon name="copy" />}</button> : null}
                {save ? <button type="button" className="ibtn" aria-label={`Save ${person.name} to contacts`} onClick={() => contactCard(person)}><Icon name="userPlus" /></button> : null}
            </div>
        </div>
    );
}

function Facts({ person }) {
    const rows = [
        ['Office', person.office],
        ['Office hours', person.officeHours],
        ['How to reach them', person.communication_preference],
    ];
    return (
        <div className="kv" style={{ marginTop: 8 }}>
            {rows.map(([label, value]) => (
                <div key={label} style={{ display: 'contents' }}>
                    <div>{label}</div>
                    <div className="v">{value || <span className="miss">not listed</span>}</div>
                </div>
            ))}
        </div>
    );
}

export default function Staff() {
    const phone = usePhone();
    const { courseId } = useParams();
    const { courses } = useSyllabi();
    const course = courses.find((item) => item.id === courseId);
    const [copied, setCopied] = useState('');
    const [status, setStatus] = useState('');
    const [fact, setFact] = useState(null);
    if (!course) return null;
    const { instructors, assistants, other } = groupStaff(course.staff);
    const accommodations = (course.policies || []).find((policy) => /accommodat/i.test(policy.policy_name || ''));
    const copy = async (person) => {
        try {
            await navigator.clipboard.writeText(person.email);
            setCopied(person.email);
            setStatus('Email copied');
            setTimeout(() => setCopied(''), 1200);
        } catch {
            setStatus('Could not copy that email.');
        }
    };
    const open = (person) => setFact({ title: person.name, text: person.name, source: person.source, quote: person.source?.source_quote, key: `staff:${person.name}` });
    const openPolicy = () => setFact({
        title: 'Accommodations',
        text: 'Tell the instructor by week three, or as soon as you can.',
        source: accommodations?.source,
        quote: accommodations?.source?.source_quote,
        key: 'accommodations',
    });
    return (
        <div className="bento">
            <div className="col-main">
                <Section title="Instructors" action={<PageRef source={instructors[0]?.source} onOpen={() => instructors[0] && open(instructors[0])} />}>
                    <p style={{ margin: '4px 0 8px' }}>Start here for questions about grades, accommodations and the web project.</p>
                    {instructors.length ? instructors.map((person) => (
                        <Person key={person.name} person={person} copied={copied === person.email} onCopy={copy} save />
                    )) : <p className="tile-empty">No instructors listed.</p>}
                    {instructors[0] ? <Facts person={instructors[0]} /> : null}
                </Section>
            </div>
            <div className="col-side">
                <Section title="Teaching assistants" action={<PageRef source={assistants[0]?.source} onOpen={() => assistants[0] && open(assistants[0])} />}>
                    {assistants.map((person) => <Person key={person.name} person={person} copied={copied === person.email} onCopy={copy} />)}
                    {other.map((person) => <Person key={person.name} person={person} copied={copied === person.email} onCopy={copy} />)}
                    {!assistants.length && !other.length ? <p className="tile-empty">No teaching assistants listed.</p> : null}
                    {assistants.some((person) => person.officeHours) ? null : <p className="note" style={{ marginTop: 12 }}>Office hours for TAs aren’t in the syllabus. Check Canvas or ask in class.</p>}
                </Section>
            </div>
            <Section className="span-all" title="Accommodations" action={<PageRef source={accommodations?.source} onOpen={openPolicy} />}>
                <p>Tell the instructor by week three, or as soon as you can.</p>
            </Section>
            <p className="sr" aria-live="polite">{status}</p>
            <PlaceholderFoot show={hasPlaceholderSources(course)} />
            <SourceSheet fact={fact} course={course} phone={phone} onClose={() => setFact(null)} onEdit={() => setFact(null)} />
        </div>
    );
}
