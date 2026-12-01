import { useCallback, useEffect, useRef, useState } from 'react';
import { adminApi } from '../adminApi';
import { useConfirm, useToast } from '../contexts';
import { formatDateTime, plural } from '../format';
import Field from './Field';
import Modal from './Modal';

const PREVIEW_DELAY_MS = 400;
const POLL_MS = 1500;
// Gmail accepts about 500 emails a day from one account.
const GMAIL_DAILY_LIMIT_WARNING = 450;
const SUBJECT_MAX = 200;
const INTRO_MAX = 2000;

const subscribers = (count) => plural(count, 'abonat', 'abonați');

const JobProgress = ({ job }) => {
  const done = job.sent + job.failed;
  const percent = job.total > 0 ? Math.round((done / job.total) * 100) : 0;

  if (job.running) {
    return (
      <div className="adm-newsletter-job" role="status">
        <strong>Se trimite… {done} / {job.total}</strong>
        <div className="adm-progress"><div className="adm-progress-bar" style={{ width: `${percent}%` }} /></div>
        <span className="adm-muted">Poți închide fereastra, trimiterea continuă pe server.</span>
      </div>
    );
  }

  return (
    <div className={`adm-alert ${job.error || job.failed > 0 ? 'adm-alert-error' : 'adm-alert-ok'}`} role="status">
      {job.error
        ? `${job.error} Trimise: ${job.sent} din ${job.total}.`
        : `Newsletter trimis la ${subscribers(job.sent)}${job.failed > 0 ? `, ${job.failed} eșuate (detalii în logurile serverului)` : ''}.`}
    </div>
  );
};

