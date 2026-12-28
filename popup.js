import { getSettings, saveSettings, readCache, writeCache, readSignals } from './src/storage.js';
import {
  TIME_LABELS,
  normalizeSymbol,
  isYahooSymbol,
  detectQuote,
  pairParts,
  fetchMarketData,
  fetchHigherTimeframeContext,
  buildMarketSnapshot,
  technicalVoteForMarket,
  priceDecimals,
  MarketError,
} from './src/market.js';
import { summarizeIndicators } from './src/indicators.js';
import {
  getLocalAIStatus,
  prepareLocalAI,
  analyzeWithLocal,
  analyzeWithGemini,
  analyzeWithGroq,
  analyzeWithOpenRouter,
  analyzeScreenWithLocal,
  analyzeScreenWithGemini,
  analyzeScreenWithGroq,
  analyzeScreenWithOpenRouter,
  testGeminiConnection,
  testGroqConnection,
  testOpenRouterConnection,
  AIError,
} from './src/ai.js';
import { captureVisibleTab, optimizeScreenshot, ScreenError } from './src/screen.js';
import {
  BACKTEST_RULE_TEXT,
  runBacktest,
  registerSignal,
  resolvePendingSignals,
  summarizeSignalLog,
} from './src/accuracy.js';
import { checkForUpdate, snoozeUpdate } from './src/update.js';

const CACHE_TTL_MS = 120000;
const RING_CIRCUMFERENCE = 2 * Math.PI * 24;
const isExtensionContext = typeof chrome !== 'undefined' && Boolean(chrome.runtime && chrome.runtime.id);

const $ = (id) => document.getElementById(id);

const els = {
  app: $('app'),
  enginePill: $('engine-pill'),
  engineDot: $('engine-dot'),
  engineLabel: $('engine-label'),
  openSettingsBtn: $('open-settings'),
  openAccuracyBtn: $('open-accuracy'),
  viewMain: $('view-main'),
  viewSettings: $('view-settings'),
  viewAccuracy: $('view-accuracy'),
  analyzeForm: $('analyze-form'),
  assetInput: $('asset-input'),
  quoteSuffix: $('quote-suffix'),
  chips: [...document.querySelectorAll('.chip')],
  segBtns: [...document.querySelectorAll('.seg-btn')],
  analyzeBtn: $('analyze-btn'),
  analyzeBtnLabel: $('analyze-btn-label'),
  analyzeSpinner: $('analyze-spinner'),
  analyzeIcon: $('analyze-icon'),
  screenBtn: $('screen-btn'),
  screenBtnLabel: $('screen-btn-label'),
  screenSpinner: $('screen-spinner'),
  screenIcon: $('screen-icon'),
  liveBtn: $('live-btn'),
  onboarding: $('onboarding'),
  loading: $('loading'),
  loadingTitle: $('loading-title'),
  loadingStage: $('loading-stage'),
  loadingProgress: $('loading-progress'),
  loadingProgressBar: $('loading-progress-bar'),
  errorBox: $('error-box'),
  errorTitle: $('error-title'),
  errorMessage: $('error-message'),
  errorRetry: $('error-retry'),
  errorSettings: $('error-settings'),
  result: $('result'),
  marketCard: $('market-card'),
  screenCard: $('screen-card'),
  resScreenImg: $('res-screen-img'),
  resScreenAsset: $('res-screen-asset'),
  resScreenTf: $('res-screen-tf'),
  resScreenPrice: $('res-screen-price'),
  resScreenDesc: $('res-screen-desc'),
  resScreenNote: $('res-screen-note'),
  resScreenAction: $('res-screen-action'),
  resScreenActionQuestion: $('res-screen-action-question'),
  resScreenActionText: $('res-screen-action-text'),
  resScreenActionBtn: $('res-screen-action-btn'),
  resScreenActionNote: $('res-screen-action-note'),
  resPair: $('res-pair'),
  resSource: $('res-source'),
  resTimeframe: $('res-timeframe'),
  resPrice: $('res-price'),
  resQuote: $('res-quote'),
  resChange: $('res-change'),
  resSparkline: $('res-sparkline'),
  resCandleInfo: $('res-candle-info'),
  resDataTime: $('res-data-time'),
  signalCard: $('signal-card'),
  planCard: $('plan-card'),
  resSignalIcon: $('res-signal-icon'),
  resSignal: $('res-signal'),
  resSignalSub: $('res-signal-sub'),
  confidenceRingWrap: $('confidence-ring-wrap'),
  resConfidenceRing: $('res-confidence-ring'),
  resConfidence: $('res-confidence'),
  resSummary: $('res-summary'),
  resProvider: $('res-provider'),
  resHorizon: $('res-horizon'),
  resRr: $('res-rr'),
  planGrid: $('plan-grid'),
  planEmpty: $('plan-empty'),
  planNote: $('plan-note'),
  resEntry: $('res-entry'),
  resTarget: $('res-target'),
  resStop: $('res-stop'),
  resEntryDist: $('res-entry-dist'),
  resTargetDist: $('res-target-dist'),
  resStopDist: $('res-stop-dist'),
  reasonsCard: $('reasons-card'),
  resReasons: $('res-reasons'),
  risksCard: $('risks-card'),
  resRisks: $('res-risks'),
  techCard: $('tech-card'),
  resTech: $('res-tech'),
  resTechNote: $('res-tech-note'),
  resCacheNote: $('res-cache-note'),
  closeSettings: $('close-settings'),
  providerInputs: [...document.querySelectorAll('input[name="provider"]')],
  localDot: $('local-dot'),
  localStatusText: $('local-status-text'),
  localProgress: $('local-progress'),
  localProgressBar: $('local-progress-bar'),
  prepareLocal: $('prepare-local'),
  localNote: $('local-note'),
  geminiDot: $('gemini-dot'),
  geminiKey: $('gemini-key'),
  toggleKey: $('toggle-key'),
  saveGemini: $('save-gemini'),
  geminiStatus: $('gemini-status'),
  groqDot: $('groq-dot'),
  groqKey: $('groq-key'),
  toggleGroqKey: $('toggle-groq-key'),
  saveGroq: $('save-groq'),
  groqStatus: $('groq-status'),
  openrouterDot: $('openrouter-dot'),
  openrouterKey: $('openrouter-key'),
  toggleOpenrouterKey: $('toggle-openrouter-key'),
  saveOpenrouter: $('save-openrouter'),
  openrouterStatus: $('openrouter-status'),
  closeAccuracy: $('close-accuracy'),
  backtestCard: $('backtest-card'),
  backtestContext: $('backtest-context'),
  backtestRate: $('backtest-rate'),
  backtestSummary: $('backtest-summary'),
  backtestSplit: $('backtest-split'),
  backtestBuy: $('backtest-buy'),
  backtestSell: $('backtest-sell'),
  backtestHold: $('backtest-hold'),
  backtestBuyDetail: $('backtest-buy-detail'),
  backtestSellDetail: $('backtest-sell-detail'),
  backtestNote: $('backtest-note'),
  backtestRun: $('backtest-run'),
  backtestMeta: $('backtest-meta'),
  signalsBadge: $('signals-badge'),
  signalsRate: $('signals-rate'),
  signalsSummary: $('signals-summary'),
  signalsWins: $('signals-wins'),
  signalsLosses: $('signals-losses'),
  signalsPending: $('signals-pending'),
  signalsList: $('signals-list'),
  engineStats: $('engine-stats'),
  updateOverlay: $('update-overlay'),
  updateVersion: $('update-version'),
  updateCurrent: $('update-current'),
  updateNow: $('update-now'),
  updateLater: $('update-later'),
  updateRelease: $('update-release'),
};

const state = {
  settings: { provider: 'auto', apiKey: '', groqApiKey: '', openRouterApiKey: '', symbol: 'BTC', timeframe: '1h' },
  timeframe: '1h',
  localStatus: 'unavailable',
  busy: false,
  preparingLocal: false,
  localProgress: null,
  localError: '',
  testingProvider: null,
  view: 'main',
  panel: 'none',
  lastResult: null,
  lastAction: 'market',
  busyMode: 'market',
  backtestBusy: false,
  signalsSnapshot: [],
  settingsDirty: false,
  windowId: null,
  updateInfo: null,
  preview: !isExtensionContext,
};

const ICONS = {
  sparkles: '<path d="M12 3.5 13.9 9l5.6 2-5.6 2-1.9 5.5L10.1 13 4.5 11l5.6-2L12 3.5Z"/><path d="M19 3v3M17.5 4.5h3"/>',
  chip: '<rect x="6" y="6" width="12" height="12" rx="2.5"/><path d="M9 2.5v3M15 2.5v3M9 18.5v3M15 18.5v3M2.5 9h3M2.5 15h3M18.5 9h3M18.5 15h3"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="m11 12 8-8M15 8l3 3M18 5l2 2"/>',
  arrowUp: '<path d="M12 19V5M6 11l6-6 6 6"/>',
  arrowDown: '<path d="M12 5v14M6 13l6 6 6-6"/>',
  minus: '<path d="M5 12h14"/>',
  check: '<path d="m5 12 4.5 4.5L19 7"/>',
};

const SIGNAL_META = {
  COMPRAR: { label: 'COMPRAR', sub: 'Sesgo alcista', cls: 'is-buy', icon: 'arrowUp' },
  VENDER: { label: 'VENDER', sub: 'Sesgo bajista', cls: 'is-sell', icon: 'arrowDown' },
  ESPERAR: { label: 'ESPERAR', sub: 'Sin señal clara', cls: 'is-hold', icon: 'minus' },
};

const GEMINI_KEYS_URL = 'https://aistudio.google.com/app/apikey';
const GROQ_KEYS_URL = 'https://console.groq.com/keys';
const OPENROUTER_KEYS_URL = 'https://openrouter.ai/settings/keys';
const CLOUD_KINDS = ['gemini', 'groq', 'openrouter'];
const CLOUD_PROVIDERS = {
  gemini: { name: 'Google Gemini', shortName: 'Gemini', field: 'apiKey', keyLabel: 'clave de Gemini' },
  groq: { name: 'Groq', shortName: 'Groq', field: 'groqApiKey', keyLabel: 'clave de Groq' },
  openrouter: { name: 'OpenRouter', shortName: 'OpenRouter', field: 'openRouterApiKey', keyLabel: 'clave de OpenRouter' },
};
const PROVIDER_NAMES = { gemini: 'Google Gemini', groq: 'Groq', openrouter: 'OpenRouter' };
const ALL_PROVIDERS = ['auto', 'local', 'gemini', 'groq', 'openrouter'];

