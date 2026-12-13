import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { adminApi } from '../adminApi';
import { useConfirm, useToast } from '../contexts';
import { matchesSearch, plural } from '../format';
import { useAdminResource } from '../useAdminResource';
import { publicCampaignUrl } from '../campaignForm';
import { formatPeriod } from '../../utils/donations';
import PageHeader from '../components/PageHeader';
import StateBlock from '../components/StateBlock';
import CampaignStatusTag from '../components/CampaignStatusTag';
import { ExternalLinkIcon, PencilIcon, TrashIcon } from '../../components/icons';

const CampaignsListPage = () => {
  const navigate = useNavigate();
  const toast = useToast();
  const confirm = useConfirm();
  const [search, setSearch] = useState('');
  const resource = useAdminResource('campaigns', () => adminApi.campaigns.list());

  const campaigns = useMemo(
    () => (resource.data ?? []).filter((c) => matchesSearch(search, c.title, c.titleEn, c.location, ...c.partners.map((p) => p.name))),
    [resource.data, search],
  );

  const remove = async (campaign) => {
    try {
      const confirmed = await confirm({
        title: 'Ștergi campania?',
        message: <><strong>{campaign.title}</strong> dispare de pe site și nu poate fi recuperată. Dacă s-a încheiat, o poți lăsa publicată: apare la „Campanii încheiate”.</>,
        confirmLabel: 'Șterge campania',
        workingLabel: 'Se șterge…',
        tone: 'danger',
        action: () => adminApi.campaigns.remove(campaign.id),
      });
      if (!confirmed) return;
      resource.setData((list) => list.filter((c) => c.id !== campaign.id));
      toast('Campania a fost ștearsă.');
    } catch (error) {
      toast(error.message, 'error');
    }
  };

  return (
    <>
      <PageHeader title="Donații" subtitle="Campaniile de donații de pe pagina Donații a site-ului.">
        <Link to="/admin/donatii/nou" className="adm-btn adm-btn-primary">Campanie nouă</Link>
      </PageHeader>

      <div className="adm-filters">
        <input
          type="search"
          className="adm-input adm-search"
          placeholder="Caută după titlu, partener, loc…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="adm-card adm-card-flush">
        <StateBlock
          status={resource.status}
          error={resource.error}
          onRetry={resource.reload}
          empty={resource.status === 'ready' && campaigns.length === 0}
          emptyText={search ? 'Nicio campanie nu se potrivește.' : 'Încă nu există campanii. Apasă „Campanie nouă” ca să o adaugi pe prima.'}
        />
        {campaigns.length > 0 && (
          <table className="adm-table">
            <thead>
              <tr>
                <th>Campanie</th>
                <th>Perioadă</th>
                <th>Stare</th>
                <th>Detalii</th>
                <th aria-label="Acțiuni" />
              </tr>
            </thead>
            <tbody>
              {campaigns.map((c) => (
                <tr key={c.id} className="adm-row-click" onClick={() => navigate(`/admin/donatii/${c.id}`)}>
                  <td>
                    <strong>{c.title}</strong>
                    {c.partners.length > 0 && <div className="adm-muted">Împreună cu {c.partners.map((p) => p.name).join(', ')}</div>}
                  </td>
                  <td className="adm-muted">{formatPeriod(c.startDate, c.endDate, 'ro-RO')}</td>
                  <td><CampaignStatusTag campaign={c} /></td>
                  <td>
                    <div className="adm-tags">
                      <span className="adm-tag">{plural(c.needs.length, 'categorie', 'categorii')}</span>
                      <span className={`adm-tag ${c.titleEn ? 'adm-tag-ok' : 'adm-tag-warn'}`}>{c.titleEn ? 'EN' : 'fără EN'}</span>
                      {c.imageUrl && <span className="adm-tag">afiș</span>}
                    </div>
                  </td>
                  <td className="adm-row-actions" onClick={(ev) => ev.stopPropagation()}>
                    {c.isPublished && (
                      <a className="adm-icon-btn" href={publicCampaignUrl(c.id)} target="_blank" rel="noreferrer" title="Vezi pe site">
                        <ExternalLinkIcon size={16} />
                      </a>
                    )}
                    <Link className="adm-icon-btn" to={`/admin/donatii/${c.id}`} title="Editează"><PencilIcon size={16} /></Link>
                    <button type="button" className="adm-icon-btn adm-icon-danger" onClick={() => remove(c)} title="Șterge"><TrashIcon size={16} /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
};

export default CampaignsListPage;
