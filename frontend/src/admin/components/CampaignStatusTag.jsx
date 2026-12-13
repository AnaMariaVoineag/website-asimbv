import { CAMPAIGN_STATUS_LABELS } from '../options';

const STATUS_TAGS = { active: 'adm-tag-ok', upcoming: '', ended: 'adm-tag-muted' };

// "ciornă" for drafts, otherwise the status the backend computed from the dates.
const CampaignStatusTag = ({ campaign }) =>
  campaign.isPublished ? (
    <span className={`adm-tag ${STATUS_TAGS[campaign.status] ?? ''}`}>{CAMPAIGN_STATUS_LABELS[campaign.status] ?? campaign.status}</span>
  ) : (
    <span className="adm-tag adm-tag-warn" title="Nu apare pe site până nu o publici">ciornă</span>
  );

export default CampaignStatusTag;