function providerLabel(kind) {
  if (kind === 'local') return 'IA local';
  return PROVIDER_NAMES[kind] || 'IA';
}

function cloudKey(kind) {
  const info = CLOUD_PROVIDERS[kind];
  return info ? String(state.settings[info.field] || '') : '';
}

function cloudConfigured() {
  for (const kind of CLOUD_KINDS) {
    if (cloudKey(kind)) return { kind, label: CLOUD_PROVIDERS[kind].shortName };
  }
  return null;
}

function providerUi(kind) {
  if (kind === 'gemini') {
    return { input: els.geminiKey, toggle: els.toggleKey, save: els.saveGemini, status: els.geminiStatus, dot: els.geminiDot };
  }
  if (kind === 'groq') {
    return { input: els.groqKey, toggle: els.toggleGroqKey, save: els.saveGroq, status: els.groqStatus, dot: els.groqDot };
  }
  return {
    input: els.openrouterKey,
    toggle: els.toggleOpenrouterKey,
    save: els.saveOpenrouter,
    status: els.openrouterStatus,
    dot: els.openrouterDot,
  };
}

function icon(name, size = 18, strokeWidth = 2) {
  const span = document.createElement('span');
  span.setAttribute('aria-hidden', 'true');
  span.style.display = 'inline-grid';
  span.style.placeItems = 'center';
  span.innerHTML = `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round">${ICONS[name] || ''}</svg>`;
  return span;
}

function createEl(tag, className = '', text = null) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== null) node.textContent = text;
  return node;
}

function yieldToPaint() {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

/* ------------------------------------------------------------------ */
/* Formato                                                             */
/* ------------------------------------------------------------------ */

function formatPriceLocal(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—';
  const maxDigits = Math.max(2, priceDecimals(value));
  return new Intl.NumberFormat('es-ES', {
    minimumFractionDigits: 2,
    maximumFractionDigits: maxDigits,
  }).format(value);
}

function formatPercent(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—';
  const body = new Intl.NumberFormat('es-ES', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Math.abs(value));
  const sign = value < 0 ? '−' : '+';
  return `${sign}${body} %`;
}

function formatIndicator(value, digits = 1) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—';
  const abs = Math.abs(value);
  if (abs >= 1000) return new Intl.NumberFormat('es-ES', { maximumFractionDigits: 0 }).format(value);
  if (abs > 0 && abs < 0.01) return new Intl.NumberFormat('es-ES', { maximumSignificantDigits: 2 }).format(value);
  return new Intl.NumberFormat('es-ES', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);
}

function formatRatio(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—';
  return new Intl.NumberFormat('es-ES', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 2,
  }).format(value);
}

function formatDate(timestamp) {
  if (!Number.isFinite(timestamp)) return '—';
  try {
    return new Intl.DateTimeFormat('es-ES', {
      day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit',
    }).format(new Date(timestamp));
  } catch {
    return '—';
  }
}

function relativeAge(timestamp) {
  const minutes = Math.max(0, Math.round((Date.now() - Number(timestamp || 0)) / 60000));
  if (minutes < 1) return 'hace unos segundos';
  if (minutes === 1) return 'hace 1 min';
  return `hace ${minutes} min`;
}

function providerDisplay(provider, vision = false) {
  if (!provider) return vision ? 'IA · visión' : 'IA';
  const base = provider.kind === 'local'
    ? 'IA local · Gemini Nano'
    : `${PROVIDER_NAMES[provider.kind] || 'IA'} · ${provider.model || 'modelo automático'}`;
  return vision ? `${base} · visión` : base;
}

/* ------------------------------------------------------------------ */
/* Formulario y estado                                                 */
/* ------------------------------------------------------------------ */

function updateQuoteSuffix() {
  const raw = els.assetInput.value.trim();
  if (!raw) {
    els.quoteSuffix.hidden = true;
    return;
  }
  let symbol;
  try {
    symbol = normalizeSymbol(raw);
  } catch {
    els.quoteSuffix.hidden = true;
    return;
  }
  if (isYahooSymbol(symbol)) {
    els.quoteSuffix.textContent = pairParts(symbol).quote;
    els.quoteSuffix.hidden = false;
    return;
  }
  els.quoteSuffix.textContent = 'USDT';
  const compact = raw.toUpperCase().replace(/[\s/_-]+/g, '');
  els.quoteSuffix.hidden = Boolean(detectQuote(compact));
}

