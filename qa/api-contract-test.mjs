#!/usr/bin/env node
// Contract tests for the ASIMBV API: status codes, headers and response shapes, as specified in
// docs/api/REST-API-Audit-and-Fix-Plan.md (sections 3 and 5). No dependencies: Node 18+.
//
//   BASE_URL=http://localhost:5197 ADMIN_EMAIL=... ADMIN_PASSWORD=... node qa/api-contract-test.mjs
//
// Run it against a LOCAL or test backend, never production: it creates mock data (removed at the end,
// all of it uses the reserved domain qa-asimbv.invalid) and ends with 6 failed logins, which locks the
// admin login for one minute from this IP.

const BASE = (process.env.BASE_URL ?? 'http://localhost:5197').replace(/\/$/, '');
const ADMIN_EMAIL = process.env.ADMIN_EMAIL;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;

let passed = 0;
const failures = [];

const check = (name, condition, extra = '') => {
  if (condition) passed++;
  else failures.push(`${name}${extra ? ` (${extra})` : ''}`);
};

const call = async (method, path, { body, token, form, headers = {} } = {}) => {
  const init = { method, headers: { ...headers }, redirect: 'manual' };
  if (token) init.headers.Authorization = `Bearer ${token}`;
  if (form) init.body = form;
  else if (body !== undefined) {
    init.headers['Content-Type'] ??= 'application/json';
    init.body = typeof body === 'string' ? body : JSON.stringify(body);
  }
  const response = await fetch(`${BASE}${path}`, init);
  const text = await response.text();
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch { /* not JSON */ }
  return { status: response.status, headers: response.headers, json, text };
};

/** Every error must be problem details with a stable code and a traceId. */
const expectProblem = (name, res, status, code) => {
  check(`${name}: status ${status}`, res.status === status, `got ${res.status}`);
  check(`${name}: problem+json`, (res.headers.get('content-type') ?? '').startsWith('application/problem+json'),
    res.headers.get('content-type') ?? 'no content-type');
  check(`${name}: code ${code}`, res.json?.code === code, `got ${res.json?.code}`);
  check(`${name}: type/title/status/traceId`,
    typeof res.json?.type === 'string' && typeof res.json?.title === 'string'
      && res.json?.status === status && typeof res.json?.traceId === 'string');
};

// Location may be absolute (CreatedAtAction) or relative: compare the path.
const locationPath = (res) => {
  const value = res.headers.get('location');
  return value ? new URL(value, BASE).pathname : null;
};

const isUtc = (value) => typeof value === 'string' && /T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/.test(value);
const unique = Date.now().toString(36);

// ── Public: events, partners, announcements ─────────────────────────────────────────────────────────
{
  const list = await call('GET', '/api/events');
  check('GET /api/events: 200 array', list.status === 200 && Array.isArray(list.json));
  check('events: images is an array', list.json?.every((e) => Array.isArray(e.images)));
  check('events: internal newsletter fields not exposed', list.json?.every((e) => !('newsletterSentAt' in e)));

  if (list.json?.length) {
    const first = list.json[0];
    const one = await call('GET', `/api/events/${first.id}`);
    check('GET /api/events/{id}: 200', one.status === 200 && one.json?.id === first.id);
    const partners = await call('GET', `/api/events/${first.id}/partners`);
    check('GET /api/events/{id}/partners: 200 array', partners.status === 200 && Array.isArray(partners.json));
  }

  const byCategory = await call('GET', '/api/events?category=workshop');
  check('GET /api/events?category=workshop (any case): 200', byCategory.status === 200
    && byCategory.json.every((e) => e.category === 'Workshop'));
  expectProblem('GET /api/events?category=nope', await call('GET', '/api/events?category=nope'), 400, 'validation_failed');
  expectProblem('GET /api/events/999999', await call('GET', '/api/events/999999'), 404, 'not_found');
  expectProblem('GET /api/events/abc', await call('GET', '/api/events/abc'), 404, 'not_found');
  expectProblem('GET /api/events/999999/partners', await call('GET', '/api/events/999999/partners'), 404, 'not_found');

  const partners = await call('GET', '/api/partners');
  check('GET /api/partners: 200 array', partners.status === 200 && Array.isArray(partners.json));
  check('GET /api/partners: no deprecation header', !partners.headers.get('deprecation'));
  const featured = await call('GET', '/api/partners?featured=true');
  check('GET /api/partners?featured: deprecated', featured.status === 200
    && !!featured.headers.get('deprecation') && !!featured.headers.get('sunset'));

  const announcement = await call('GET', '/api/announcements/active');
  check('GET /api/announcements/active: 200 or 204', [200, 204].includes(announcement.status));
  check('GET /api/announcements/active: 204 has no body', announcement.status !== 204 || announcement.text === '');
}

