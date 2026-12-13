export const ROUTES = {
  home: '/',
  events: '/evenimente',
  eventDetails: (id) => `/evenimente/${id}`,
  contact: '/contact',
  partners: '/parteneri', // redirects to the partners bar
  donations: '/donatii',
  // Old Form 230 page, now the #formular-230 section of /donatii (redirects).
  taxForm: '/formular-230',
  taxFormAlias: '/redirectioneaza-3.5',
  unsubscribe: '/dezabonare',
  feedback: '/feedback',
  privacyPolicy: '/politica-de-confidentialitate',
  admin: '/admin',
};

export const EVENT_DETAILS_PATTERN = '/evenimente/:id';

// Page URLs are Romanian; these English ones were used until Dec 2026 and are still linked from old
// newsletters, posts and search results. Caddy answers them with a 301 (deploy/Caddyfile); the routes in
// App.jsx cover the dev server and links followed inside the app.
export const LEGACY_ROUTES = {
  events: '/events',
  eventDetails: '/event-details/:id',
  privacyPolicy: '/privacy-policy',
};
