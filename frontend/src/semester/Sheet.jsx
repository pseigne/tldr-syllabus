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
    const titleRef = useRef(null);
    const titleId = useId();
    const previous = useRef(null);
    const onCloseRef = useRef(onClose);
    const onEscapeRef = useRef(onEscape);
    const dismissableRef = useRef(dismissable);

    useEffect(() => {
        onCloseRef.current = onClose;
        onEscapeRef.current = onEscape;
        dismissableRef.current = dismissable;
    });

    useEffect(() => {
        if (!open) return undefined;
        previous.current = document.activeElement;
        const node = ref.current;
        const focusable = () => [...node.querySelectorAll(FOCUSABLE)].filter((el) => {
            const style = window.getComputedStyle(el);
            return style.display !== 'contents' && style.visibility !== 'hidden';
        });
        const title = titleRef.current;
        title?.focus({ preventScroll: true });
        const onKey = (event) => {
            if (event.key === 'Escape') {
                event.preventDefault();
                event.stopPropagation();
                if (onEscapeRef.current) onEscapeRef.current();
                else if (dismissableRef.current) onCloseRef.current?.();
                return;
            }
            if (event.key !== 'Tab') return;
            const items = focusable();
            const active = document.activeElement;
            if (!items.length) {
                event.preventDefault();
                title?.focus({ preventScroll: true });
                return;
            }
            const first = items[0];
            const last = items[items.length - 1];
            const atStart = active === first || active === title || active === node || !node.contains(active);
            if (event.shiftKey && atStart) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && (active === last || active === title || active === node)) {
                event.preventDefault();
                first.focus();
            }
        };
        document.addEventListener('keydown', onKey);
        return () => {
            document.removeEventListener('keydown', onKey);
            const trigger = previous.current;
            if (trigger?.isConnected) trigger.focus?.({ preventScroll: true });
        };
    }, [open]);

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
                {title ? (
                    <div className="hd">
                        <h2 className="h2" id={titleId} tabIndex={-1} ref={titleRef}>{title}</h2>
                        {variant === 'sheet' ? (
                            <button className="close" type="button" aria-label="Close" onClick={onClose}><Icon name="close" size={18} /></button>
                        ) : null}
                    </div>
                ) : <h2 id={titleId} className="sr" tabIndex={-1} ref={titleRef}>Dialog</h2>}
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