// ── Framework-produced errors use the same shape ────────────────────────────────────────────────────
expectProblem('GET unknown route', await call('GET', '/api/no-such-route'), 404, 'not_found');
expectProblem('PUT /api/events (405)', await call('PUT', '/api/events', { body: {} }), 405, 'method_not_allowed');
expectProblem('POST /api/contact-messages malformed JSON',
  await call('POST', '/api/contact-messages', { body: '{"name":' }), 400, 'validation_failed');
expectProblem('POST /api/contact-messages wrong content type',
  await call('POST', '/api/contact-messages', { body: 'x', headers: { 'Content-Type': 'text/plain' } }), 415, 'unsupported_media_type');

// ── Removed endpoints ───────────────────────────────────────────────────────────────────────────────
for (const [method, path] of [['GET', '/api/contact'], ['GET', '/api/newsletter/subscribers'],
  ['GET', '/api/newsletter/stats'], ['POST', '/api/admin/login'], ['GET', '/api/admin/session']]) {
  const res = await call(method, path, { body: method === 'POST' ? {} : undefined });
  check(`${method} ${path}: removed`, res.status === 404 || res.status === 405, `got ${res.status}`);
}

// ── Contact messages ────────────────────────────────────────────────────────────────────────────────
const contactBody = {
  name: 'QA Contract',
  email: `contract-${unique}@qa-asimbv.invalid`,
  subject: 'Altele',
  message: `Contract test ${unique}`,
};
{
  const invalid = await call('POST', '/api/contact-messages', { body: { name: '', email: 'x', subject: 'nope', message: '' } });
  expectProblem('POST /api/contact-messages invalid', invalid, 400, 'validation_failed');
  check('contact: every invalid field listed', ['name', 'email', 'subject', 'message']
    .every((f) => Array.isArray(invalid.json?.errors?.[f])), JSON.stringify(invalid.json?.errors));

  for (const typo of ['mihnea@unitbv.student.ro', 'ana@student.unitbv.com', 'ana@studentunitbv.ro']) {
    const res = await call('POST', '/api/contact-messages', { body: { ...contactBody, email: typo } });
    check(`contact: mistyped university domain ${typo} -> 400 errors.email`,
      res.status === 400 && /student\.unitbv\.ro/.test(res.json?.errors?.email?.[0] ?? ''), `got ${res.status}`);
  }
  const typoSub = await call('POST', '/api/newsletter/subscriptions', { body: { email: 'x@unitbv.student.ro' } });
  check('subscriptions: mistyped university domain -> 400', typoSub.status === 400 && !!typoSub.json?.errors?.email);

  const created = await call('POST', '/api/contact-messages', { body: contactBody });
  check('POST /api/contact-messages: 202, no body', created.status === 202 && created.text === '', `got ${created.status}`);
  for (const ok of [`a.b-${unique}@student.unitbv.ro`, `prof-${unique}@unitbv.ro`]) {
    const res = await call('POST', '/api/contact-messages', { body: { ...contactBody, email: ok, message: `${contactBody.message} ${ok}` } });
    check(`contact: ${ok.split('@')[1]} accepted`, res.status === 202, `got ${res.status}`);
  }
  const repeat = await call('POST', '/api/contact-messages', { body: contactBody });
  check('POST /api/contact-messages repeat: 202 (deduplicated)', repeat.status === 202);

  const legacy = await call('POST', '/api/contact', { body: { ...contactBody, message: `${contactBody.message} legacy` } });
  check('POST /api/contact (alias): 202 + Deprecation/Sunset/Link', legacy.status === 202
    && !!legacy.headers.get('deprecation') && !!legacy.headers.get('sunset')
    && (legacy.headers.get('link') ?? '').includes('/api/contact-messages'));
  const fresh = await call('POST', '/api/contact-messages', { body: { ...contactBody, message: `${contactBody.message} fresh` } });
  check('POST /api/contact-messages: no Deprecation header', !fresh.headers.get('deprecation'));
}

