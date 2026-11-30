import { useCallback, useEffect, useRef, useState } from 'react';
import { ConfirmContext } from '../contexts';

const TrashIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 7h16M10 11v6M14 11v6M5 7l1 12a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2l1-12M9 7V4h6v3" />
  </svg>
);

const ICONS = { danger: <TrashIcon />, default: '?', info: 'i', success: '✓' };

const Dialog = ({ options, onResult }) => {
  const {
    title,
    message,
    confirmLabel = 'Confirmă',
    cancelLabel = 'Anulează',
    workingLabel = 'Se procesează…',
    tone = 'default',
    action,
  } = options;
  const [working, setWorking] = useState(false);
  const cancelRef = useRef(null);
  const confirmRef = useRef(null);
  const previousFocus = useRef(document.activeElement);

  const cancel = useCallback(() => {
    if (!working) onResult({ ok: false });
  }, [working, onResult]);

  const confirm = async () => {
    if (working) return;
    if (!action) {
      onResult({ ok: true });
      return;
    }
    setWorking(true);
    try {
      await action();
      onResult({ ok: true });
    } catch (error) {
      onResult({ error });
    }
  };

  useEffect(() => {
    // Destructive dialogs start on the safe choice so a stray Enter doesn't delete anything.
    (cancelLabel === null || tone !== 'danger' ? confirmRef : cancelRef).current?.focus();
    const trigger = previousFocus.current;
    return () => trigger?.focus?.();
  }, [cancelLabel, tone]);

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape') cancel();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [cancel]);

  const danger = tone === 'danger';

  return (
    <div className="adm-confirm-backdrop" onMouseDown={(e) => e.target === e.currentTarget && cancel()}>
      <div className="adm-confirm" role="alertdialog" aria-modal="true" aria-labelledby="adm-confirm-title" aria-describedby="adm-confirm-text">
        <div className="adm-confirm-handle" aria-hidden="true" />
        <div className={`adm-confirm-icon adm-confirm-icon-${tone}`} aria-hidden="true">{ICONS[tone] ?? ICONS.default}</div>
        <h2 id="adm-confirm-title">{title}</h2>
        <p id="adm-confirm-text">{message}</p>
        <div className="adm-confirm-actions">
          {cancelLabel !== null && (
            <button type="button" ref={cancelRef} className="adm-btn" onClick={cancel} disabled={working}>
              {cancelLabel}
            </button>
          )}
          <button
            type="button"
            ref={confirmRef}
            className={`adm-btn ${danger ? 'adm-btn-solid-danger' : 'adm-btn-primary'}`}
            onClick={confirm}
            aria-busy={working}
          >
            {working && <span className="adm-confirm-spinner" aria-hidden="true" />}
            {working ? workingLabel : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};

const ConfirmProvider = ({ children }) => {
  const [pending, setPending] = useState(null);

  const confirm = useCallback(
    (options) => new Promise((resolve, reject) => setPending({ options, resolve, reject })),
    [],
  );

  const handleResult = useCallback(
    (result) => {
      if (!pending) return;
      setPending(null);
      if (result.error) pending.reject(result.error);
      else pending.resolve(result.ok);
    },
    [pending],
  );

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {pending && <Dialog key={pending.options.title} options={pending.options} onResult={handleResult} />}
    </ConfirmContext.Provider>
  );
};

export default ConfirmProvider;
