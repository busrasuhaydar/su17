import { createPortal } from 'react-dom';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Undo2 } from 'lucide-react';
import { errText } from '../lib/supabase';

// ── Notifications ────────────────────────────────────────
type Toast = { id: number; text: string; err?: boolean; undo?: () => void };
const ToastCtx = createContext<{ ok: (t: string, undo?: () => void) => void; fail: (e: unknown) => void }>({ ok: () => {}, fail: () => {} });
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [list, setList] = useState<Toast[]>([]);
  const seq = useRef(0);
  const push = useCallback((text: string, err?: boolean, undo?: () => void) => {
    const id = ++seq.current;
    setList((l) => [...l, { id, text, err, undo }]);
    setTimeout(() => setList((l) => l.filter((t) => t.id !== id)), err || undo ? 6500 : 3000);
  }, []);
  const value = useRef({ ok: (t: string, undo?: () => void) => push(t, false, undo), fail: (e: unknown) => push(errText(e), true) }).current;
  return (
    <ToastCtx.Provider value={value}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {list.map((t) => (
          <div key={t.id} className={`toast${t.err ? ' err' : ''}${t.undo ? ' has-undo' : ''}`}>
            {t.text}
            {t.undo && <button type="button" className="toast-undo" onClick={() => { t.undo!(); setList((l) => l.filter((x) => x.id !== t.id)); }}><Undo2 size={13} />Undo</button>}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

// ── Diyalog ────────────────────────────────────────────
export function Dialog({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    ref.current?.querySelector<HTMLElement>('input,textarea,select,button')?.focus();
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);
  return createPortal(
    <div className="scrim" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="dialog" role="dialog" aria-modal="true" aria-label={title} ref={ref} style={wide ? { width: 'min(860px,100%)' } : undefined}>
        <h2>{title}</h2>
        {children}
      </div>
    </div>,
    document.getElementById('root') ?? document.body,
  );
}

/** Page içi onay (tarayıcı confirm() kullanılmaz). */
export function ConfirmButton({ label, confirmText, onConfirm, className = 'btn btn-ghost' }: { label: ReactNode; confirmText: string; onConfirm: () => void; className?: string }) {
  const [ask, setAsk] = useState(false);
  if (!ask) return <button type="button" className={className} onClick={() => setAsk(true)}>{label}</button>;
  return (
    <span className="confirm">
      {confirmText}
      <button type="button" className="btn btn-danger btn-sm" onClick={() => { setAsk(false); onConfirm(); }}>Yes</button>
      <button type="button" className="btn btn-ghost btn-sm" onClick={() => setAsk(false)}>Cancel</button>
    </span>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="field"><span>{label}</span>{children}</label>;
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return <div className="empty"><span className="script">{title}</span>{children}</div>;
}

export function formatBytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 ** 2) return `${(n / 1024).toLocaleString('en-US', { maximumFractionDigits: 1 })} KB`;
  if (n < 1024 ** 3) return `${(n / 1024 ** 2).toLocaleString('en-US', { maximumFractionDigits: 1 })} MB`;
  return `${(n / 1024 ** 3).toLocaleString('en-US', { maximumFractionDigits: 2 })} GB`;
}