function updateChipActive() {
  let normalized = null;
  try {
    normalized = normalizeSymbol(els.assetInput.value);
  } catch {
    normalized = null;
  }
  els.chips.forEach((chip) => {
    let active = false;
    if (normalized) {
      try {
        active = normalizeSymbol(chip.dataset.asset) === normalized;
      } catch {
        active = false;
      }
    }
    chip.classList.toggle('is-active', active);
    chip.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
}

function syncTimeframeButtons() {
  els.segBtns.forEach((button) => {
    const active = button.dataset.tf === state.timeframe;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
}

function applySettingsToForm() {
  state.timeframe = state.settings.timeframe;
  els.assetInput.value = state.settings.symbol || 'BTC';
  els.providerInputs.forEach((input) => { input.checked = input.value === state.settings.provider; });
  els.geminiKey.value = state.settings.apiKey || '';
  els.groqKey.value = state.settings.groqApiKey || '';
  els.openrouterKey.value = state.settings.openRouterApiKey || '';
  syncTimeframeButtons();
  updateQuoteSuffix();
  updateChipActive();
}

function updateHeaderEngine() {
  const { provider } = state.settings;
  const local = state.localStatus;
  let label = 'Configurar IA';
  let tone = 'is-off';

  if (provider === 'local') {
    if (local === 'available') { label = 'IA local'; tone = 'is-local'; }
    else if (local === 'downloadable' || local === 'downloading') { label = 'IA local'; tone = 'is-off'; }
    else { label = 'Sin motor'; tone = 'is-off'; }
  } else if (CLOUD_PROVIDERS[provider]) {
    if (cloudKey(provider)) { label = CLOUD_PROVIDERS[provider].shortName; tone = 'is-cloud'; }
  } else if (local === 'available') {
    label = 'IA local'; tone = 'is-local';
  } else {
    const cloud = cloudConfigured();
    if (cloud) { label = cloud.label; tone = 'is-cloud'; }
  }

  els.engineLabel.textContent = label;
  els.engineDot.className = `engine-dot ${tone}`;
  els.enginePill.title = 'Cambiar motor de IA';
}

function setBusy(busy, mode = null) {
  state.busy = busy;
  if (mode) state.busyMode = mode;
  const busyMarket = busy && state.busyMode === 'market';
  const busyScreen = busy && state.busyMode === 'screen';
  els.analyzeBtn.disabled = busy;
  els.screenBtn.disabled = busy;
  els.liveBtn.disabled = busy;
  els.openSettingsBtn.disabled = busy;
  els.openAccuracyBtn.disabled = busy;
  els.enginePill.disabled = busy;
  els.assetInput.disabled = busy;
  els.chips.forEach((chip) => { chip.disabled = busy; });
  els.segBtns.forEach((button) => { button.disabled = busy; });
  els.analyzeBtnLabel.textContent = busyMarket ? 'Analizando…' : 'Analizar con IA';
  els.analyzeSpinner.hidden = !busyMarket;
  els.analyzeIcon.hidden = busyMarket;
  els.screenBtnLabel.textContent = busyScreen ? 'Leyendo…' : 'Leer pantalla';
  els.screenSpinner.hidden = !busyScreen;
  els.screenIcon.hidden = busyScreen;
}

function setMainPanel(panel) {
  state.panel = panel;
  const panels = {
    onboarding: els.onboarding,
    loading: els.loading,
    error: els.errorBox,
    result: els.result,
  };
  Object.entries(panels).forEach(([name, node]) => {
    node.hidden = name !== panel;
  });
}

function setStage(text, progress = null) {
  els.loadingStage.textContent = text;
  if (typeof progress === 'number' && Number.isFinite(progress)) {
    const pct = Math.round(Math.min(1, Math.max(0, progress)) * 100);
    els.loadingProgress.hidden = false;
    els.loadingProgressBar.style.width = `${pct}%`;
  } else {
    els.loadingProgress.hidden = true;
    els.loadingProgressBar.style.width = '0%';
  }
}

function normalizeError(error) {
  if (error instanceof AIError) {
    const titles = {
      NO_KEY: 'Falta la clave de API',
      NO_MODEL: 'Sin modelos disponibles',
      CLOUD_AUTH: 'Clave API no válida',
      CLOUD_POLICY: 'Privacidad de OpenRouter',
      CLOUD_BILLING: 'Sin saldo en el proveedor',
      CLOUD_RATE_LIMIT: 'Límite de uso alcanzado',
      CLOUD_MODEL: 'Modelo no disponible',
      CLOUD_BAD_REQUEST: 'Solicitud rechazada por el proveedor',
      CLOUD_BLOCKED: 'Respuesta bloqueada',
      CLOUD_TRUNCATED: 'Respuesta incompleta',
      CLOUD_EMPTY: 'Respuesta vacía',
      CLOUD_HTTP: 'Error del proveedor de IA',
      LOCAL_UNAVAILABLE: 'IA local no disponible',
      LOCAL_ACTIVATION: 'Pulsa el botón para continuar',
      LOCAL_CONTEXT: 'Contexto insuficiente',
      GEMINI_KEY_INVALID: 'Clave de Gemini no válida',
      GEMINI_BAD_REQUEST: 'Solicitud rechazada por Gemini',
      GEMINI_HTTP_401: 'Clave de Gemini rechazada',
      GEMINI_HTTP_403: 'Clave de Gemini rechazada',
      GEMINI_HTTP_429: 'Límite de Gemini alcanzado',
      GEMINI_BLOCKED: 'Respuesta bloqueada',
      GEMINI_TRUNCATED: 'Respuesta incompleta',
      GEMINI_EMPTY: 'Respuesta vacía',
      SCREEN_NO_PROVIDER: 'Configura la IA para leer la pantalla',
      SCREEN_IMAGE: 'Captura no válida',
      PARSE_ERROR: 'Respuesta de IA no válida',
      TIMEOUT: 'Tiempo de espera agotado',
      NETWORK: 'Sin conexión',
      ABORTED: 'Análisis cancelado',
    };
    return { title: titles[error.code] || 'La IA no pudo completar el análisis', message: error.message };
  }
  if (error instanceof ScreenError) {
    const titles = {
      SCREEN_PERMISSION: 'Permiso de captura requerido',
      SCREEN_RESTRICTED: 'Página no disponible',
      SCREEN_UNAVAILABLE: 'Solo disponible en la extensión',
      SCREEN_CAPTURE: 'No se pudo leer la pantalla',
    };
    return { title: titles[error.code] || 'No se pudo leer la pantalla', message: error.message };
  }
  if (error instanceof MarketError) {
    return { title: 'No se pudieron obtener los datos', message: error.message };
  }
  return {
    title: 'Algo salió mal',
    message: error?.message ? String(error.message) : 'Ocurrió un error inesperado. Intenta de nuevo.',
  };
}

function showError(error) {
  const info = normalizeError(error);
  els.errorTitle.textContent = info.title;
  els.errorMessage.textContent = info.message;
  els.errorSettings.hidden = !(error instanceof AIError);
  setMainPanel('error');
}

/* ------------------------------------------------------------------ */
/* Selección del motor de IA                                           */
/* ------------------------------------------------------------------ */

async function refreshLocalStatus() {
  state.localStatus = await getLocalAIStatus();
  return state.localStatus;
}

/**
 * Devuelve {kind:'local'} | {kind:'gemini'|'groq'|'openrouter', apiKey} | null.
 * En modo manual puede iniciar la descarga del modelo local.
 */
async function resolveProvider({ manual, mode = 'market' } = {}) {
  const provider = state.settings.provider;
  const screen = mode === 'screen';
  let local = state.localStatus;

  if (screen) {
    // La visión local puede no estar disponible aunque el texto sí lo esté.
    local = await getLocalAIStatus({ multimodal: true });
  } else if (manual) {
    local = await getLocalAIStatus();
    state.localStatus = local;
    updateHeaderEngine();
  }

  const canPrepare = local === 'downloadable' || local === 'downloading';
  let kind = null;

  if (provider === 'local') {
    if (local === 'unavailable') {
      if (!manual) return null;
      throw new AIError(
        screen
          ? 'La IA local no puede leer imágenes en este navegador. Cambia a Google Gemini, Groq u OpenRouter en Ajustes.'
          : 'La IA local no está disponible en este navegador. Cambia a Google Gemini, Groq u OpenRouter en Ajustes.',
        'LOCAL_UNAVAILABLE',
      );
    }
    if (!manual && local !== 'available') return null;
    kind = 'local';
  } else if (CLOUD_PROVIDERS[provider]) {
    if (!cloudKey(provider)) {
      if (!manual) return null;
      const name = CLOUD_PROVIDERS[provider].name;
      throw new AIError(
        screen
          ? `Añade tu clave de ${name} en Ajustes para leer la pantalla.`
          : `Añade tu clave de ${name} en Ajustes para usar este motor.`,
        'NO_KEY',
      );
    }
    kind = provider;
  } else {
    if (local === 'available') kind = 'local';
    else {
      const cloud = cloudConfigured();
      if (cloud) kind = cloud.kind;
      else if (manual && canPrepare) kind = 'local';
      else if (screen && manual) {
        throw new AIError(
          'Para leer la pantalla necesitas la IA local con visión o una clave de Google Gemini, Groq u OpenRouter. Añádela en Ajustes.',
          'SCREEN_NO_PROVIDER',
        );
      } else return null;
    }
  }

  if (kind === 'local' && local !== 'available' && manual) {
    setStage('Preparando la IA local…', 0);
    await yieldToPaint();
    await prepareLocalAI({
      multimodal: screen,
      onProgress: (progress) => {
        if (progress >= 0.999) setStage(screen ? 'Preparando la lectura…' : 'Preparando el análisis…', null);
        else setStage(`Descargando el modelo local… ${Math.round(progress * 100)} %`, progress);
      },
    });
    state.localStatus = await getLocalAIStatus();
    if (state.localStatus !== 'available') state.localStatus = 'available';
    updateHeaderEngine();
    await yieldToPaint();
  }

  if (kind === 'local') return { kind: 'local' };
  return { kind, apiKey: cloudKey(kind) };
}

/* ------------------------------------------------------------------ */
/* Onboarding                                                          */
/* ------------------------------------------------------------------ */

function actionButton(label, iconName, onClick, variant = 'primary') {
  const button = createEl('button', variant === 'primary' ? 'primary-btn' : 'ghost-btn', label);
  button.type = 'button';
  if (iconName) button.prepend(icon(iconName, 16, 2));
  button.addEventListener('click', onClick);
  return button;
}

function actionLink(label, href = GEMINI_KEYS_URL) {
  const link = createEl('a', 'link-btn', label);
  link.href = href;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  return link;
}

function makeOnboarding({ tone = '', iconName = 'sparkles', title, text, features = [], actions = [], note = '' }) {
  els.onboarding.replaceChildren();
  const iconBox = createEl('div', `onb-icon ${tone}`.trim());
  iconBox.append(icon(iconName, 21, 2));
  els.onboarding.append(iconBox);
  els.onboarding.append(createEl('h2', '', title));
  els.onboarding.append(createEl('p', '', text));

  if (features.length) {
    const row = createEl('div', 'onb-features');
    features.forEach((feature) => {
      const chip = createEl('span', 'onb-feature');
      chip.append(icon('check', 10, 2.6), document.createTextNode(feature));
      row.append(chip);
    });
    els.onboarding.append(row);
  }

  if (actions.length) {
    const row = createEl('div', 'onb-actions');
    actions.forEach((action) => row.append(action));
    els.onboarding.append(row);
  }

  if (note) els.onboarding.append(createEl('p', 'onb-note', note));
}

function renderOnboarding() {
  const { provider } = state.settings;
  const local = state.localStatus;
  const cloud = cloudConfigured();

  if (provider === 'local' && local === 'unavailable') {
    makeOnboarding({
      tone: 'warn',
      iconName: 'chip',
      title: 'La IA local no está disponible',
      text: 'Este navegador no puede ejecutar Gemini Nano. Puedes usar Google Gemini, Groq u OpenRouter con una clave gratuita y seguir analizando el mercado.',
      actions: [
        actionButton('Usar Google Gemini', 'sparkles', () => openSettings({ focusProvider: 'gemini', selectProvider: 'gemini' })),
        actionLink('Groq ↗', GROQ_KEYS_URL),
        actionLink('OpenRouter ↗', OPENROUTER_KEYS_URL),
      ],
      note: 'La IA local requiere Chrome de escritorio reciente con hardware compatible.',
    });
    return;
  }

  if (provider === 'gemini' && !cloudKey('gemini')) {
    makeOnboarding({
      tone: 'cloud',
      iconName: 'key',
      title: 'Conecta Google Gemini',
      text: 'Añade tu clave gratuita de Google AI Studio. Pulso AI envía solo el resumen numérico del mercado o la captura que decidas analizar; no guarda tus capturas.',
      actions: [
        actionButton('Abrir ajustes', 'key', () => openSettings({ focusProvider: 'gemini' })),
        actionLink('Conseguir clave gratis ↗', GEMINI_KEYS_URL),
      ],
      note: 'La clave se guarda solo en este navegador.',
    });
    return;
  }

  if (provider === 'groq' && !cloudKey('groq')) {
    makeOnboarding({
      tone: 'cloud',
      iconName: 'key',
      title: 'Conecta Groq',
      text: 'Añade tu clave gratuita de Groq. Usa GPT-OSS 120B para texto y Qwen 3.8 con visión para analizar el mercado y leer la pantalla. Pulso AI solo envía los datos del análisis a Groq.',
      actions: [
        actionButton('Abrir ajustes', 'key', () => openSettings({ focusProvider: 'groq' })),
        actionLink('Conseguir clave gratis ↗', GROQ_KEYS_URL),
      ],
      note: 'La clave se guarda solo en este navegador. El plan gratuito tiene límites diarios.',
    });
    return;
  }

  if (provider === 'openrouter' && !cloudKey('openrouter')) {
    makeOnboarding({
      tone: 'cloud',
      iconName: 'key',
      title: 'Conecta OpenRouter',
      text: 'Añade tu clave gratuita de OpenRouter. Elige automáticamente un modelo gratuito con visión para analizar el mercado y leer la pantalla.',
      actions: [
        actionButton('Abrir ajustes', 'key', () => openSettings({ focusProvider: 'openrouter' })),
        actionLink('Conseguir clave gratis ↗', OPENROUTER_KEYS_URL),
      ],
      note: 'La clave se guarda solo en este navegador. Los modelos gratis tienen límite diario y pueden cambiar.',
    });
    return;
  }

  if ((provider === 'auto' || provider === 'local')
    && (local === 'downloadable' || local === 'downloading')
    && !(provider === 'auto' && cloud)) {
    const downloading = local === 'downloading';
    makeOnboarding({
      iconName: 'chip',
      title: downloading ? 'El modelo local se está descargando' : 'Activa tu analista con IA, sin claves',
      text: downloading
        ? 'La IA local de Chrome se está preparando. Pulsa el botón para continuar cuando termine la descarga.'
        : 'Usa Gemini Nano, la IA local de Chrome. Analiza el mercado en tu equipo, sin cuentas ni claves de API. La primera vez se descarga el modelo.',
      features: ['Gratis', 'Privado', 'En tu equipo'],
      actions: [
        actionButton(downloading ? 'Continuar preparación' : 'Preparar IA local', 'sparkles', () => runAnalysis({ manual: true })),
        actionButton('Usar Google Gemini', null, () => openSettings({ focusProvider: 'gemini', selectProvider: 'gemini' }), 'ghost'),
      ],
      note: 'La descarga se hace una sola vez. Requiere Chrome de escritorio reciente con hardware compatible.',
    });
    return;
  }

  if (provider === 'auto' && cloud) {
    makeOnboarding({
      tone: 'cloud',
      iconName: 'sparkles',
      title: 'Todo listo para analizar',
      text: `Pulsa «Analizar con IA» para obtener una señal con ${cloud.kind === 'gemini' ? 'Google Gemini' : cloud.label}.`,
      actions: [actionButton('Analizar ahora', 'sparkles', () => runAnalysis({ manual: true }))],
    });
    return;
  }

  makeOnboarding({
    tone: 'cloud',
    iconName: 'sparkles',
    title: 'Activa tu analista de IA',
    text: 'La IA local no está disponible en este navegador. Conecta una clave gratuita de Google Gemini, Groq u OpenRouter y empieza en menos de un minuto.',
    actions: [
      actionButton('Conectar Gemini', 'key', () => openSettings({ focusProvider: 'gemini', selectProvider: 'gemini' })),
      actionLink('Groq ↗', GROQ_KEYS_URL),
      actionLink('OpenRouter ↗', OPENROUTER_KEYS_URL),
    ],
    note: 'Solo necesitas una clave gratuita; se guarda en este navegador.',
  });
}

/* ------------------------------------------------------------------ */
/* Análisis                                                            */
/* ------------------------------------------------------------------ */

function buildDisplayResult(market, aiResult, { higherContext = null } = {}) {
  const indicators = market.indicators;
  return {
    version: 1,
    symbol: market.symbol,
    pair: market.pair,
    source: market.source || 'Binance spot',
    baseAsset: market.baseAsset,
    quoteAsset: market.quoteAsset,
    timeframe: market.timeframe,
    price: market.price,
    change24hPct: market.change24hPct,
    high24h: market.high24h,
    low24h: market.low24h,
    sparkline: market.sparkline,
    indicators,
    closedCandles: market.closedCount,
    technicalVote: technicalVoteForMarket(market, higherContext),
    higherContext: higherContext
      ? { timeframe: higherContext.intervalo, trend: higherContext.tendencia_ema }
      : null,
    analysis: aiResult.analysis,
    provider: {
      kind: aiResult.provider.kind,
      model: aiResult.provider.model || aiResult.modelName || '',
    },
    analyzedAt: Date.now(),
    fetchedAt: market.fetchedAt,
  };
}

function isCacheFresh(cache, providerKind, symbol, timeframe) {
  const yahooFallback = symbol.endsWith('USDT') ? `Y:${symbol.slice(0, -4)}` : null;
  const sameSymbol = Boolean(cache)
    && (cache.symbol === symbol || (yahooFallback !== null && cache.symbol === yahooFallback));
  return sameSymbol
    && cache.timeframe === timeframe
    && cache.provider?.kind === providerKind
    && Date.now() - Number(cache.analyzedAt || 0) < CACHE_TTL_MS;
}

async function runAnalysis({ manual = true } = {}) {
  if (state.busy) return;
  state.lastAction = 'market';
  const rawInput = els.assetInput.value.trim() || state.settings.symbol || 'BTC';
  let symbol;
  try {
    symbol = normalizeSymbol(rawInput);
  } catch (error) {
    showError(error);
    return;
  }

  setBusy(true, 'market');
  setMainPanel('loading');
  els.loadingTitle.textContent = 'Analizando el mercado…';
  setStage('Preparando el análisis…', null);

  try {
    const provider = await resolveProvider({ manual });
    if (!provider) {
      state.lastResult = null;
      renderOnboarding();
      setMainPanel('onboarding');
      return;
    }

    if (manual) {
      state.settings.symbol = rawInput;
      try {
        await saveSettings({ symbol: rawInput, timeframe: state.timeframe });
      } catch (error) {
        console.warn('[Pulso AI] no se pudo guardar el activo', error);
      }
    } else {
      const cache = await readCache();
      if (isCacheFresh(cache, provider.kind, symbol, state.timeframe)) {
        state.lastResult = cache;
        showResult(cache, { fromCache: true });
        return;
      }
    }

    setStage(isYahooSymbol(symbol) ? 'Obteniendo datos de Yahoo Finance…' : 'Obteniendo datos del mercado…', null);
    await yieldToPaint();
    const [market, higherContext] = await Promise.all([
      fetchMarketData(symbol, state.timeframe),
      fetchHigherTimeframeContext(symbol, state.timeframe).catch((error) => {
        console.warn('[Pulso AI] no se pudo obtener la tendencia mayor', error);
        return null;
      }),
    ]);

    setStage('Calculando indicadores técnicos…', null);
    await yieldToPaint();
    const snapshot = buildMarketSnapshot(market, { higherContext });

    let aiResult;
    if (provider.kind === 'local') {
      setStage('Consultando la IA local…', null);
      await yieldToPaint();
      aiResult = await analyzeWithLocal(snapshot, {
        timeframe: state.timeframe,
        onProgress: (progress) => {
          if (progress >= 0.999) setStage('Analizando con la IA local…', null);
          else setStage(`Descargando el modelo local… ${Math.round(progress * 100)} %`, progress);
        },
      });
    } else if (provider.kind === 'gemini') {
      setStage('Consultando a Google Gemini…', null);
      await yieldToPaint();
      aiResult = await analyzeWithGemini(snapshot, provider.apiKey, { timeframe: state.timeframe });
    } else if (provider.kind === 'groq') {
      setStage('Consultando a Groq…', null);
      await yieldToPaint();
      aiResult = await analyzeWithGroq(snapshot, provider.apiKey, { timeframe: state.timeframe });
    } else {
      setStage('Consultando a OpenRouter…', null);
      await yieldToPaint();
      aiResult = await analyzeWithOpenRouter(snapshot, provider.apiKey, { timeframe: state.timeframe });
    }

    const result = buildDisplayResult(market, aiResult, { higherContext });
    state.lastResult = result;
    updateHeaderEngine();
    try {
      await registerSignal(result);
    } catch (error) {
      console.warn('[Pulso AI] no se pudo registrar la señal', error);
    }
    showResult(result, { fromCache: false });
    try {
      await writeCache(result);
    } catch (error) {
      console.warn('[Pulso AI] no se pudo guardar la caché', error);
    }
  } catch (error) {
    console.error('[Pulso AI]', error);
    showError(error);
  } finally {
    setBusy(false);
  }
}

async function runScreenAnalysis() {
  if (state.busy) return;
  state.lastAction = 'screen';
  setBusy(true, 'screen');
  setMainPanel('loading');
  els.loadingTitle.textContent = 'Leyendo la pantalla…';
  setStage('Capturando la pestaña visible…', null);
  await yieldToPaint();

  try {
    const capture = await captureVisibleTab();

    setStage('Preparando la imagen…', null);
    await yieldToPaint();
    const image = await optimizeScreenshot(capture.dataUrl);

    const provider = await resolveProvider({ manual: true, mode: 'screen' });

    let aiResult;
    if (provider.kind === 'local') {
      setStage('Consultando la IA local…', null);
      await yieldToPaint();
      aiResult = await analyzeScreenWithLocal(image, {
        onProgress: (progress) => {
          if (progress >= 0.999) setStage('Analizando con la IA local…', null);
          else setStage(`Descargando el modelo local… ${Math.round(progress * 100)} %`, progress);
        },
      });
    } else if (provider.kind === 'gemini') {
      setStage('Consultando a Google Gemini…', null);
      await yieldToPaint();
      aiResult = await analyzeScreenWithGemini(image, provider.apiKey);
    } else if (provider.kind === 'groq') {
      setStage('Consultando a Groq…', null);
      await yieldToPaint();
      aiResult = await analyzeScreenWithGroq(image, provider.apiKey);
    } else {
      setStage('Consultando a OpenRouter…', null);
      await yieldToPaint();
      aiResult = await analyzeScreenWithOpenRouter(image, provider.apiKey);
    }

    const result = {
      mode: 'screen',
      screenshot: image.dataUrl,
      analysis: aiResult.analysis,
      provider: {
        kind: aiResult.provider.kind,
        model: aiResult.provider.model || aiResult.modelName || '',
      },
      analyzedAt: Date.now(),
    };
    state.lastResult = result;
    updateHeaderEngine();
    showResult(result, { fromCache: false });
  } catch (error) {
    console.error('[Pulso AI] lectura de pantalla', error);
    showError(error);
  } finally {
    setBusy(false);
  }
}

/* ------------------------------------------------------------------ */
/* Resultado                                                           */
/* ------------------------------------------------------------------ */

function renderSparkline(values, isUp) {
  els.resSparkline.replaceChildren();
  els.resSparkline.className = `sparkline${isUp ? '' : ' is-down'}`;
  const clean = (Array.isArray(values) ? values : []).filter((value) => typeof value === 'number' && Number.isFinite(value));
  if (clean.length < 2) return;

  const W = 360;
  const H = 96;
  const padTop = 8;
  const padBottom = 10;
  const min = Math.min(...clean);
  const max = Math.max(...clean);
  const span = max - min || 1;

  const points = clean.map((value, index) => [
    (index / (clean.length - 1)) * W,
    padTop + (1 - (value - min) / span) * (H - padTop - padBottom),
  ]);

  const line = points
    .map(([x, y], index) => `${index === 0 ? 'M' : 'L'}${x.toFixed(2)},${y.toFixed(2)}`)
    .join(' ');
  const area = `${line} L${W},${H} L0,${H} Z`;
  const ns = 'http://www.w3.org/2000/svg';

  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.setAttribute('preserveAspectRatio', 'none');

  const defs = document.createElementNS(ns, 'defs');
  const gradient = document.createElementNS(ns, 'linearGradient');
  gradient.setAttribute('id', 'spark-gradient');
  gradient.setAttribute('x1', '0');
  gradient.setAttribute('y1', '0');
  gradient.setAttribute('x2', '0');
  gradient.setAttribute('y2', '1');
  const stopTop = document.createElementNS(ns, 'stop');
  stopTop.setAttribute('offset', '0%');
  stopTop.setAttribute('class', 'spark-stop-top');
  const stopBottom = document.createElementNS(ns, 'stop');
  stopBottom.setAttribute('offset', '100%');
  stopBottom.setAttribute('class', 'spark-stop-bottom');
  gradient.append(stopTop, stopBottom);
  defs.append(gradient);
  svg.append(defs);

  [1 / 3, 2 / 3].forEach((ratio) => {
    const grid = document.createElementNS(ns, 'line');
    grid.setAttribute('x1', '0');
    grid.setAttribute('x2', String(W));
    grid.setAttribute('y1', (H * ratio).toFixed(1));
    grid.setAttribute('y2', (H * ratio).toFixed(1));
    grid.setAttribute('class', 'spark-grid');
    svg.append(grid);
  });

  const areaPath = document.createElementNS(ns, 'path');
  areaPath.setAttribute('d', area);
  areaPath.setAttribute('class', 'spark-area');
  const linePath = document.createElementNS(ns, 'path');
  linePath.setAttribute('d', line);
  linePath.setAttribute('class', 'spark-line');

  const dot = document.createElementNS(ns, 'circle');
  dot.setAttribute('cx', points[points.length - 1][0].toFixed(2));
  dot.setAttribute('cy', points[points.length - 1][1].toFixed(2));
  dot.setAttribute('r', '3.2');
  dot.setAttribute('class', 'spark-dot');

  svg.append(areaPath, linePath, dot);
  els.resSparkline.append(svg);
}

function createTechItem(label, value, detail, tone = 'neutral') {
  const item = createEl('div', `tech-item tone-${tone}`);
  item.append(
    createEl('span', 'tech-label', label),
    createEl('strong', 'tech-value', value),
    createEl('small', '', detail),
  );
  return item;
}

function renderTech(indicators, closedCandles, { technicalVote: vote = '', higherContext = null } = {}) {
  const summary = summarizeIndicators(indicators);
  const histogram = summary.macd.value;
  let histogramText = 'Sin datos';
  if (typeof histogram === 'number' && Number.isFinite(histogram)) {
    const digits = Math.abs(histogram) >= 100 ? 0 : Math.abs(histogram) >= 1 ? 2 : 4;
    histogramText = `Hist. ${histogram >= 0 ? '+' : '−'}${formatIndicator(Math.abs(histogram), digits)}`;
  }

  els.resTech.replaceChildren(
    createTechItem('RSI 14', formatIndicator(summary.rsi.value, 1), summary.rsi.zone, summary.rsi.tone),
    createTechItem('MACD', summary.macd.bias, histogramText, summary.macd.tone),
    createTechItem('Tendencia', summary.trend.label, 'EMA 20/50/200', summary.trend.tone),
    createTechItem('ADX 14', formatIndicator(summary.adx.value, 1), summary.adx.label, summary.adx.tone),
  );

  const count = Number(closedCandles);
  const base = Number.isFinite(count) && count > 0
    ? `${count} velas cerradas`
    : 'Velas cerradas';
  const extras = [];
  if (vote) extras.push(`Voto técnico: ${vote}`);
  if (higherContext?.trend) extras.push(`Tendencia ${higherContext.timeframe}: ${higherContext.trend}`);
  els.resTechNote.textContent = extras.length ? `${base} · ${extras.join(' · ')}` : base;
}

function distancePercent(level, price) {
  if (!(price > 0) || typeof level !== 'number' || !Number.isFinite(level)) return '';
  return formatPercent(((level - price) / price) * 100);
}

function setPlanValue(node, value) {
  const text = formatPriceLocal(value);
  node.textContent = text;
  node.title = text;
}

function showScreenCard(result) {
  const analysis = result.analysis;
  els.resScreenImg.src = result.screenshot;
  els.resScreenImg.alt = analysis.isChart ? 'Captura del gráfico analizado' : 'Captura de pantalla analizada';
  els.resScreenAsset.textContent = analysis.asset || 'Pantalla analizada';
  els.resScreenTf.hidden = !analysis.screenTimeframe;
  els.resScreenTf.textContent = analysis.screenTimeframe || '';
  const hasPrice = typeof analysis.screenPrice === 'number' && analysis.screenPrice > 0;
  els.resScreenPrice.hidden = !hasPrice;
  els.resScreenPrice.textContent = hasPrice ? formatPriceLocal(analysis.screenPrice) : '';
  els.resScreenDesc.textContent = analysis.description || '';
  els.resScreenDesc.hidden = !analysis.description;
}

let currentPopupScreenAction = null;

function renderPopupScreenAction(analysis, isChart) {
  currentPopupScreenAction = analysis?.action || null;
  const action = currentPopupScreenAction;
  const hasAction = Boolean(isChart && action && action.type && action.type !== 'ninguna');
  const question = String(analysis?.question || '').trim();
  els.resScreenActionQuestion.hidden = !question;
  els.resScreenActionQuestion.textContent = question;
  els.resScreenActionText.textContent = hasAction
    ? (action.type === 'cambiar_temporalidad'
      ? `Cambiar temporalidad a ${action.value || '4h'}`
      : action.type === 'activar_indicador'
        ? `Activar indicador: ${action.value || 'Perfil de volumen'}`
        : action.type === 'desactivar_indicador'
          ? `Desactivar indicador: ${action.value || ''}`
          : action.value || 'Aplicar acción')
    : '';
  els.resScreenActionBtn.hidden = !hasAction;
  els.resScreenActionBtn.disabled = !hasAction;
  els.resScreenActionNote.textContent = hasAction
    ? 'Experimental: Pulso AI intentará aplicar el cambio en la pestaña activa.'
    : '';
  els.resScreenAction.hidden = !hasAction && !question;
}

async function applyPopupScreenAction() {
  const action = currentPopupScreenAction;
  if (!action || action.type === 'ninguna') return;
  els.resScreenActionBtn.disabled = true;
  els.resScreenActionNote.textContent = 'Intentando aplicar el cambio…';
  try {
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    const tab = tabs && tabs[0];
    if (!tab?.id) throw new Error('No hay pestaña activa.');
    const results = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: (type, value) => {
        const norm = (s) => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();
        const variants = type === 'cambiar_temporalidad'
          ? [value, value.toUpperCase(), value.toLowerCase()]
          : [value];
        const pool = [...document.querySelectorAll('button, [role="button"], a, span, div, li')];
        let clicked = false;
        for (const variant of variants) {
          const v = norm(variant);
          for (const el of pool) {
            const text = norm(el.textContent || el.getAttribute('aria-label') || el.title || '');
            if (!text) continue;
            if (text === v || text.includes(v)) {
              const rect = el.getBoundingClientRect();
              if (rect.width > 0 && rect.height > 0) {
                el.click();
                clicked = true;
                break;
              }
            }
          }
          if (clicked) break;
        }
        return clicked;
      },
      args: [action.type, action.value],
    });
    const ok = Array.isArray(results) && results.some((r) => r?.result === true);
    els.resScreenActionNote.textContent = ok
      ? 'Cambio aplicado (o al menos se hizo clic). Revisa el gráfico.'
      : 'No se encontró el control en la página. Hazlo a mano.';
  } catch (error) {
    console.warn('[Pulso AI] no se pudo aplicar la acción', error);
    els.resScreenActionNote.textContent = 'No se pudo aplicar automáticamente. Hazlo a mano.';
  } finally {
    els.resScreenActionBtn.disabled = false;
  }
}

function showResult(result, { fromCache = false } = {}) {
  const analysis = result.analysis;
  const isScreen = result.mode === 'screen';
  const isChart = !isScreen || Boolean(analysis.isChart);

  els.screenCard.hidden = !isScreen;
  els.marketCard.hidden = isScreen;
  els.techCard.hidden = isScreen;
  els.resCacheNote.hidden = true;

  if (isScreen) {
    showScreenCard(result);
    els.resScreenNote.hidden = isChart;
    els.resScreenNote.textContent = isChart
      ? ''
      : 'No se detectó un gráfico de trading con datos suficientes. Abre un gráfico o una pantalla de trading y vuelve a pulsar «Leer pantalla».';
    renderPopupScreenAction(analysis, isChart);
  }

  if (!isChart) {
    els.signalCard.hidden = true;
    els.planCard.hidden = true;
    els.reasonsCard.hidden = true;
    els.risksCard.hidden = true;
    els.resScreenAction.hidden = true;
    setMainPanel('result');
    return;
  }

  els.signalCard.hidden = false;
  els.planCard.hidden = false;
  const meta = SIGNAL_META[analysis.signal] || SIGNAL_META.ESPERAR;

  if (!isScreen) {
    els.resPair.textContent = result.pair;
    els.resSource.textContent = result.source || 'Binance spot';
    els.resTimeframe.textContent = TIME_LABELS[result.timeframe] || result.timeframe;
    els.resPrice.textContent = formatPriceLocal(result.price);
    els.resQuote.textContent = result.quoteAsset;

    const change = Number(result.change24hPct) || 0;
    els.resChange.textContent = formatPercent(change);
    els.resChange.className = `change-pill ${change > 0 ? 'is-up' : change < 0 ? 'is-down' : 'is-flat'}`;

    const spark = (result.sparkline || []).filter((value) => typeof value === 'number' && Number.isFinite(value));
    const sparkUp = spark.length > 1 ? spark[spark.length - 1] >= spark[0] : change >= 0;
    renderSparkline(spark, sparkUp);

    const closedCount = result.closedCandles ?? result.indicators?.closedCandles;
    els.resCandleInfo.textContent = closedCount
      ? `${closedCount} velas cerradas`
      : 'Velas cerradas';
    els.resDataTime.textContent = `Datos: ${formatDate(result.fetchedAt || result.analyzedAt)}`;
  }

  els.signalCard.className = `card signal-card ${meta.cls}`;
  els.resSignal.textContent = meta.label;
  els.resSignalSub.textContent = meta.sub;
  els.resSignalIcon.replaceChildren(icon(meta.icon, 17, 2.5));
  els.resConfidence.textContent = `${analysis.confidence}%`;
  els.resConfidenceRing.style.strokeDashoffset = String(RING_CIRCUMFERENCE * (1 - analysis.confidence / 100));
  els.confidenceRingWrap.setAttribute('aria-label', `Confianza ${analysis.confidence} %`);
  els.resSummary.textContent = analysis.summary;
  els.resProvider.textContent = providerDisplay(result.provider, isScreen);
  els.resHorizon.textContent = `Horizonte: ${analysis.horizon}`;

  const plan = analysis.plan;
  const hasPlan = Boolean(plan)
    && [plan.entry, plan.target, plan.stopLoss].every((value) => typeof value === 'number' && Number.isFinite(value));
  const planPrice = isScreen
    ? (typeof analysis.screenPrice === 'number' && analysis.screenPrice > 0 ? analysis.screenPrice : plan?.entry)
    : result.price;

  els.planGrid.hidden = !hasPlan;
  els.planEmpty.hidden = hasPlan;
  els.resRr.hidden = !hasPlan;
  els.planNote.hidden = true;

  if (hasPlan) {
    setPlanValue(els.resEntry, plan.entry);
    setPlanValue(els.resTarget, plan.target);
    setPlanValue(els.resStop, plan.stopLoss);
    els.resEntryDist.textContent = distancePercent(plan.entry, planPrice);
    els.resTargetDist.textContent = distancePercent(plan.target, planPrice);
    els.resStopDist.textContent = distancePercent(plan.stopLoss, planPrice);
    els.resRr.textContent = `R:B 1:${formatRatio(plan.riskReward)}`;
    els.planNote.hidden = false;
    els.planNote.textContent = analysis.signal === 'VENDER'
      ? 'Niveles para un sesgo bajista: venta en corto o salida. Objetivo por debajo de la entrada y stop por encima.'
      : 'Niveles para una entrada alcista. Objetivo por encima de la entrada y stop por debajo.';
  } else {
    els.planEmpty.textContent = analysis.signal === 'ESPERAR'
      ? 'La IA recomienda esperar. No hay un plan de entrada claro con estos datos.'
      : 'La IA no propuso niveles coherentes para este plan. Revisa la señal y vuelve a analizar.';
  }

  const reasons = Array.isArray(analysis.reasons) ? analysis.reasons : [];
  els.resReasons.replaceChildren(...reasons.map((reason) => createEl('li', '', reason)));
  els.reasonsCard.hidden = reasons.length === 0;

  const risks = Array.isArray(analysis.risks) ? analysis.risks : [];
  els.resRisks.replaceChildren(...risks.map((risk) => createEl('li', '', risk)));
  els.risksCard.hidden = risks.length === 0;

  if (!isScreen) {
    renderTech(result.indicators, result.closedCandles ?? result.indicators?.closedCandles, {
      technicalVote: result.technicalVote,
      higherContext: result.higherContext,
    });
  }

  els.resCacheNote.hidden = !fromCache || isScreen;
  els.resCacheNote.textContent = fromCache && !isScreen
    ? `Resultado guardado ${relativeAge(result.analyzedAt)}. Pulsa «Analizar con IA» para actualizarlo.`
    : '';

  setMainPanel('result');
}

/* ------------------------------------------------------------------ */
/* Aciertos                                                            */
/* ------------------------------------------------------------------ */

function formatWinRate(rate) {
  if (typeof rate !== 'number' || !Number.isFinite(rate)) return '—';
  return `${new Intl.NumberFormat('es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(rate)} %`;
}

function formatShortDate(timestamp) {
  const value = Number(timestamp);
  if (!Number.isFinite(value)) return '—';
  try {
    return new Intl.DateTimeFormat('es-ES', {
      day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit',
    }).format(new Date(value));
  } catch {
    return '—';
  }
}

function setBacktestBusy(busy) {
  state.backtestBusy = busy;
  els.backtestRun.disabled = busy;
  els.closeAccuracy.disabled = busy;
  els.openSettingsBtn.disabled = busy;
  els.enginePill.disabled = busy;
  els.backtestRun.textContent = busy ? 'Calculando…' : 'Recalcular';
}

function renderBacktestLoading(symbol, timeframe) {
  els.backtestCard.classList.remove('is-muted');
  els.backtestContext.textContent = `${pairParts(symbol).pair} · ${TIME_LABELS[timeframe] || timeframe}`;
  els.backtestRate.textContent = '—';
  els.backtestSummary.textContent = 'Calculando con velas históricas…';
  els.backtestSplit.hidden = true;
  els.backtestNote.textContent = '';
  els.backtestMeta.textContent = '';
}

function renderBacktestError(message) {
  els.backtestCard.classList.add('is-muted');
  els.backtestRate.textContent = '—';
  els.backtestSummary.textContent = message || 'No se pudo completar el backtest.';
  els.backtestSplit.hidden = true;
  els.backtestNote.textContent = '';
  els.backtestMeta.textContent = '';
}

function renderBacktestResult(result) {
  els.backtestCard.classList.remove('is-muted');
  els.backtestContext.textContent = `${result.pair} · ${TIME_LABELS[result.timeframe] || result.timeframe}`;
  els.backtestRate.textContent = formatWinRate(result.winRate);
  els.backtestSummary.textContent = result.trades === 0
    ? 'La regla no generó señales de compra o venta en las velas analizadas.'
    : `${result.wins} de ${result.trades} señales direccionales acertaron.`;
  els.backtestSplit.hidden = false;
  els.backtestBuy.textContent = formatWinRate(result.buy.winRate);
  els.backtestBuyDetail.textContent = `${result.buy.wins}/${result.buy.trades} aciertos`;
  els.backtestSell.textContent = formatWinRate(result.sell.winRate);
  els.backtestSellDetail.textContent = `${result.sell.wins}/${result.sell.trades} aciertos`;
  els.backtestHold.textContent = String(result.neutralSignals);
  els.backtestNote.textContent = `${BACKTEST_RULE_TEXT} Horizonte: ${result.horizonCandles} velas (${result.horizonLabel}). Mide esta regla técnica con los indicadores que recibe la IA; no es el resultado de la IA.`;
  els.backtestMeta.textContent = `${result.totalCandles} velas cerradas · ${result.candlesEvaluated} evaluadas · ${formatShortDate(result.periodStart)} → ${formatShortDate(result.periodEnd)} · ${result.pair} ${result.timeframe} · ${result.source || 'Binance spot'}`;
}

function renderEngineStats(stats) {
  const rows = Array.isArray(stats?.byProvider) ? stats.byProvider : [];
  if (!rows.length) {
    els.engineStats.replaceChildren(createEl('li', 'engine-empty', 'Aún no hay señales cerradas por motor. Cuando venzan las pendientes, verás aquí el acierto de cada uno.'));
    return;
  }
  els.engineStats.replaceChildren(...rows.map((entry) => {
    const item = createEl('li', 'engine-stat');
    const top = createEl('div', 'engine-stat-top');
    top.append(
      createEl('span', `engine-dot-mark ${entry.kind}`),
      createEl('span', 'engine-name', providerLabel(entry.kind)),
      createEl('span', 'engine-model', entry.model || 'modelo automático'),
      createEl('strong', 'engine-rate', formatWinRate(entry.rate)),
    );
    const detail = `${entry.wins} de ${entry.resolved} ${entry.resolved === 1 ? 'acierto' : 'aciertos'} · ${entry.losses} ${entry.losses === 1 ? 'fallo' : 'fallos'}${entry.resolved < 5 ? ' · muestra baja' : ''}`;
    item.append(top, createEl('div', 'engine-detail', detail));
    return item;
  }));
}

function renderSignalsCard(records = state.signalsSnapshot) {
  const stats = summarizeSignalLog(records);
  state.signalsSnapshot = Array.isArray(records) ? records : [];
  els.signalsRate.textContent = formatWinRate(stats.rate);
  els.signalsBadge.textContent = `${stats.resolved} cerrada${stats.resolved === 1 ? '' : 's'}`;
  els.signalsWins.textContent = String(stats.wins);
  els.signalsLosses.textContent = String(stats.losses);
  els.signalsPending.textContent = String(stats.pending);

  if (stats.resolved === 0) {
    els.signalsSummary.textContent = stats.pending > 0
      ? `Hay ${stats.pending} señal${stats.pending === 1 ? '' : 'es'} esperando su fecha de cierre.`
      : 'Aún no hay señales cerradas. Las señales nuevas se guardan solas.';
  } else if (stats.resolved < 10) {
    els.signalsSummary.textContent = `${stats.wins} de ${stats.resolved} señales cerradas acertaron. Muestra pequeña: tómalo como orientativo.`;
  } else {
    els.signalsSummary.textContent = `${stats.wins} de ${stats.resolved} señales cerradas acertaron.`;
  }

  els.signalsList.hidden = stats.recent.length === 0;
  els.signalsList.replaceChildren(...stats.recent.map((record) => {
    const item = createEl('li', 'signal-log-item');
    const top = createEl('div', 'log-top');
    top.append(
      createEl('span', `log-signal ${record.signal === 'COMPRAR' ? 'is-buy' : 'is-sell'}`, record.signal),
      createEl('span', 'log-pair', record.pair || record.symbol),
      createEl('span', 'log-tf', TIME_LABELS[record.timeframe] || record.timeframe),
    );
    const resultText = record.status === 'acierto'
      ? 'Acierto'
      : record.status === 'fallo'
        ? 'Fallo'
        : record.status === 'pendiente' ? 'Pendiente' : 'Sin datos';
    const resultClass = record.status === 'acierto'
      ? 'is-win'
      : record.status === 'fallo' ? 'is-loss' : 'is-pending';
    top.append(createEl('span', `log-result ${resultClass}`, resultText));
    item.append(top);

    if (record.status === 'pendiente') {
      item.append(createEl('div', 'log-detail', `Entrada ${formatPriceLocal(record.entryPrice)} · vence ${formatShortDate(record.dueAt)}`));
    } else if (record.status === 'descartada') {
      item.append(createEl('div', 'log-detail', 'No se pudo comprobar este activo en su fuente de datos. No cuenta.'));
    } else {
      const change = typeof record.changePct === 'number' && Number.isFinite(record.changePct)
        ? formatPercent(record.changePct)
        : '';
      item.append(createEl('div', 'log-detail', `Entrada ${formatPriceLocal(record.entryPrice)} → salida ${formatPriceLocal(record.exitPrice)}${change ? ` (${change})` : ''}`));
    }

    const providerText = providerLabel(record.provider?.kind);
    item.append(createEl('div', 'log-meta', `Señal: ${formatShortDate(record.createdAt)} · ${providerText} · confianza ${record.confidence} % · horizonte ${record.horizonLabel || `${record.horizonCandles} velas`}`));
    return item;
  }));
  renderEngineStats(stats);
}

async function refreshAccuracy() {
  if (state.backtestBusy) return;
  const rawInput = els.assetInput.value.trim() || state.settings.symbol || 'BTC';
  let symbol;
  try {
    symbol = normalizeSymbol(rawInput);
  } catch (error) {
    renderBacktestError(error?.message || 'Escribe un par válido, por ejemplo BTC, ETH o SOL/USDT.');
    return;
  }
  const timeframe = state.timeframe;

  setBacktestBusy(true);
  renderBacktestLoading(symbol, timeframe);
  renderSignalsCard(state.signalsSnapshot);

  try {
    const [backtestOutcome, signalsOutcome] = await Promise.allSettled([
      runBacktest(symbol, timeframe),
      resolvePendingSignals(),
    ]);
    if (state.view !== 'accuracy') return;

    if (backtestOutcome.status === 'fulfilled') {
      renderBacktestResult(backtestOutcome.value);
    } else {
      console.warn('[Pulso AI] backtest', backtestOutcome.reason);
      renderBacktestError(backtestOutcome.reason?.message || 'No se pudo completar el backtest.');
    }

    if (signalsOutcome.status === 'fulfilled') {
      renderSignalsCard(signalsOutcome.value);
    } else {
      console.warn('[Pulso AI] resolver señales', signalsOutcome.reason);
      try {
        renderSignalsCard(await readSignals());
      } catch (error) {
        console.warn('[Pulso AI] leer señales', error);
        renderSignalsCard([]);
      }
    }
  } finally {
    setBacktestBusy(false);
  }
}

async function openAccuracy() {
  if (state.busy || state.preparingLocal || state.testingProvider || state.backtestBusy) return;
  state.view = 'accuracy';
  els.viewMain.hidden = true;
  els.viewSettings.hidden = true;
  els.viewAccuracy.hidden = false;
  els.app.scrollTop = 0;
  state.signalsSnapshot = [];
  renderSignalsCard([]);
  try {
    state.signalsSnapshot = await readSignals();
  } catch (error) {
    console.warn('[Pulso AI] no se pudo leer el registro de señales', error);
  }
  if (state.view !== 'accuracy') return;
  renderSignalsCard(state.signalsSnapshot);
  await refreshAccuracy();
}

function closeAccuracy() {
  if (state.backtestBusy) return;
  state.view = 'main';
  els.viewAccuracy.hidden = true;
  els.viewMain.hidden = false;
  els.app.scrollTop = 0;
}

/* ------------------------------------------------------------------ */
/* Ajustes                                                             */
/* ------------------------------------------------------------------ */

function setProviderStatus(kind, message, tone = '') {
  const { status } = providerUi(kind);
  status.textContent = message || '';
  status.className = `form-status${tone ? ` ${tone}` : ''}`;
}

function updateProviderIndicators() {
  for (const kind of CLOUD_KINDS) {
    const { dot } = providerUi(kind);
    dot.className = `status-dot ${cloudKey(kind) ? 'is-cloud' : 'is-off'}`;
  }
}

function updateSettingsBusyControls() {
  const locked = state.preparingLocal || Boolean(state.testingProvider);
  els.closeSettings.disabled = locked;
  els.providerInputs.forEach((input) => { input.disabled = locked; });
  for (const kind of CLOUD_KINDS) {
    const { input, toggle, save } = providerUi(kind);
    save.disabled = Boolean(state.testingProvider) || state.preparingLocal;
    save.textContent = state.testingProvider === kind ? 'Probando…' : 'Guardar y probar';
    toggle.disabled = locked;
    input.disabled = locked;
  }
}

function renderLocalPanel() {
  const status = state.localStatus;
  const toneMap = { available: 'is-ok', downloadable: 'is-warn', downloading: 'is-warn', unavailable: 'is-off' };
  els.localDot.className = `status-dot ${toneMap[status] || 'is-off'}`;
  els.localNote.className = 'panel-note';
  els.localStatusText.style.color = '';

  if (state.localError) {
    els.localStatusText.textContent = state.localError;
    els.localStatusText.style.color = '#ff9ba5';
  }

  if (status === 'available') {
    if (!state.localError) els.localStatusText.textContent = 'Lista para analizar en este equipo.';
    els.prepareLocal.hidden = true;
    els.localProgress.hidden = true;
    els.localProgressBar.style.width = '0%';
    els.localNote.textContent = 'La IA local está lista. El análisis se ejecuta en tu equipo.';
  } else if (status === 'downloadable' || status === 'downloading') {
    if (!state.localError) {
      els.localStatusText.textContent = status === 'downloading'
        ? 'El modelo se está descargando. Pulsa para continuar.'
        : 'Disponible para descargar. Se prepara una sola vez.';
    }
    els.prepareLocal.hidden = false;
    els.prepareLocal.disabled = state.preparingLocal;
    els.prepareLocal.textContent = state.preparingLocal
      ? (state.localProgress !== null ? `Preparando IA local… ${Math.round(state.localProgress * 100)} %` : 'Preparando IA local…')
      : (status === 'downloading' ? 'Continuar descarga' : 'Preparar IA local');
    if (state.preparingLocal && state.localProgress !== null) {
      els.localProgress.hidden = false;
      els.localProgressBar.style.width = `${Math.round(state.localProgress * 100)}%`;
    } else {
      els.localProgress.hidden = true;
      els.localProgressBar.style.width = '0%';
    }
    els.localNote.textContent = 'Disponible en Chrome de escritorio reciente con hardware compatible. La descarga del modelo se hace una sola vez.';
  } else {
    if (!state.localError) els.localStatusText.textContent = 'No disponible en este navegador.';
    els.prepareLocal.hidden = true;
    els.localProgress.hidden = true;
    els.localProgressBar.style.width = '0%';
    els.localNote.textContent = 'Necesitas Chrome de escritorio reciente con hardware compatible (16 GB de RAM o más). También puedes usar Google Gemini, Groq u OpenRouter.';
  }

  updateSettingsBusyControls();
}

function renderSettingsState() {
  els.providerInputs.forEach((input) => { input.checked = input.value === state.settings.provider; });
  for (const kind of CLOUD_KINDS) {
    const { input, toggle } = providerUi(kind);
    input.value = cloudKey(kind);
    input.type = 'password';
    toggle.textContent = 'Mostrar';
    toggle.setAttribute('aria-label', 'Mostrar clave');
    setProviderStatus(kind, '');
  }
  updateProviderIndicators();
  renderLocalPanel();
}

async function openSettings({ focusProvider = null, selectProvider = null } = {}) {
  if (state.busy || state.preparingLocal || state.testingProvider || state.backtestBusy) return;

  if (selectProvider && ALL_PROVIDERS.includes(selectProvider) && state.settings.provider !== selectProvider) {
    state.settings.provider = selectProvider;
    state.settingsDirty = true;
    try {
      state.settings = await saveSettings({ provider: selectProvider });
    } catch (error) {
      console.warn('[Pulso AI] no se pudo guardar el motor', error);
    }
    updateHeaderEngine();
  }

  state.view = 'settings';
  renderSettingsState();
  els.viewMain.hidden = true;
  els.viewAccuracy.hidden = true;
  els.viewSettings.hidden = false;
  els.app.scrollTop = 0;

  const focusKind = focusProvider || (CLOUD_PROVIDERS[selectProvider] ? selectProvider : null);
  if (focusKind && CLOUD_PROVIDERS[focusKind]) {
    setTimeout(() => {
      try {
        const input = providerUi(focusKind).input;
        input.focus();
        input.closest('.settings-card')?.scrollIntoView({ block: 'center' });
      } catch {
        // Sin foco disponible.
      }
    }, 60);
  }

  state.localStatus = await getLocalAIStatus();
  if (state.view === 'settings' && !state.preparingLocal) renderLocalPanel();
}

async function closeSettings() {
  if (state.preparingLocal || state.testingProvider) return;
  state.view = 'main';
  els.viewSettings.hidden = true;
  els.viewMain.hidden = false;
  els.app.scrollTop = 0;
  state.localError = '';
  await refreshLocalStatus();
  updateHeaderEngine();

  if (state.settingsDirty) {
    state.settingsDirty = false;
    state.lastResult = null;
    await autoStart();
  } else if (state.panel === 'onboarding') {
    renderOnboarding();
  }
}

async function handleProviderChange(value) {
  if (!ALL_PROVIDERS.includes(value)) return;
  if (state.settings.provider === value) return;
  state.settings.provider = value;
  state.settingsDirty = true;
  try {
    state.settings = await saveSettings({ provider: value });
  } catch (error) {
    console.warn('[Pulso AI] no se pudo guardar el motor', error);
  }
  updateHeaderEngine();
  updateProviderIndicators();
  for (const kind of CLOUD_KINDS) setProviderStatus(kind, '');
}

async function handlePrepareLocal() {
  if (state.preparingLocal) return;
  state.preparingLocal = true;
  state.localProgress = 0;
  state.localError = '';
  renderLocalPanel();

  try {
    await prepareLocalAI({
      onProgress: (progress) => {
        state.localProgress = progress;
        if (state.view === 'settings') {
          els.localProgress.hidden = false;
          els.localProgressBar.style.width = `${Math.round(progress * 100)}%`;
          els.prepareLocal.textContent = progress >= 0.999
            ? 'Terminando preparación…'
            : `Preparando IA local… ${Math.round(progress * 100)} %`;
        }
      },
    });
    state.localStatus = await getLocalAIStatus();
    if (state.localStatus !== 'available') state.localStatus = 'available';
    state.localProgress = null;
    state.settingsDirty = true;
    updateHeaderEngine();
  } catch (error) {
    console.error('[Pulso AI] preparar IA local', error);
    state.localError = normalizeError(error).message;
    state.localStatus = await getLocalAIStatus();
    state.localProgress = null;
  } finally {
    state.preparingLocal = false;
    if (state.view === 'settings') renderLocalPanel();
  }
}

async function handleSaveProviderKey(kind) {
  if (state.testingProvider || state.preparingLocal) return;
  const info = CLOUD_PROVIDERS[kind];
  if (!info) return;
  const { input } = providerUi(kind);
  const rawKey = input.value.trim();
  const field = info.field;

  if (!rawKey) {
    const hadKey = Boolean(cloudKey(kind));
    state.settings[field] = '';
    try {
      state.settings = await saveSettings({ [field]: '' });
    } catch (error) {
      console.warn('[Pulso AI] no se pudo borrar la clave', error);
    }
    if (hadKey) state.settingsDirty = true;
    updateProviderIndicators();
    updateHeaderEngine();
    if (hadKey) {
      setProviderStatus(kind, 'Clave eliminada de este navegador.', '');
    } else {
      setProviderStatus(
        kind,
        state.settings.provider === kind ? `Escribe una clave para usar ${info.name}.` : `Escribe una ${info.keyLabel}.`,
        'is-error',
      );
    }
    return;
  }

  state.testingProvider = kind;
  updateSettingsBusyControls();
  setProviderStatus(kind, `Probando conexión con ${kind === 'gemini' ? 'Google' : info.name}…`, '');

  try {
    const testFn = kind === 'gemini'
      ? testGeminiConnection
      : kind === 'groq' ? testGroqConnection : testOpenRouterConnection;
    const { model } = await testFn(rawKey);
    state.settings[field] = rawKey;
    try {
      state.settings = await saveSettings({ [field]: rawKey });
    } catch (error) {
      console.warn('[Pulso AI] no se pudo guardar la clave', error);
    }
    state.settingsDirty = true;
    updateProviderIndicators();
    updateHeaderEngine();
    setProviderStatus(kind, `Conexión correcta. Modelo: ${model}.`, 'is-ok');
  } catch (error) {
    console.error(`[Pulso AI] probar ${info.name}`, error);
    setProviderStatus(kind, normalizeError(error).message, 'is-error');
  } finally {
    state.testingProvider = null;
    if (state.view === 'settings') updateSettingsBusyControls();
  }
}

function toggleKeyVisibility(kind = 'gemini') {
  const { input, toggle } = providerUi(kind);
  const show = input.type === 'password';
  input.type = show ? 'text' : 'password';
  toggle.textContent = show ? 'Ocultar' : 'Mostrar';
  toggle.setAttribute('aria-label', show ? 'Ocultar clave' : 'Mostrar clave');
}

/* ------------------------------------------------------------------ */
/* Arranque                                                            */
/* ------------------------------------------------------------------ */

async function autoStart() {
  if (state.busy) return;
  await refreshLocalStatus();
  updateHeaderEngine();

  let provider = null;
  try {
    provider = await resolveProvider({ manual: false });
  } catch (error) {
    showError(error);
    return;
  }

  if (!provider) {
    renderOnboarding();
    setMainPanel('onboarding');
    return;
  }
  await runAnalysis({ manual: false });
}

function bindEvents() {
  els.analyzeForm.addEventListener('submit', (event) => {
    event.preventDefault();
    runAnalysis({ manual: true });
  });

  els.assetInput.addEventListener('input', () => {
    updateQuoteSuffix();
    updateChipActive();
  });

  els.chips.forEach((chip) => {
    chip.addEventListener('click', () => {
      if (state.busy) return;
      els.assetInput.value = chip.dataset.asset;
      updateQuoteSuffix();
      updateChipActive();
      runAnalysis({ manual: true });
    });
  });

  els.segBtns.forEach((button) => {
    button.addEventListener('click', async () => {
      if (state.busy || state.timeframe === button.dataset.tf) return;
      state.timeframe = button.dataset.tf;
      state.settings.timeframe = state.timeframe;
      syncTimeframeButtons();
      try {
        state.settings = await saveSettings({ timeframe: state.timeframe });
      } catch (error) {
        console.warn('[Pulso AI] no se pudo guardar la temporalidad', error);
      }
      if (!els.result.hidden && state.view === 'main') runAnalysis({ manual: true });
    });
  });

  els.openSettingsBtn.addEventListener('click', () => openSettings());
  els.enginePill.addEventListener('click', () => openSettings());
  els.closeSettings.addEventListener('click', closeSettings);
  els.openAccuracyBtn.addEventListener('click', openAccuracy);
  els.closeAccuracy.addEventListener('click', closeAccuracy);
  els.backtestRun.addEventListener('click', () => refreshAccuracy());

  els.providerInputs.forEach((input) => {
    input.addEventListener('change', () => {
      if (input.checked) handleProviderChange(input.value);
    });
  });

  els.prepareLocal.addEventListener('click', handlePrepareLocal);
  for (const kind of CLOUD_KINDS) {
    const { input, toggle, save } = providerUi(kind);
    save.addEventListener('click', () => handleSaveProviderKey(kind));
    toggle.addEventListener('click', () => toggleKeyVisibility(kind));
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        handleSaveProviderKey(kind);
      }
    });
  }

  els.screenBtn.addEventListener('click', () => runScreenAnalysis());
  els.resScreenActionBtn?.addEventListener('click', () => { applyPopupScreenAction(); });
  els.liveBtn.addEventListener('click', openLiveMonitor);
  els.updateNow.addEventListener('click', openUpdateDownload);
  els.updateLater.addEventListener('click', () => {
    const version = state.updateInfo?.version;
    closeUpdatePrompt();
    if (version) {
      snoozeUpdate(version).catch((error) => {
        console.warn('[Pulso AI] no se pudo guardar el aviso de actualización', error);
      });
    }
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !els.updateOverlay.hidden) {
      event.preventDefault();
      els.updateLater.click();
    }
  });
  els.errorRetry.addEventListener('click', () => {
    if (state.lastAction === 'screen') runScreenAnalysis();
    else runAnalysis({ manual: true });
  });
  els.errorSettings.addEventListener('click', () => openSettings());
}

