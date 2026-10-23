export function Section({ title, action, children, className = '' }) {
    return (
        <section className={`t ${className}`.trim()}>
            <h3><span className="cap">{title}</span>{action}</h3>
            {children}
        </section>
    );
}

export function PageRef({ source, onOpen, label }) {
    if (!source?.page) return null;
    const placeholder = source.placeholder || source.confidence !== 'stated';
    return (
        <button
            type="button"
            className={placeholder ? 'src ph' : 'src'}
            aria-label={placeholder ? `Source: page ${source.page}, placeholder` : `Source: page ${source.page}`}
            onClick={() => onOpen?.({ source, label })}
        >
            p. {source.page}
        </button>
    );
}

export function Provenance({ kind, id }) {
    if (!kind) return null;
    if (kind === 'missing') return <span className="miss">not listed</span>;
    return <span className="badge est" {...(id ? { 'aria-describedby': id } : {})}>{kind}</span>;
}

export function PlaceholderFoot({ show }) {
    if (!show) return null;
    return <p className="foot footnote">* Page numbers and quotes are placeholders until the demo data includes them.</p>;
}
