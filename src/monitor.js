/**
 * Lógica del seguimiento en vivo de la pantalla: ajustes, motor de visión y
 * decisión de avisos. No toca el DOM ni llama a la IA.
 */

export const MONITOR_KEY = 'pulso.monitor.v1';
export const MONITOR_INTERVALS = [15, 30, 60];
export const DEFAULT_MONITOR_SETTINGS = {
  intervalSec: 30,
  sound: true,
};
export const ALERT_REPEAT_MS = 2 * 60 * 1000;

const CLOUD_KEYS = {
  gemini: 'apiKey',
  groq: 'groqApiKey',
  openrouter: 'openRouterApiKey',
};
const CLOUD_ORDER = ['gemini', 'groq', 'openrouter'];

export function sanitizeMonitorSettings(input) {
  const merged = { ...DEFAULT_MONITOR_SETTINGS, ...(input && typeof input === 'object' ? input : {}) };
  const interval = Number(merged.intervalSec);
  return {
    intervalSec: MONITOR_INTERVALS.includes(interval) ? interval : DEFAULT_MONITOR_SETTINGS.intervalSec,
    sound: merged.sound !== false,
  };
}

async function readMonitorRaw() {
  try {
    if (typeof chrome !== 'undefined' && chrome.storage?.local) {
      const data = await chrome.storage.local.get(MONITOR_KEY);
      return data?.[MONITOR_KEY] ?? null;
    }
    const raw = globalThis.localStorage?.getItem(MONITOR_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

async function writeMonitorRaw(value) {
  try {
    if (typeof chrome !== 'undefined' && chrome.storage?.local) {
      await chrome.storage.local.set({ [MONITOR_KEY]: value });
      return;
    }
    globalThis.localStorage?.setItem(MONITOR_KEY, JSON.stringify(value));
  } catch {
    // Sin almacenamiento: se usan los valores en memoria.
  }
}

export async function getMonitorSettings() {
  return sanitizeMonitorSettings(await readMonitorRaw());
}

let saveChain = Promise.resolve();

export function saveMonitorSettings(patch) {
  // Serializa las lecturas y escrituras para no perder cambios simultáneos.
  const task = saveChain.then(async () => {
    const current = await getMonitorSettings();
    const next = sanitizeMonitorSettings({ ...current, ...(patch || {}) });
    await writeMonitorRaw(next);
    return next;
  });
  saveChain = task.catch(() => {});
  return task;
}

/**
 * Pide el permiso de captura de la pestaña activa. Debe llamarse dentro de un
 * clic del usuario para que el navegador lo acepte. Si no hay API de permisos
 * (por ejemplo, en una prueba), continúa sin pedirlo.
 */
export function requestCapturePermission(chromeApi = (typeof chrome !== 'undefined' ? chrome : null)) {
  if (!chromeApi?.permissions?.request) return Promise.resolve(true);
  return new Promise((resolve) => {
    let settled = false;
    const done = (granted) => {
      if (settled) return;
      settled = true;
      resolve(Boolean(granted));
    };
    try {
      const maybe = chromeApi.permissions.request({ origins: ['<all_urls>'] }, done);
      if (maybe && typeof maybe.then === 'function') maybe.then(done).catch(() => done(false));
    } catch {
      done(false);
    }
  });
}

/**
 * Elige el motor con visión para el seguimiento. Sigue el mismo orden que el
 * resto de la extensión: IA local disponible y, si no, Gemini, Groq, OpenRouter.
 */
export function selectVisionProvider(settings = {}, { localAvailable = false } = {}) {
  const provider = typeof settings.provider === 'string' ? settings.provider : 'auto';

  if (provider === 'local') {
    if (localAvailable) return { kind: 'local' };
    return { error: 'screen-local-unavailable' };
  }

  if (CLOUD_KEYS[provider]) {
    const key = String(settings[CLOUD_KEYS[provider]] || '').trim();
    if (!key) return { error: 'missing-key', kind: provider };
    return { kind: provider, apiKey: key };
  }

  if (localAvailable) return { kind: 'local' };

  for (const kind of CLOUD_ORDER) {
    const key = String(settings[CLOUD_KEYS[kind]] || '').trim();
    if (key) return { kind, apiKey: key };
  }

  return { error: 'no-provider' };
}

/**
 * Clave de aviso para una lectura. Solo COMPRAR y VENDER generan aviso.
 */
export function alertKeyFor(analysis) {
  if (!analysis || !analysis.isChart) return null;
  if (analysis.signal !== 'COMPRAR' && analysis.signal !== 'VENDER') return null;
  const asset = String(analysis.asset || '').trim().toUpperCase().replace(/\s+/g, ' ') || 'PANTALLA';
  return `${asset}|${analysis.signal}`;
}

/**
 * Decide si una lectura nueva debe avisar. Avisa en la primera señal accionable
 * y cuando cambia la señal o el activo. Si la misma señal reaparece tras un
 * ESPERAR, espera dos minutos para evitar avisos repetidos por ruido.
 */
export function evaluateAlert({ previous = null, current = null, lastAlert = null, now = Date.now() } = {}) {
  const key = alertKeyFor(current);
  if (!key) return { shouldAlert: false, key: null };

  const previousKey = alertKeyFor(previous);
  if (previousKey === key) return { shouldAlert: false, key };

  if (lastAlert && lastAlert.key === key && Number.isFinite(lastAlert.at)) {
    const elapsed = now - lastAlert.at;
    if (elapsed >= 0 && elapsed < ALERT_REPEAT_MS) return { shouldAlert: false, key };
  }

  return { shouldAlert: true, key };
}

function formatLevel(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '';
  const digits = Math.abs(value) < 1 ? 8 : Math.max(2, Math.min(6, String(Math.trunc(value)).length <= 4 ? 2 : 4));
  return new Intl.NumberFormat('es-ES', {
    minimumFractionDigits: 2,
    maximumFractionDigits: digits,
  }).format(value);
}

export function buildAlertNotification(analysis) {
  const signal = analysis?.signal === 'COMPRAR' ? 'COMPRAR' : 'VENDER';
  const rawAsset = String(analysis?.asset || '').trim();
  const asset = rawAsset || 'Pantalla actual';
  const rawConfidence = Number(analysis?.confidence);
  const confidence = Number.isFinite(rawConfidence) ? Math.round(rawConfidence) : null;
  const lines = [`${asset}${confidence !== null ? ` · confianza ${confidence} %` : ''}`];

  const plan = analysis?.plan;
  if (plan
    && [plan.entry, plan.target, plan.stopLoss].every((value) => typeof value === 'number' && Number.isFinite(value) && value > 0)) {
    lines.push(`Entrada ${formatLevel(plan.entry)} · Objetivo ${formatLevel(plan.target)} · Stop ${formatLevel(plan.stopLoss)}`);
  }
  lines.push('Señal detectada en la pantalla. No es asesoría financiera.');

  return {
    title: `Pulso AI · ${signal}`,
    message: lines.join('\n'),
  };
}