function openLiveMonitorError(error) {
  console.error('[Pulso AI] no se pudo abrir el seguimiento en vivo', error);
  showError(new Error('No se pudo abrir el panel lateral. Pulsa otra vez «Vigilar pantalla en vivo».'));
}

function openLiveMonitor() {
  if (!isExtensionContext || !chrome.sidePanel || typeof chrome.sidePanel.open !== 'function') {
    showError(new Error('El seguimiento en vivo necesita Chrome o Edge actualizado con panel lateral.'));
    return;
  }

  const openForWindow = (windowId) => {
    if (typeof windowId !== 'number') {
      openLiveMonitorError(new Error('Sin ventana activa'));
      return;
    }
    try {
      const result = chrome.sidePanel.open({ windowId });
      if (result && typeof result.then === 'function') {
        result.then(() => window.close()).catch(openLiveMonitorError);
      } else {
        window.close();
      }
    } catch (error) {
      openLiveMonitorError(error);
    }
  };

  if (typeof state.windowId === 'number') {
    openForWindow(state.windowId);
    return;
  }
  try {
    chrome.windows.getCurrent((win) => openForWindow(win?.id));
  } catch (error) {
    openLiveMonitorError(error);
  }
}

function showUpdatePrompt(info) {
  const release = info?.release;
  if (!release) return;
  state.updateInfo = release;
  els.updateVersion.textContent = `v${release.version}`;
  els.updateCurrent.textContent = `v${info.currentVersion}`;
  els.updateNow.textContent = release.zipUrl ? 'Descargar actualización' : 'Abrir página de descarga';
  els.updateRelease.href = release.url;
  els.updateOverlay.hidden = false;
  els.app.inert = true;
  try {
    els.updateNow.focus();
  } catch {
    // Sin foco disponible.
  }
}

