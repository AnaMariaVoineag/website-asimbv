import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { adminApi } from '../adminApi';
import { EMPTY_CAMPAIGN, EMPTY_NEED, publicCampaignUrl, toForm, toPayload, validateCampaign } from '../campaignForm';
import { useConfirm, useToast } from '../contexts';
import { useAdminResource } from '../useAdminResource';
import { CAMPAIGN_LIMITS as L, NEED_PRIORITY_LABELS } from '../options';
import { assetUrl } from '../../utils/assetUrl';
import { formatPeriod } from '../../utils/donations';
import PageHeader from '../components/PageHeader';
import StateBlock from '../components/StateBlock';
import Field from '../components/Field';
import ImageUploadButton from '../components/ImageUploadButton';
import CampaignStatusTag from '../components/CampaignStatusTag';
import { ArrowDownIcon, ArrowLeftIcon, ArrowUpIcon, ExternalLinkIcon, XIcon } from '../../components/icons';

const countLines = (text) => text.split('\n').filter((line) => line.trim()).length;

// The categories of things to donate, in display order. `en` switches the texts to their English fields.
const NeedsEditor = ({ needs, onChange, en }) => {
  const update = (index, changes) => onChange(needs.map((need, i) => (i === index ? { ...need, ...changes } : need)));
  const move = (index, delta) => {
    const copy = [...needs];
    const [item] = copy.splice(index, 1);
    copy.splice(index + delta, 0, item);
    onChange(copy);
  };
  const suffix = en ? 'En' : '';

  return (
    <div className="adm-needs">
      {needs.length === 0 && <p className="adm-muted">Nicio categorie. Adaugă cel puțin una, ex. „Produse de igienă”.</p>}
      <ol className="adm-need-list">
        {needs.map((need, index) => (
          <li key={index} className={`adm-need adm-need-${need.priority}`}>
            <div className="adm-need-head">
              <span className="adm-need-index">{String(index + 1).padStart(2, '0')}</span>
              <select
                className="adm-input adm-need-priority"
                value={need.priority}
                onChange={(e) => update(index, { priority: e.target.value })}
                aria-label="Prioritate"
              >
                {Object.entries(NEED_PRIORITY_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
              <span className="adm-row-actions">
                <button type="button" className="adm-icon-btn" disabled={index === 0} onClick={() => move(index, -1)} aria-label="Mută în sus"><ArrowUpIcon size={15} /></button>
                <button type="button" className="adm-icon-btn" disabled={index === needs.length - 1} onClick={() => move(index, 1)} aria-label="Mută în jos"><ArrowDownIcon size={15} /></button>
                <button type="button" className="adm-icon-btn adm-icon-danger" onClick={() => onChange(needs.filter((_, i) => i !== index))} aria-label="Elimină categoria"><XIcon size={15} /></button>
              </span>
            </div>

            <Field label={en ? 'Category name' : 'Nume categorie'} required={!en}>
              <input
                className="adm-input"
                maxLength={L.needName}
                value={need[`name${suffix}`]}
                onChange={(e) => update(index, { [`name${suffix}`]: e.target.value })}
                placeholder={en ? need.name : undefined}
              />
            </Field>

            <Field
              label={en ? 'Items' : 'Produse'}
              required={!en}
              count={countLines(need[`items${suffix}`])}
              max={L.items}
              hint={en ? 'One per line. Empty = the Romanian list is shown.' : 'Câte unul pe rând. Apar ca etichete pe site.'}
            >
              <textarea
                className="adm-input"
                rows={Math.min(8, Math.max(3, countLines(need[`items${suffix}`]) + 1))}
                value={need[`items${suffix}`]}
                onChange={(e) => update(index, { [`items${suffix}`]: e.target.value })}
                placeholder={en ? need.items : undefined}
              />
            </Field>

            <Field label={en ? 'Note' : 'Mențiune'} hint={en ? '' : 'Opțional. Apare evidențiat, ex. „Fără borcane” sau „Doar haine de iarnă”.'}>
              <input
                className="adm-input"
                maxLength={L.note}
                value={need[`note${suffix}`]}
                onChange={(e) => update(index, { [`note${suffix}`]: e.target.value })}
                placeholder={en ? need.note : undefined}
              />
            </Field>
          </li>
        ))}
      </ol>
      {!en && (
        <button
          type="button"
          className="adm-btn"
          disabled={needs.length >= L.needs}
          onClick={() => onChange([...needs, { ...EMPTY_NEED }])}
        >
          Adaugă categorie
        </button>
      )}
    </div>
  );
};

// Partners shown as „Împreună cu” with their logos, in this order. They come from the Partners page.
const CampaignPartnersEditor = ({ value, onChange, allPartners }) => {
  const [toAdd, setToAdd] = useState('');
  const available = (allPartners ?? []).filter((p) => !value.some((v) => v.partnerId === p.id));

  const add = () => {
    const partner = available.find((p) => String(p.id) === toAdd);
    if (!partner) return;
    onChange([...value, { partnerId: partner.id, name: partner.name, logoUrl: partner.logoUrl }]);
    setToAdd('');
  };
  const move = (index, delta) => {
    const copy = [...value];
    const [item] = copy.splice(index, 1);
    copy.splice(index + delta, 0, item);
    onChange(copy);
  };

  return (
    <div className="adm-partners-editor">
      {value.length === 0 && <p className="adm-muted">Niciun partener. Partenerii apar pe site sub titlul campaniei, la „Împreună cu”, cu logo-ul lor.</p>}
      <ul className="adm-partner-rows">
        {value.map((p, index) => (
          <li key={p.partnerId} className="adm-partner-row adm-campaign-partner-row">
            <span className="adm-partner-logo">{p.logoUrl ? <img src={assetUrl(p.logoUrl)} alt="" /> : '—'}</span>
            <strong className="adm-partner-name">{p.name}</strong>
            <span className="adm-row-actions">
              <button type="button" className="adm-icon-btn" disabled={index === 0} onClick={() => move(index, -1)} aria-label="Mută în sus"><ArrowUpIcon size={15} /></button>
              <button type="button" className="adm-icon-btn" disabled={index === value.length - 1} onClick={() => move(index, 1)} aria-label="Mută în jos"><ArrowDownIcon size={15} /></button>
              <button type="button" className="adm-icon-btn adm-icon-danger" onClick={() => onChange(value.filter((_, i) => i !== index))} aria-label="Elimină"><XIcon size={15} /></button>
            </span>
          </li>
        ))}
      </ul>
      <div className="adm-inline-form">
        <select className="adm-input" value={toAdd} onChange={(e) => setToAdd(e.target.value)} disabled={value.length >= L.partners}>
          <option value="">Alege un partener…</option>
          {available.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        <button type="button" className="adm-btn" onClick={add} disabled={!toAdd}>Adaugă</button>
        <Link to="/admin/parteneri" className="adm-link" target="_blank">Partener nou <ExternalLinkIcon size={14} /></Link>
      </div>
      <p className="adm-field-hint">Un partener nou îl adaugi din pagina Parteneri. Dacă nu vrei să apară și în bara de parteneri de jos, alege „Doar pe evenimente și campanii”.</p>
    </div>
  );
};

// Loads the campaign, then mounts a fresh form for it (keyed by id, so switching campaigns resets the form).
const CampaignEditorPage = () => {
  const { id } = useParams();
  const isNew = !id;
  const resource = useAdminResource(`campaign-${id ?? 'new'}`, () => (isNew ? Promise.resolve(null) : adminApi.campaigns.get(id)));
  const partnersResource = useAdminResource('partners', () => adminApi.partners.list());

  if (!isNew && resource.status !== 'ready') {
    return (
      <>
        <PageHeader title="Editează campania" />
        <StateBlock status={resource.status} error={resource.error} onRetry={resource.reload} />
      </>
    );
  }

  return <CampaignForm key={id ?? 'new'} id={id} saved={isNew ? null : resource.data} allPartners={partnersResource.data} />;
};

const CampaignForm = ({ id, saved: initialSaved, allPartners }) => {
  const isNew = !id;
  const navigate = useNavigate();
  const toast = useToast();
  const confirm = useConfirm();

  const initialForm = initialSaved ? toForm(initialSaved) : EMPTY_CAMPAIGN;
  const [saved, setSaved] = useState(initialSaved);
  const [form, setForm] = useState(initialForm);
  const [initial, setInitial] = useState(initialForm);
  const [lang, setLang] = useState('ro');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const dirty = useMemo(() => JSON.stringify(form) !== JSON.stringify(initial), [form, initial]);

  // Warn before closing the tab with unsaved changes.
  useEffect(() => {
    if (!dirty) return undefined;
    const onBeforeUnload = (event) => event.preventDefault();
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty]);

  const set = (name) => (value) => {
    setError(null);
    setForm((f) => ({ ...f, [name]: typeof value === 'function' ? value(f[name]) : value }));
  };
  const bind = (name) => ({ value: form[name], onChange: (e) => set(name)(e.target.value) });

  const save = async (event) => {
    event.preventDefault();
    const problem = validateCampaign(form);
    if (problem) {
      setError(problem);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const result = isNew
        ? await adminApi.campaigns.create(toPayload(form))
        : await adminApi.campaigns.update(id, toPayload(form));
      const next = toForm(result);
      setSaved(result);
      setForm(next);
      setInitial(next);
      toast(isNew ? (result.isPublished ? 'Campania a fost publicată.' : 'Ciorna a fost salvată.') : 'Modificările au fost salvate.');
      if (isNew) navigate(`/admin/donatii/${result.id}`, { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    try {
      const confirmed = await confirm({
        title: 'Ștergi campania?',
        message: <><strong>{saved.title}</strong> dispare de pe site și nu poate fi recuperată.</>,
        confirmLabel: 'Șterge campania',
        workingLabel: 'Se șterge…',
        tone: 'danger',
        action: () => adminApi.campaigns.remove(id),
      });
      if (!confirmed) return;
      toast('Campania a fost ștearsă.');
      navigate('/admin/donatii');
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  const en = lang === 'en';
  const suffix = en ? 'En' : '';
  const periodOk = form.startDate && form.endDate && form.endDate >= form.startDate;

  return (
    <form onSubmit={save} className="adm-editor">
      <PageHeader
        title={isNew ? 'Campanie nouă' : 'Editează campania'}
        subtitle={isNew ? 'Campania apare pe pagina Donații imediat după salvare, dacă e bifată „Publicată”.' : `#${id} · ${saved?.title}`}
      >
        <Link to="/admin/donatii" className="adm-btn"><ArrowLeftIcon size={16} />Înapoi</Link>
        {saved?.isPublished && (
          <a href={publicCampaignUrl(id)} target="_blank" rel="noreferrer" className="adm-btn">Vezi pe site <ExternalLinkIcon size={15} /></a>
        )}
      </PageHeader>

      <div className="adm-editor-grid">
        <div className="adm-editor-main">
          <section className="adm-card">
            <div className="adm-card-head">
              <h2>Texte</h2>
              <div className="adm-tabs adm-tabs-small" role="tablist">
                <button type="button" role="tab" aria-selected={!en} className={`adm-tab ${!en ? 'active' : ''}`} onClick={() => setLang('ro')}>Română</button>
                <button type="button" role="tab" aria-selected={en} className={`adm-tab ${en ? 'active' : ''}`} onClick={() => setLang('en')}>English</button>
              </div>
            </div>

            {en && (
              <p className="adm-field-hint adm-hint-box">
                Opțional. Câmpurile goale afișează textul în română pe versiunea în engleză a site-ului. Traducerile categoriilor sunt mai jos, la „Ce se strânge”.
              </p>
            )}

            <Field label={en ? 'Title' : 'Titlu'} required={!en} count={form[`title${suffix}`].length} max={L.title}>
              <input className="adm-input adm-input-lg" maxLength={L.title} {...bind(`title${suffix}`)} placeholder={en ? form.title : undefined} />
            </Field>

            <Field
              label={en ? 'Description' : 'Descriere'}
              required={!en}
              count={form[`intro${suffix}`].length}
              max={L.intro}
              hint="Apare sub titlu. Un rând liber începe un paragraf nou."
            >
              <textarea className="adm-input" rows={6} {...bind(`intro${suffix}`)} placeholder={en ? form.intro : undefined} />
            </Field>

            <Field label={en ? 'Drop-off location' : 'Unde se aduc donațiile'} count={form[`location${suffix}`].length} max={L.location}>
              <input className="adm-input" maxLength={L.location} {...bind(`location${suffix}`)} placeholder={en ? form.location : undefined} />
            </Field>
          </section>

          <section className="adm-card">
            <div className="adm-card-head">
              <h2>Parteneri</h2>
            </div>
            <CampaignPartnersEditor value={form.partners} onChange={set('partners')} allPartners={allPartners} />
          </section>

          <section className="adm-card">
            <div className="adm-card-head">
              <h2>Ce se strânge</h2>
              <span className="adm-muted">{form.needs.length}/{L.needs} categorii</span>
            </div>
            <NeedsEditor needs={form.needs} onChange={set('needs')} en={en} />
          </section>
        </div>

        <aside className="adm-editor-side">
          <section className="adm-card">
            <h2 className="adm-card-title">Detalii</h2>

            <div className="adm-form-row adm-form-row-top">
              <Field label="Început" required>
                <input className="adm-input" type="date" {...bind('startDate')} />
              </Field>
              <Field label="Sfârșit" required>
                <input className="adm-input" type="date" min={form.startDate || undefined} {...bind('endDate')} />
              </Field>
            </div>
            {periodOk && <p className="adm-field-hint adm-period-hint">Pe site: {formatPeriod(form.startDate, form.endDate, 'ro-RO')}. Ambele zile sunt incluse.</p>}

            <Field label="Afiș" hint="Opțional, ex. afișul de pe Instagram. Apare lângă descriere.">
              <div className="adm-logo-field">
                <span className="adm-logo-preview adm-poster-preview">
                  {form.imageUrl ? <img src={assetUrl(form.imageUrl)} alt="" /> : <span className="adm-muted">fără afiș</span>}
                </span>
                <div className="adm-form-stack">
                  <ImageUploadButton folder="campaigns" label="Încarcă afiș" onUploaded={set('imageUrl')} />
                  {form.imageUrl && <button type="button" className="adm-btn adm-btn-danger" onClick={() => set('imageUrl')('')}>Elimină afișul</button>}
                </div>
              </div>
            </Field>

            <label className="adm-check">
              <input type="checkbox" checked={form.isPublished} onChange={(e) => set('isPublished')(e.target.checked)} />
              Publicată pe site
            </label>
            {!form.isPublished && <p className="adm-field-hint">Ciornă: o vezi doar aici, în administrare.</p>}
            {saved && <p className="adm-field-hint">Stare acum: <CampaignStatusTag campaign={saved} /></p>}
          </section>

          <section className="adm-card adm-save-card">
            {error && <div className="adm-alert adm-alert-error">{error}</div>}
            {dirty && !error && <p className="adm-muted">Ai modificări nesalvate.</p>}
            <button type="submit" className="adm-btn adm-btn-primary adm-btn-block" disabled={saving || (!isNew && !dirty)}>
              {saving ? 'Se salvează…' : isNew ? (form.isPublished ? 'Publică campania' : 'Salvează ciorna') : 'Salvează modificările'}
            </button>
            {!isNew && (
              <button type="button" className="adm-btn adm-btn-danger adm-btn-block" onClick={remove}>Șterge campania</button>
            )}
          </section>
        </aside>
      </div>
    </form>
  );
};

export default CampaignEditorPage;
