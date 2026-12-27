import { TIMEFRAMES } from './market.js';

const SETTINGS_KEY = 'pulso.settings.v1';
const CACHE_KEY = 'pulso.cache.v1';
const SIGNALS_KEY = 'pulso.signals.v1';
const PROVIDERS = ['auto', 'local', 'gemini', 'groq', 'openrouter'];

export const DEFAULT_SETTINGS = {
  provider: 'auto',
  apiKey: '',
  groqApiKey: '',
  openRouterApiKey: '',
  symbol: 'BTC',
  timeframe: '1h',
};

function chromeStorage() {
  try {
    return typeof chrome !== 'undefined' && chrome.storage?.local ? chrome.storage.local : null;
  } catch {
    return null;
  }
}

async function readRaw(key) {
  const area = chromeStorage();
  if (area) {
    const data = await area.get(key);
    return data?.[key] ?? null;
  }
  try {
    const raw = globalThis.localStorage?.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

async function writeRaw(key, value) {
  const area = chromeStorage();
  if (area) {
    await area.set({ [key]: value });
    return;
  }
  try {
    globalThis.localStorage?.setItem(key, JSON.stringify(value));
  } catch {
    // Sin almacenamiento disponible: la extensión sigue funcionando en memoria.
  }
}

export function sanitizeSettings(input) {
  const merged = { ...DEFAULT_SETTINGS, ...(input && typeof input === 'object' ? input : {}) };
  return {
    provider: PROVIDERS.includes(merged.provider) ? merged.provider : DEFAULT_SETTINGS.provider,
    apiKey: typeof merged.apiKey === 'string' ? merged.apiKey.trim() : '',
    groqApiKey: typeof merged.groqApiKey === 'string' ? merged.groqApiKey.trim() : '',
    openRouterApiKey: typeof merged.openRouterApiKey === 'string' ? merged.openRouterApiKey.trim() : '',
    symbol: typeof merged.symbol === 'string' && merged.symbol.trim()
      ? merged.symbol.trim().slice(0, 20)
      : DEFAULT_SETTINGS.symbol,
    timeframe: TIMEFRAMES.includes(merged.timeframe) ? merged.timeframe : DEFAULT_SETTINGS.timeframe,
  };
}

export async function getSettings() {
  const stored = await readRaw(SETTINGS_KEY);
  return sanitizeSettings(stored);
}

export async function saveSettings(patch) {
  const current = await getSettings();
  const next = sanitizeSettings({ ...current, ...(patch || {}) });
  await writeRaw(SETTINGS_KEY, next);
  return next;
}

export async function readCache() {
  const cached = await readRaw(CACHE_KEY);
  if (!cached || typeof cached !== 'object') return null;
  if (!cached.symbol || !cached.timeframe || !cached.pair || !cached.analysis) return null;
  return cached;
}

export async function writeCache(entry) {
  await writeRaw(CACHE_KEY, entry);
}

export async function clearCache() {
  await writeRaw(CACHE_KEY, null);
}

export async function readSignals() {
  const stored = await readRaw(SIGNALS_KEY);
  return Array.isArray(stored) ? stored : [];
}

export async function writeSignals(records) {
  await writeRaw(SIGNALS_KEY, Array.isArray(records) ? records : []);
}