function closeUpdatePrompt() {
  state.updateInfo = null;
  els.updateOverlay.hidden = true;
  els.app.inert = false;
}

function openUpdateDownload() {
  const release = state.updateInfo;
  if (!release) return;
  const target = release.zipUrl || release.url;
  try {
    if (typeof chrome !== 'undefined' && chrome.tabs?.create) {
      chrome.tabs.create({ url: target });
    } else {
      window.open(target, '_blank', 'noopener');
    }
  } catch (error) {
    console.warn('[Pulso AI] no se pudo abrir la descarga', error);
    window.open(release.url, '_blank', 'noopener');
  }
  closeUpdatePrompt();
}

async function checkUpdatePrompt() {
  if (!isExtensionContext || !chrome.runtime?.getManifest) return;
  try {
    const currentVersion = chrome.runtime.getManifest().version;
    const info = await checkForUpdate({ currentVersion });
    if (info.show && info.release) showUpdatePrompt(info);
  } catch (error) {
    console.warn('[Pulso AI] no se pudo comprobar la actualización', error);
  }
}

async function init() {
  if (state.preview) document.documentElement.classList.add('preview');
  if (isExtensionContext && chrome.windows?.getCurrent) {
    try {
      const win = await chrome.windows.getCurrent();
      state.windowId = typeof win?.id === 'number' ? win.id : null;
    } catch {
      state.windowId = null;
    }
  }
  try {
    state.settings = await getSettings();
  } catch (error) {
    console.warn('[Pulso AI] no se pudieron leer los ajustes', error);
  }
  applySettingsToForm();
  bindEvents();
  updateProviderIndicators();
  updateHeaderEngine();
  renderLocalPanel();
  checkUpdatePrompt();
  await autoStart();
}

init();
