import { API_BASE } from '../config';

/**
 * A failed API call. Every API error is RFC 9457 problem details (docs/api/REST-API-Audit-and-Fix-Plan.md):
 * branch on `code` (stable, e.g. 'already_subscribed'), never on the status number or the text.
 * `message` is the server's Romanian `detail`; show translated text with utils/errorText.js.
 */
export class ApiError extends Error {
  constructor(status, problem = null) {
    super(problem?.detail || `Eroare server: ${status}`);
    this.name = 'ApiError';
    this.status = status;
    this.code = problem?.code ?? null;
    this.fieldErrors = problem?.errors ?? {};
  }
}

const readProblem = async (response) => {
  if (!(response.headers.get('content-type') ?? '').includes('json')) return null;
  try {
    return await response.json();
  } catch {
    return null;
  }
};

export const request = (path, options) => fetch(`${API_BASE}${path}`, options);

/** Throws an ApiError for a non-2xx response. */
export const ensureOk = async (response) => {
  if (!response.ok) throw new ApiError(response.status, await readProblem(response));
  return response;
};

const jsonInit = (method, body, signal) => ({
  method,
  signal,
  headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
  body: body === undefined ? undefined : JSON.stringify(body),
});

/** Sends a request; resolves to the JSON body, or null when there is none (202/204). */
export const send = async (path, { method = 'GET', body, signal } = {}) => {
  const response = await ensureOk(await request(path, jsonInit(method, body, signal)));
  const text = await response.text();
  return text ? JSON.parse(text) : null;
};

export const getJson = (path, options) => send(path, options);

// For optional data: a failure just means an empty list.
export const getJsonList = async (path, options) => {
  try {
    const data = await send(path, options);
    return Array.isArray(data) ? data : [];
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    return [];
  }
};

export const postJson = (path, body) => send(path, { method: 'POST', body });

/** Like send, but also returns the status (e.g. 201 created vs 200 already existed). */
export const sendWithStatus = async (path, { method = 'GET', body, signal } = {}) => {
  const response = await ensureOk(await request(path, jsonInit(method, body, signal)));
  const text = await response.text();
  return { status: response.status, data: text ? JSON.parse(text) : null };
};
