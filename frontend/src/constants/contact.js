// Keep in sync with ContactMessage.AllowedSubjects in the backend.
export const SUBJECT_OPTIONS = [
  'Întrebare generală',
  'Înscriere & Voluntariat',
  'Parteneriate & Sponsorizări',
  'Hackathon & Competiții',
  'Feedback sau Sugestii',
  'Altele',
];

// ?subiect=<key> on /contact preselects the subject, so links from the home page land on the right topic.
export const SUBJECT_PRESETS = {
  voluntariat: 'Înscriere & Voluntariat',
  parteneriate: 'Parteneriate & Sponsorizări',
};

export const CONTACT_FIELDS = ['name', 'email', 'subject', 'message'];

export const MESSAGE_MAX_LENGTH = 1000;
