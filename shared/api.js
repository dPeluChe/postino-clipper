/**
 * Postino Clipper API client
 * All requests go to localhost only — never to the internet.
 */

import { API, ERROR_CODES } from './constants.js';
import { getToken, getPort } from './storage.js';

/**
 * Check if Postino is running (no auth required)
 * Returns { ok: true, port } or { ok: false, error }
 */
export async function checkHealth() {
  const port = await getPort();

  const result = await tryHealthOnPort(port);
  if (result.ok) return result;

  // Try fallback port
  const fallbackPort = port === API.DEFAULT_PORT ? API.FALLBACK_PORT : API.DEFAULT_PORT;
  const fallback = await tryHealthOnPort(fallbackPort);
  if (fallback.ok) return fallback;

  return { ok: false, error: 'Postino is not running' };
}

async function tryHealthOnPort(port) {
  try {
    const res = await fetch(`${API.BASE(port)}${API.ENDPOINTS.HEALTH}`, {
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) return { ok: false };
    const data = await res.json();
    return data.status === 'ok' ? { ok: true, port } : { ok: false };
  } catch {
    return { ok: false };
  }
}

/**
 * Send a clip to Postino via POST /ingest
 * @returns {{ ok: boolean, resource_id?: number, note_id?: number, error?: string }}
 */
export async function ingest(payload) {
  const [token, port] = await Promise.all([getToken(), getPort()]);
  if (!token) return { ok: false, error: ERROR_CODES.NO_TOKEN };

  const url = `${API.BASE(port)}${API.ENDPOINTS.INGEST}`;

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        [API.HEADERS.TOKEN]: token,
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(10000),
    });

    if (res.status === 401) return { ok: false, error: ERROR_CODES.INVALID_TOKEN };
    if (!res.ok) return { ok: false, error: `HTTP ${res.status}` };

    const data = await res.json();
    return { ok: true, resource_id: data.resource_id, note_id: data.note_id };
  } catch (err) {
    return { ok: false, error: err.message || 'Network error' };
  }
}

/**
 * Delete a resource from Postino via DELETE /resources/:id
 * Returns { ok: true } or { ok: false, error, notFound } — caller always removes locally.
 */
export async function deleteResource(resourceId) {
  const [token, port] = await Promise.all([getToken(), getPort()]);
  if (!token) return { ok: false, error: ERROR_CODES.NO_TOKEN };

  const url = `${API.BASE(port)}${API.ENDPOINTS.DELETE(resourceId)}`;

  try {
    const res = await fetch(url, {
      method: 'DELETE',
      headers: { [API.HEADERS.TOKEN]: token },
      signal: AbortSignal.timeout(5000),
    });

    if (res.status === 404) return { ok: false, notFound: true };
    if (res.status === 401) return { ok: false, error: ERROR_CODES.INVALID_TOKEN };
    if (!res.ok) return { ok: false, error: `HTTP ${res.status}` };

    return { ok: true };
  } catch (err) {
    return { ok: false, error: err.message || 'Network error' };
  }
}