/** Compose, preview and send the newsletter about one event. */
const NewsletterModal = ({ eventId, eventTitle, onClose, onSent }) => {
  const toast = useToast();
  const confirm = useConfirm();
  const [draft, setDraft] = useState(null);
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState(null);
  const [testing, setTesting] = useState(false);
  const [job, setJob] = useState(null);
  const requestId = useRef(0);
  const onSentRef = useRef(onSent);
  useEffect(() => {
    onSentRef.current = onSent;
  }, [onSent]);

  const loadPreview = useCallback(
    async (body) => {
      const id = ++requestId.current;
      try {
        const result = await adminApi.newsletter.preview(eventId, body);
        if (id !== requestId.current) return null;
        setPreview(result);
        setError(null);
        return result;
      } catch (err) {
        if (id === requestId.current) setError(err.message);
        return null;
      }
    },
    [eventId],
  );

  // First load: the server fills in the default subject and intro.
  useEffect(() => {
    let cancelled = false;
    loadPreview({}).then((result) => {
      if (!cancelled && result) setDraft({ subject: result.subject, intro: result.intro });
    });
    adminApi.newsletter
      .status()
      .then((status) => {
        if (!cancelled && status?.running) setJob(status);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [loadPreview]);

  // Live preview while typing.
  const typed = useRef(false);
  useEffect(() => {
    if (!draft || !typed.current) return undefined;
    const timer = setTimeout(() => loadPreview(draft), PREVIEW_DELAY_MS);
    return () => clearTimeout(timer);
  }, [draft, loadPreview]);

  const edit = (name) => (e) => {
    typed.current = true;
    const { value } = e.target;
    setDraft((d) => ({ ...d, [name]: value }));
  };

  // Follow the progress while the server is sending.
  const running = Boolean(job?.running);
  useEffect(() => {
    if (!running) return undefined;
    const timer = setInterval(async () => {
      try {
        const status = await adminApi.newsletter.status();
        if (!status) return;
        setJob(status);
        if (!status.running) {
          if (status.error) toast(status.error, 'error');
          else toast(`Newsletter trimis la ${subscribers(status.sent)}.`);
          onSentRef.current?.(status);
          loadPreview(draft ?? {});
        }
      } catch {
        // Temporary network problem: try again on the next tick.
      }
    }, POLL_MS);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running]);

  const sendTest = async () => {
    setTesting(true);
    try {
      const result = await adminApi.newsletter.test(eventId, draft);
      toast(`Emailul de test a fost trimis la ${result.sentTo}.`);
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setTesting(false);
    }
  };

  const send = async () => {
    const count = preview.recipientCount;
    try {
      await confirm({
        title: 'Trimiți newsletterul?',
        message: (
          <>
            Emailul <strong>„{draft.subject.trim() || preview.subject}”</strong> pleacă acum către{' '}
            <strong>{subscribers(count)}</strong>. După pornire, trimiterea nu mai poate fi oprită.
            {preview.lastSentAt && (
              <> Pentru acest eveniment s-a mai trimis un newsletter pe {formatDateTime(preview.lastSentAt)}.</>
            )}
          </>
        ),
        confirmLabel: `Trimite la ${subscribers(count)}`,
        workingLabel: 'Se pornește…',
        action: async () => setJob(await adminApi.newsletter.send(eventId, draft)),
      });
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  const ready = Boolean(preview && draft);
  const canSend = ready && preview.smtpConfigured && preview.recipientCount > 0 && !running;

  return (
    <Modal
      title={`Newsletter: ${eventTitle}`}
      onClose={onClose}
      wide
      footer={
        <>
          <button type="button" className="adm-btn" onClick={onClose}>Închide</button>
          <button
            type="button"
            className="adm-btn"
            onClick={sendTest}
            disabled={!ready || !preview.smtpConfigured || testing}
            title={preview?.testRecipient ? `Se trimite la ${preview.testRecipient}` : undefined}
          >
            {testing ? 'Se trimite…' : 'Trimite un test la mine'}
          </button>
          <button type="button" className="adm-btn adm-btn-primary" onClick={send} disabled={!canSend}>
            {ready ? `Trimite la ${subscribers(preview.recipientCount)}` : 'Trimite'}
          </button>
        </>
      }
    >
      {!ready && !error && <p className="adm-muted">Se încarcă…</p>}
      {error && <div className="adm-alert adm-alert-error">{error}</div>}

      {ready && (
        <div className="adm-newsletter">
          <div className="adm-newsletter-form">
            {!preview.smtpConfigured && (
              <div className="adm-alert adm-alert-error">
                Trimiterea de emailuri nu este configurată pe server: completează SMTP_APP_PASSWORD în .env.
              </div>
            )}
            {preview.recipientCount === 0 && (
              <div className="adm-alert adm-alert-warn">Nu există încă abonați activi.</div>
            )}
            {preview.recipientCount > GMAIL_DAILY_LIMIT_WARNING && (
              <div className="adm-alert adm-alert-warn">
                Gmail trimite cam 500 de emailuri pe zi de pe un cont. Peste limită, restul emailurilor eșuează.
              </div>
            )}
            {preview.lastSentAt && !running && (
              <div className="adm-alert adm-alert-warn">
                Ultimul newsletter pentru acest eveniment: {formatDateTime(preview.lastSentAt)}
                {preview.lastRecipientCount != null && `, către ${subscribers(preview.lastRecipientCount)}`}.
              </div>
            )}
            {job && <JobProgress job={job} />}
            <p className="adm-field-hint adm-hint-box">
              {preview.upcoming
                ? 'Eveniment viitor: emailul îi invită pe abonați și include butonul „Înscrie-te” dacă evenimentul are formular.'
                : 'Eveniment trecut: emailul e un recap, fără butonul de înscriere. Subiectul și mesajul se pot schimba mai jos.'}
            </p>

            <Field label="Subiect" required count={draft.subject.length} max={SUBJECT_MAX}>
              <input className="adm-input" maxLength={SUBJECT_MAX} value={draft.subject} onChange={edit('subject')} disabled={running} />
            </Field>
            <Field
              label="Mesaj de început"
              hint="Apare deasupra evenimentului. Lasă gol dacă nu vrei introducere."
              count={draft.intro.length}
              max={INTRO_MAX}
            >
              <textarea className="adm-input" rows={5} maxLength={INTRO_MAX} value={draft.intro} onChange={edit('intro')} disabled={running} />
            </Field>
            <p className="adm-field-hint">
              Titlul, data, descrierea scurtă, prima poză și linkul de înscriere se iau automat din eveniment. Fiecare abonat
              primește un email separat, cu propriul link de dezabonare.
            </p>
          </div>

          <div className="adm-newsletter-preview">
            <span className="adm-field-label">Previzualizare</span>
            <iframe title="Previzualizare email" className="adm-newsletter-frame" srcDoc={preview.html} sandbox="" />
          </div>
        </div>
      )}
    </Modal>
  );
};

export default NewsletterModal;
