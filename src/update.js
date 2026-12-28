/**
 * Aviso de actualización: consulta la última release pública de GitHub, la
 * compara con la versión instalada y guarda la caché y el «más tarde».
 * No envía datos del usuario.
 */

export const UPDATE_KEY = 'pulso.update.v1';
export const RELEASE_API_URL = 'https://api.github.com/repos/flufyy-ao-909/pulso-ai/releases/latest';
export const RELEASES_PAGE_URL = 'https://github.com/flufyy-ao-909/pulso-ai/releases/latest';
export const UPDATE_CHECK_TTL_MS = 60 * 60 * 1000;
export const UPDATE_SNOOZE_MS = 24 * 60 * 60 * 1000;

export class UpdateError extends Error {
  constructor(message, code = 'UPDATE_ERROR', status = 0) {
    super(message);
    this.name = 'UpdateError';
    this.code = code;
    this.status = status;
  }
}

const DEFAULT_STATE = {
  release: null,
  checkedAt: 0,
  dismissedVersion: '',
  dismissedAt: 0,
};

/**
 * Devuelve { text, parts } de una versión tipo "v1.6.0", "1.6" o "1.6.0".
 * Devuelve null si el texto no empieza por un número de versión.
 */
export function parseVersion(value) {
  const raw = String(value ?? '').trim();
  const match = /^v?(\d+)(?:\.(\d+))?(?:\.(\d+))?/i.exec(raw);
  if (!match) return null;
  return {
    text: match[0].replace(/^v/i, ''),
    parts: [Number(match[1]), Number(match[2] || 0), Number(match[3] || 0)],
  };
}

export function normalizeVersion(value) {
  const parsed = parseVersion(value);
  return parsed ? parsed.text : null;
}

/** Devuelve 1 si a > b, -1 si a < b, 0 si son iguales y null si no son válidas. */
export function compareVersions(a, b) {
  const left = parseVersion(a);
  const right = parseVersion(b);
  if (!left || !right) return null;
  for (let i = 0; i < 3; i += 1) {
    if (left.parts[i] > right.parts[i]) return 1;
    if (left.parts[i] < right.parts[i]) return -1;
  }
  return 0;
}

export function isNewerVersion(latest, current) {
  return compareVersions(latest, current) === 1;
}

function cleanText(value, maxLength) {
  if (typeof value !== 'string') return '';
  return value.replace(/\s+/g, ' ').trim().slice(0, maxLength);
}

function safeGithubUrl(value) {
  if (typeof value !== 'string') return '';
  const url = value.trim();
  return /^https:\/\/github\.com\/[^\s]+$/i.test(url) ? url : '';
}

/**
 * Convierte la respuesta de la API de GitHub en un objeto pequeño y validado.
 */
export function normalizeRelease(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new UpdateError('La respuesta de actualización no es válida.', 'UPDATE_DATA');
  }
  const rawTag = cleanText(payload.tag_name, 60);
  const version = normalizeVersion(rawTag);
  if (!version) throw new UpdateError('La versión de la última release no es válida.', 'UPDATE_DATA');

  const url = safeGithubUrl(payload.html_url) || RELEASES_PAGE_URL;
  const assets = Array.isArray(payload.assets) ? payload.assets : [];
  const zipAssets = assets.filter((asset) => asset
    && typeof asset.browser_download_url === 'string'
    && /^https:\/\/github\.com\/[^\s]+\.zip$/i.test(asset.browser_download_url.trim()));
  const preferredZip = zipAssets.find((asset) => /pulso-ai/i.test(String(asset.name || '')) && /^pulso-ai.*\.zip$/i.test(String(asset.name || '')))
    || zipAssets.find((asset) => /pulso-ai/i.test(String(asset.name || asset.browser_download_url || '')))
    || zipAssets[0];
  const zipUrl = preferredZip ? preferredZip.browser_download_url.trim() : '';

  return {
    version,
    tag: rawTag,
    name: cleanText(payload.name, 100) || `Pulso AI v${version}`,
    url,
    zipUrl,
    publishedAt: typeof payload.published_at === 'string' ? payload.published_at : '',
  };
}

function sanitizeStoredRelease(release) {
  if (!release || typeof release !== 'object' || Array.isArray(release)) return null;
  const version = normalizeVersion(release.version);
  if (!version) return null;
  return {
    version,
    tag: cleanText(release.tag, 60) || `v${version}`,
    name: cleanText(release.name, 100) || `Pulso AI v${version}`,
    url: safeGithubUrl(release.url) || RELEASES_PAGE_URL,
    zipUrl: safeGithubUrl(release.zipUrl) && /\.zip$/i.test(release.zipUrl) ? release.zipUrl.trim() : '',
    publishedAt: typeof release.publishedAt === 'string' ? release.publishedAt : '',
  };
}

