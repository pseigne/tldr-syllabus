import { useEffect, useId, useRef } from 'react';
import { Icon } from './Icons.jsx';

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

export default function Sheet({
    open,
    title,
    onClose,
    onEscape,
    dismissable = true,
    variant = 'dialog',
    children,
    footer,
    style,
}) {
    const ref = useRef(null);
    const titleId = useId();
    const previous = useRef(null);

    useEffect(() => {
        if (!open) return undefined;
        previous.current = document.activeElement;
        const node = ref.current;
        const focusable = () => [...node.querySelectorAll(FOCUSABLE)];
        const initial = focusable()[0] || node;
        initial.focus();
        const onKey = (event) => {
            if (event.key === 'Escape') {
                event.preventDefault();
                event.stopPropagation();
                if (onEscape) onEscape();
                else if (dismissable) onClose?.();
                return;
            }
            if (event.key !== 'Tab') return;
            const items = focusable();
            if (!items.length) {
                event.preventDefault();
                return;
            }
            const first = items[0];
            const last = items[items.length - 1];
            if (event.shiftKey && document.activeElement === first) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault();
                first.focus();
            }
        };
        document.addEventListener('keydown', onKey);
        return () => {
            document.removeEventListener('keydown', onKey);
            previous.current?.focus?.();
        };
    }, [open, onClose, onEscape, dismissable]);

    if (!open) return null;
    const className = variant === 'sheet' ? 'sheet' : variant === 'pop' ? 'pop' : 'dialog';
    return (
        <>
            {variant === 'pop' ? null : <div className="scrim" onMouseDown={dismissable ? onClose : undefined} />}
            <div
                ref={ref}
                className={className}
                role="dialog"
                aria-modal={variant === 'pop' ? undefined : true}
                aria-labelledby={titleId}
                tabIndex={-1}
                style={style}
            >
                {variant === 'dialog' ? (
                    <button className="close" type="button" aria-label="Close" onClick={onClose}><Icon name="close" size={18} /></button>
                ) : null}
                {title ? <div className="hd"><h2 className="h2" id={titleId}>{title}</h2></div> : <h2 id={titleId} className="sr">Dialog</h2>}
                {children}
                {footer ? <div className="ft">{footer}</div> : null}
            </div>
        </>
    );
}

export function Toast({ toast, onPause, onResume }) {
    if (!toast) return null;
    return (
        <div className="toast" role="status" onMouseEnter={onPause} onMouseLeave={onResume} onFocus={onPause} onBlur={onResume}>
            <span>{toast.message}</span>
            {toast.action ? <button type="button" onClick={toast.action}>{toast.actionLabel || 'Undo'}</button> : null}
        </div>
    );
}
