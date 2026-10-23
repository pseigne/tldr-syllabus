import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useSyllabi } from '../context/AllSyllabiContext.jsx';
import { hasPlaceholderSources, resourceGroups, sentenceCase } from '../lib/format.js';
import { PageRef, PlaceholderFoot, Section } from '../semester/Section.jsx';
import SourceSheet from '../semester/SourceSheet.jsx';
import { usePhone, useTheme } from '../semester/useTheme.js';

export default function More() {
    const phone = usePhone();
    const { mode, setMode } = useTheme();
    const { courseId } = useParams();
    const { courses, removeCourse } = useSyllabi();
    const course = courses.find((item) => item.id === courseId);
    const [fact, setFact] = useState(null);
    if (!course) return null;
    const open = (title, text, source, key) => setFact({ title, text, source, quote: source?.source_quote, key });
    return (
        <div className="bento">
            <div className="col-main">
                <Section title="Policies" action={<span className="badge est">summarized</span>}>
                    {(course.policies || []).map((policy) => (
                        <article key={policy.policy_name} className="pol">
                            <h4>{sentenceCase(policy.policy_name)}<PageRef source={policy.source} onOpen={() => open(sentenceCase(policy.policy_name), policy.summary, policy.source, policy.policy_name)} /></h4>
                            <p>{course.user?.edits?.[policy.policy_name] || policy.summary}</p>
                        </article>
                    ))}
                    {!(course.policies || []).length ? <p className="tile-empty">No policies listed.</p> : null}
                </Section>
                <Section title="About the course">
                    {course.course_description ? (
                        <article className="pol">
                            <h4>Course description <span className="badge">{course.course_description_source?.confidence === 'stated' ? 'quoted' : ''}</span></h4>
                            <p>{course.user?.edits?.description || course.course_description}</p>
                        </article>
                    ) : null}
                    {course.course_summary ? (
                        <article className="pol">
                            <h4>In short <span className="badge est">summarized</span></h4>
                            <p>{course.course_summary}</p>
                        </article>
                    ) : null}
                    {course.expected_hours_per_week ? (
                        <article className="pol">
                            <h4>Time outside class <PageRef source={course.expected_hours_source} onOpen={() => open('Time outside class', course.expected_hours_per_week, course.expected_hours_source, 'hours')} /></h4>
                            <p><strong>{course.expected_hours_per_week}</strong> The syllabus says so.</p>
                        </article>
                    ) : null}
                    {course.additional_notes ? (
                        <article className="pol">
                            <h4>Also noted <span className="badge est">summarized</span></h4>
                            <p>{course.additional_notes}</p>
                        </article>
                    ) : null}
                    {course.what_you_will_learn ? <article className="pol"><h4>What you’ll learn <span className="badge est">summarized</span></h4><p>{course.what_you_will_learn}</p></article> : null}
                </Section>
            </div>
            <div className="col-side">
                <Section title="Resources">
                    {resourceGroups(course.resources).map(([group, items]) => (
                        <div key={group} style={{ marginTop: 12 }}>
                            <h4 className="cap">{group}</h4>
                            {items.map((item) => (
                                <div key={item.name} className="res">
                                    <div>
                                        <div>{item.name}</div>
                                        {item.details ? <div className="small">{item.details}</div> : null}
                                        {!item.link ? <div className="small">no link</div> : null}
                                    </div>
                                    <div>{item.link ? <a className="link" href={item.link}>Open</a> : null}<PageRef source={item.source} onOpen={() => open(item.name, item.details || item.name, item.source, item.name)} /></div>
                                </div>
                            ))}
                        </div>
                    ))}
                </Section>
                <Section title="Display">
                    <div className="aim" role="radiogroup" aria-label="Display">
                        {['system', 'light', 'dark'].map((choice) => (
                            <button key={choice} type="button" role="radio" aria-checked={mode === choice} className={mode === choice ? 'on' : ''} onClick={() => setMode(choice)}>
                                {choice === 'system' ? 'System' : choice === 'light' ? 'Light' : 'Dark'}
                            </button>
                        ))}
                    </div>
                </Section>
                {phone ? <button type="button" className="danger-link" onClick={() => removeCourse(course.id)}>Remove this course from this browser</button> : null}
            </div>
            <PlaceholderFoot show={hasPlaceholderSources(course)} />
            <SourceSheet fact={fact} course={course} phone={phone} onClose={() => setFact(null)} onEdit={() => setFact(null)} />
        </div>
    );
}