export function sanitizeUpdateState(input) {
  const merged = { ...DEFAULT_STATE, ...(input && typeof input === 'object' && !Array.isArray(input) ? input : {}) };
  return {
    release: sanitizeStoredRelease(merged.release),
    checkedAt: Number.isFinite(Number(merged.checkedAt)) ? Number(merged.checkedAt) : 0,
    dismissedVersion: normalizeVersion(merged.dismissedVersion) || '',
    dismissedAt: Number.isFinite(Number(merged.dismissedAt)) ? Number(merged.dismissedAt) : 0,
  };
}

async function readUpdateRaw() {
  try {
    if (typeof chrome !== 'undefined' && chrome.storage?.local) {
      const data = await chrome.storage.local.get(UPDATE_KEY);
      return data?.[UPDATE_KEY] ?? null;
    }
    const raw = globalThis.localStorage?.getItem(UPDATE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

async function writeUpdateRaw(value) {
  try {
    if (typeof chrome !== 'undefined' && chrome.storage?.local) {
      await chrome.storage.local.set({ [UPDATE_KEY]: value });
      return;
    }
    globalThis.localStorage?.setItem(UPDATE_KEY, JSON.stringify(value));
  } catch {
    // Sin almacenamiento: el aviso se calcula igualmente en memoria.
  }
}

export async function getUpdateState() {
  return sanitizeUpdateState(await readUpdateRaw());
}

let saveChain = Promise.resolve();

export function saveUpdateState(patch) {
  const task = saveChain.then(async () => {
    const current = await getUpdateState();
    const next = sanitizeUpdateState({ ...current, ...(patch || {}) });
    await writeUpdateRaw(next);
    return next;
  });
  saveChain = task.catch(() => {});
  return task;
}

/** Oculta el aviso de una versión concreta durante 24 horas. */
export async function snoozeUpdate(version, { now = Date.now() } = {}) {
  const normalized = normalizeVersion(version);
  if (!normalized) return getUpdateState();
  return saveUpdateState({ dismissedVersion: normalized, dismissedAt: now });
}

export async function fetchLatestRelease({ fetchImpl = fetch, timeoutMs = 8000 } = {}) {
  const controller = typeof AbortController === 'function' ? new AbortController() : null;
  let timer = null;
  if (controller) timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchImpl(RELEASE_API_URL, {
      headers: { Accept: 'application/vnd.github+json' },
      cache: 'no-store',
      ...(controller ? { signal: controller.signal } : {}),
    });
    if (!response || !response.ok) {
      const status = Number(response?.status) || 0;
      throw new UpdateError(`GitHub respondió con error ${status || 'desconocido'}.`, 'UPDATE_HTTP', status);
    }
    let payload;
    try {
      payload = await response.json();
    } catch {
      throw new UpdateError('La respuesta de actualización no es válida.', 'UPDATE_DATA');
    }
    return normalizeRelease(payload);
  } catch (error) {
    if (error instanceof UpdateError) throw error;
    if (error?.name === 'AbortError') {
      throw new UpdateError('La consulta de actualización tardó demasiado.', 'UPDATE_TIMEOUT');
    }
    throw new UpdateError('No se pudo consultar la actualización.', 'UPDATE_NETWORK');
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * Decide si hay que mostrar el aviso. Usa una caché de una hora para no
 * consultar GitHub en cada apertura del popup. No lanza errores de red.
 */
export async function checkForUpdate({ currentVersion, fetchImpl = fetch, now = Date.now() } = {}) {
  const current = normalizeVersion(currentVersion) || String(currentVersion ?? '').trim();
  const state = await getUpdateState();
  let release = state.release;
  let checkedAt = state.checkedAt;
  let error = null;

  const age = now - checkedAt;
  const cacheFresh = Boolean(release) && Number.isFinite(age) && age >= 0 && age < UPDATE_CHECK_TTL_MS;

  if (!cacheFresh) {
    try {
      release = await fetchLatestRelease({ fetchImpl, now });
      checkedAt = now;
      const saved = await saveUpdateState({ release, checkedAt });
      // Conserva el «más tarde» si la escritura se hizo en paralelo.
      if (saved.dismissedVersion) {
        state.dismissedVersion = saved.dismissedVersion;
        state.dismissedAt = saved.dismissedAt;
      }
    } catch (caught) {
      error = caught;
      // Si había una release en caché, se usa aunque esté anticuada.
    }
  }

  const available = Boolean(release) && isNewerVersion(release.version, current);
  const snoozed = Boolean(available)
    && state.dismissedVersion === release.version
    && Number.isFinite(now - state.dismissedAt)
    && now - state.dismissedAt >= 0
    && now - state.dismissedAt < UPDATE_SNOOZE_MS;

  return {
    available,
    show: Boolean(available && !snoozed),
    snoozed: Boolean(available && snoozed),
    release: release || null,
    currentVersion: current,
    checkedAt,
    error,
  };
}