// ── Newsletter subscriptions ────────────────────────────────────────────────────────────────────────
const subscriberEmail = `sub-${unique}@qa-asimbv.invalid`;
{
  const invalid = await call('POST', '/api/newsletter/subscriptions', { body: { email: 'not-an-email' } });
  expectProblem('POST subscriptions invalid email', invalid, 400, 'validation_failed');
  check('subscriptions: errors.email', Array.isArray(invalid.json?.errors?.email));

  const created = await call('POST', '/api/newsletter/subscriptions', { body: { email: subscriberEmail, name: 'QA' } });
  check('POST /api/newsletter/subscriptions: 201', created.status === 201, `got ${created.status}`);
  check('subscription: { email, name, subscribedAt (UTC) }', created.json?.email === subscriberEmail
    && created.json?.name === 'QA' && isUtc(created.json?.subscribedAt), JSON.stringify(created.json));
  check('subscription: unsubscribe token never returned', !JSON.stringify(created.json ?? {}).toLowerCase().includes('token'));
  check('subscription: no success/message envelope', created.json && !('success' in created.json) && !('message' in created.json));

  expectProblem('POST subscriptions duplicate',
    await call('POST', '/api/newsletter/subscriptions', { body: { email: subscriberEmail.toUpperCase() } }), 409, 'already_subscribed');
  expectProblem('POST /api/newsletter/subscribe (alias) duplicate',
    await call('POST', '/api/newsletter/subscribe', { body: { email: subscriberEmail } }), 409, 'already_subscribed');

  expectProblem('DELETE subscriptions unknown token',
    await call('DELETE', '/api/newsletter/subscriptions/not-a-real-token'), 404, 'not_found');
  expectProblem('DELETE /api/newsletter/unsubscribe (alias) unknown token',
    await call('DELETE', '/api/newsletter/unsubscribe?token=nope'), 404, 'not_found');
}

// ── Admin ───────────────────────────────────────────────────────────────────────────────────────────
{
  const noToken = await call('GET', '/api/admin/stats');
  expectProblem('GET /api/admin/stats without token', noToken, 401, 'unauthenticated');
  check('401 has WWW-Authenticate: Bearer', (noToken.headers.get('www-authenticate') ?? '').startsWith('Bearer'));
  expectProblem('GET /api/admin/stats bad token', await call('GET', '/api/admin/stats', { token: 'garbage' }), 401, 'unauthenticated');
}

if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
  failures.push('ADMIN_EMAIL / ADMIN_PASSWORD not set: admin tests skipped');
} else {
  const login = await call('POST', '/api/admin/sessions', { body: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD } });
  check('POST /api/admin/sessions: 201 + Location', login.status === 201
    && locationPath(login) === '/api/admin/sessions/current', `got ${login.status} ${login.headers.get('location')}`);
  check('session: { token, email, expiresAt }', typeof login.json?.token === 'string'
    && login.json?.email === ADMIN_EMAIL.toLowerCase() && typeof login.json?.expiresAt === 'string');
  const token = login.json?.token;

  const current = await call('GET', '/api/admin/sessions/current', { token });
  check('GET /api/admin/sessions/current: 200', current.status === 200 && current.json?.email === ADMIN_EMAIL.toLowerCase());

  const stats = await call('GET', '/api/admin/stats', { token });
  check('GET /api/admin/stats: 200', stats.status === 200 && typeof stats.json?.events === 'number');

  // Messages
  const inbox = await call('GET', `/api/admin/messages?status=all&search=${unique}`, { token });
  check('GET /api/admin/messages: our messages stored once each', inbox.status === 200 && inbox.json?.length === 5,
    `got ${inbox.json?.length}`);
  check('messages: createdAt is UTC', inbox.json?.every((m) => isUtc(m.createdAt)), inbox.json?.[0]?.createdAt);
  expectProblem('GET /api/admin/messages?status=nope',
    await call('GET', '/api/admin/messages?status=nope', { token }), 400, 'validation_failed');
  if (inbox.json?.length) {
    const id = inbox.json[0].id;
    const patched = await call('PATCH', `/api/admin/messages/${id}`, { token, body: { isRead: true } });
    check('PATCH /api/admin/messages/{id}: 200 partial update', patched.status === 200 && patched.json?.isRead === true
      && patched.json?.message === inbox.json[0].message);
    expectProblem('PATCH messages notes too long',
      await call('PATCH', `/api/admin/messages/${id}`, { token, body: { notes: 'x'.repeat(2001) } }), 400, 'validation_failed');
    for (const m of inbox.json) {
      const del = await call('DELETE', `/api/admin/messages/${m.id}`, { token });
      check('DELETE /api/admin/messages/{id}: 204', del.status === 204);
    }
    expectProblem('DELETE messages again', await call('DELETE', `/api/admin/messages/${id}`, { token }), 404, 'not_found');
  }

  // Partners
  const partnerName = `QA Partner ${unique}`;
  const partner = await call('POST', '/api/admin/partners', { token, body: { name: partnerName, displayOrder: 999 } });
  const partnerLocation = locationPath(partner);
  check('POST /api/admin/partners: 201 + Location', partner.status === 201 && partnerLocation === `/api/admin/partners/${partner.json?.id}`,
    `got ${partner.status} ${partnerLocation}`);
  const partnerById = await call('GET', partnerLocation ?? '/nope', { token });
  check('partner Location resolves', partnerById.status === 200 && partnerById.json?.name === partnerName);
  expectProblem('POST partners duplicate name',
    await call('POST', '/api/admin/partners', { token, body: { name: partnerName.toUpperCase() } }), 409, 'partner_name_taken');
  const invalidPartner = await call('POST', '/api/admin/partners', { token, body: { name: '', type: 'nope', websiteUrl: 'ftp://x' } });
  expectProblem('POST partners invalid', invalidPartner, 400, 'validation_failed');
  check('partners: every invalid field listed', ['name', 'type', 'websiteUrl'].every((f) => invalidPartner.json?.errors?.[f]));

  // Events
  const eventBody = {
    title: `QA MOCK EVENT ${unique}`, date: '1 ianuarie 2099', category: 'Workshop',
    description: 'Contract test', images: ['/poze_evenimente/qa.png'],
    partners: partner.json?.id ? [{ partnerId: partner.json.id, role: 'Parteneri' }] : [],
  };
  const event = await call('POST', '/api/admin/events', { token, body: eventBody });
  const eventLocation = locationPath(event);
  check('POST /api/admin/events: 201 + Location', event.status === 201 && eventLocation === `/api/admin/events/${event.json?.id}`,
    `got ${event.status} ${eventLocation}`);
  const eventId = event.json?.id;
  if (eventId) {
    const pub = await call('GET', `/api/events/${eventId}`);
    check('public event: images array', pub.status === 200 && pub.json?.images?.[0] === '/poze_evenimente/qa.png');
    const pubPartners = await call('GET', `/api/events/${eventId}/partners`);
    check('public event partners', pubPartners.json?.[0]?.name === partnerName && pubPartners.json?.[0]?.role === 'Parteneri');
    const put = await call('PUT', `/api/admin/events/${eventId}`, { token, body: { ...eventBody, title: `${eventBody.title} edited`, partners: [] } });
    check('PUT /api/admin/events/{id}: 200 full replace', put.status === 200 && put.json?.title.endsWith('edited') && put.json?.partners.length === 0);
  }
  const invalidEvent = await call('POST', '/api/admin/events', { token, body: { category: 'Nope', partners: [{ partnerId: 1, role: '' }] } });
  expectProblem('POST events invalid', invalidEvent, 400, 'validation_failed');
  check('events: every invalid field listed', ['title', 'date', 'category', 'description', 'partners[0].role']
    .every((f) => invalidEvent.json?.errors?.[f]), JSON.stringify(Object.keys(invalidEvent.json?.errors ?? {})));
  expectProblem('PUT events missing', await call('PUT', '/api/admin/events/999999', { token, body: eventBody }), 404, 'not_found');

  // Newsletter (SMTP is usually not configured locally -> 503; with SMTP the test email would really be sent)
  if (eventId) {
    const preview = await call('POST', `/api/admin/newsletter/events/${eventId}/preview`, { token, body: {} });
    check('POST newsletter preview: 200 html', preview.status === 200 && typeof preview.json?.html === 'string');
    expectProblem('POST newsletter preview subject on 2 lines',
      await call('POST', `/api/admin/newsletter/events/${eventId}/preview`, { token, body: { subject: 'a\nb' } }), 400, 'validation_failed');
    if (preview.json && !preview.json.smtpConfigured) {
      expectProblem('POST newsletter send without SMTP',
        await call('POST', `/api/admin/newsletter/events/${eventId}/send`, { token, body: {} }), 503, 'email_not_configured');
    }
  }
  expectProblem('POST newsletter preview missing event',
    await call('POST', '/api/admin/newsletter/events/999999/preview', { token, body: {} }), 404, 'not_found');
  const status = await call('GET', '/api/admin/newsletter/status', { token });
  check('GET newsletter status: 200 or 204', [200, 204].includes(status.status));

  // Uploads
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0, 0, 0, 0, 0]);
  const upload = (folder, bytes, name) => {
    const form = new FormData();
    form.append('file', new Blob([bytes]), name);
    return call('POST', `/api/admin/uploads/${folder}`, { token, form });
  };
  const uploaded = await upload('events', png, 'qa.png');
  check('POST /api/admin/uploads/events: 201 + Location = url', uploaded.status === 201
    && locationPath(uploaded) === uploaded.json?.url && uploaded.json?.url?.startsWith('/api/uploads/events/'),
    `got ${uploaded.status}`);
  if (uploaded.json?.url) {
    const image = await call('GET', uploaded.json.url);
    check('uploaded image is served', image.status === 200);
  }
  expectProblem('upload text file', await upload('events', new TextEncoder().encode('hello world!'), 'a.txt'), 415, 'unsupported_media_type');
  expectProblem('upload unknown folder', await upload('nope', png, 'qa.png'), 404, 'not_found');
  const big = new Uint8Array(8 * 1024 * 1024 + 1024);
  big.set(png);
  expectProblem('upload over 8 MB', await upload('events', big, 'big.png'), 413, 'payload_too_large');

  // Subscribers (admin): find our subscriber, then erase it.
  const subscribers = await call('GET', '/api/admin/subscribers', { token });
  const ours = subscribers.json?.find((s) => s.email === subscriberEmail);
  check('GET /api/admin/subscribers: contains our subscriber', subscribers.status === 200 && !!ours);
  check('subscribers: subscribedAt is UTC, no token', isUtc(ours?.subscribedAt) && !('unsubscribeToken' in (ours ?? {})));

  // Cleanup
  if (eventId) check('DELETE /api/admin/events/{id}: 204', (await call('DELETE', `/api/admin/events/${eventId}`, { token })).status === 204);
  if (partner.json?.id) check('DELETE /api/admin/partners/{id}: 204', (await call('DELETE', `/api/admin/partners/${partner.json.id}`, { token })).status === 204);
  if (ours) check('DELETE /api/admin/subscribers/{id}: 204', (await call('DELETE', `/api/admin/subscribers/${ours.id}`, { token })).status === 204);

  // Rate limit (last: locks the login for a minute)
  const wrong = await call('POST', '/api/admin/sessions', { body: { email: ADMIN_EMAIL, password: 'definitely-wrong' } });
  expectProblem('POST sessions wrong password', wrong, 401, 'invalid_credentials');
  check('wrong password: WWW-Authenticate', !!wrong.headers.get('www-authenticate'));
  let limited;
  for (let i = 0; i < 6 && limited?.status !== 429; i++) {
    limited = await call('POST', '/api/admin/sessions', { body: { email: ADMIN_EMAIL, password: 'definitely-wrong' } });
  }
  expectProblem('login rate limit', limited, 429, 'rate_limited');
  check('429 has Retry-After', Number(limited.headers.get('retry-after')) > 0, limited.headers.get('retry-after'));
}

console.log(`\n${passed} passed, ${failures.length} failed`);
for (const failure of failures) console.log(`  ✗ ${failure}`);
process.exit(failures.length ? 1 : 0);
