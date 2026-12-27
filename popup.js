import { getSettings, saveSettings, readCache, writeCache, readSignals } from './src/storage.js';
import {
  TIME_LABELS,
  normalizeSymbol,
  detectQuote,
  pairParts,
  fetchMarketData,
  buildMarketSnapshot,
  priceDecimals,
  MarketError,
} from './src/market.js';
import { summarizeIndicators } from './src/indicators.js';
import {
  getLocalAIStatus,
  prepareLocalAI,
  analyzeWithLocal,
  analyzeWithGemini,
  analyzeScreenWithLocal,
  analyzeScreenWithGemini,
  testGeminiConnection,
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
  resPair: $('res-pair'),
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
};

const state = {
  settings: { provider: 'auto', apiKey: '', symbol: 'BTC', timeframe: '1h' },
  timeframe: '1h',
  localStatus: 'unavailable',
  busy: false,
  preparingLocal: false,
  localProgress: null,
  localError: '',
  testingGemini: false,
  view: 'main',
  panel: 'none',
  lastResult: null,
  lastAction: 'market',
  busyMode: 'market',
  backtestBusy: false,
  signalsSnapshot: [],
  settingsDirty: false,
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
    : `Google Gemini · ${provider.model || 'modelo automático'}`;
  return vision ? `${base} · visión` : base;
}

/* ------------------------------------------------------------------ */
/* Formulario y estado                                                 */
/* ------------------------------------------------------------------ */

function updateQuoteSuffix() {
  const compact = els.assetInput.value.trim().toUpperCase().replace(/[\s/_-]+/g, '');
  if (!/^[A-Z0-9]{2,20}$/.test(compact)) {
    els.quoteSuffix.hidden = true;
    return;
  }
  els.quoteSuffix.hidden = Boolean(detectQuote(compact));
}

function updateChipActive() {
  let base = null;
  try {
    base = pairParts(normalizeSymbol(els.assetInput.value)).base;
  } catch {
    base = null;
  }
  els.chips.forEach((chip) => {
    const active = chip.dataset.asset === base;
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
  syncTimeframeButtons();
  updateQuoteSuffix();
  updateChipActive();
}

function updateHeaderEngine() {
  const { provider, apiKey } = state.settings;
  const local = state.localStatus;
  let label = 'Configurar IA';
  let tone = 'is-off';

  if (provider === 'local') {
    if (local === 'available') { label = 'IA local'; tone = 'is-local'; }
    else if (local === 'downloadable' || local === 'downloading') { label = 'IA local'; tone = 'is-off'; }
    else { label = 'Sin motor'; tone = 'is-off'; }
  } else if (provider === 'gemini') {
    if (apiKey) { label = 'Gemini'; tone = 'is-cloud'; }
  } else if (local === 'available') {
    label = 'IA local'; tone = 'is-local';
  } else if (apiKey) {
    label = 'Gemini'; tone = 'is-cloud';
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
      NO_KEY: 'Falta la clave de Gemini',
      NO_MODEL: 'Sin modelos disponibles',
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
 * Devuelve {kind:'local'} | {kind:'gemini', apiKey} | null.
 * En modo manual puede iniciar la descarga del modelo local.
 */
async function resolveProvider({ manual, mode = 'market' } = {}) {
  const provider = state.settings.provider;
  const key = state.settings.apiKey;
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
          ? 'La IA local no puede leer imágenes en este navegador. Cambia a Google Gemini en Ajustes.'
          : 'La IA local no está disponible en este navegador. Cambia a Google Gemini en Ajustes.',
        'LOCAL_UNAVAILABLE',
      );
    }
    if (!manual && local !== 'available') return null;
    kind = 'local';
  } else if (provider === 'gemini') {
    if (!key) {
      if (!manual) return null;
      throw new AIError(
        screen
          ? 'Añade tu clave de Gemini en Ajustes para leer la pantalla.'
          : 'Añade tu clave de Gemini en Ajustes para usar este motor.',
        'NO_KEY',
      );
    }
    kind = 'gemini';
  } else {
    if (local === 'available') kind = 'local';
    else if (key) kind = 'gemini';
    else if (manual && canPrepare) kind = 'local';
    else if (screen && manual) {
      throw new AIError(
        'Para leer la pantalla necesitas Google Gemini o la IA local con visión. Añade una clave gratuita en Ajustes.',
        'SCREEN_NO_PROVIDER',
      );
    } else return null;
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

  return kind === 'local' ? { kind: 'local' } : { kind: 'gemini', apiKey: key };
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

function actionLink(label) {
  const link = createEl('a', 'link-btn', label);
  link.href = 'https://aistudio.google.com/app/apikey';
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
  const { provider, apiKey } = state.settings;
  const local = state.localStatus;
  const hasKey = Boolean(apiKey);

  if (provider === 'local' && local === 'unavailable') {
    makeOnboarding({
      tone: 'warn',
      iconName: 'chip',
      title: 'La IA local no está disponible',
      text: 'Este navegador no puede ejecutar Gemini Nano. Puedes usar Google Gemini con una clave gratuita y seguir analizando el mercado.',
      actions: [
        actionButton('Usar Google Gemini', 'sparkles', () => openSettings({ focusGemini: true, selectProvider: 'gemini' })),
      ],
      note: 'La IA local requiere Chrome de escritorio reciente con hardware compatible.',
    });
    return;
  }

  if (provider === 'gemini' && !hasKey) {
    makeOnboarding({
      tone: 'cloud',
      iconName: 'key',
      title: 'Conecta Google Gemini',
      text: 'Añade tu clave gratuita de Google AI Studio. Pulso AI envía solo el resumen numérico del mercado o la captura que decidas analizar; no guarda tus capturas.',
      actions: [
        actionButton('Abrir ajustes', 'key', () => openSettings({ focusGemini: true })),
        actionLink('Conseguir clave gratis ↗'),
      ],
      note: 'La clave se guarda solo en este navegador.',
    });
    return;
  }

  if ((provider === 'auto' || provider === 'local')
    && (local === 'downloadable' || local === 'downloading')
    && !(provider === 'auto' && hasKey)) {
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
        actionButton('Usar Google Gemini', null, () => openSettings({ focusGemini: true, selectProvider: 'gemini' }), 'ghost'),
      ],
      note: 'La descarga se hace una sola vez. Requiere Chrome de escritorio reciente con hardware compatible.',
    });
    return;
  }

  if (provider === 'auto' && hasKey) {
    makeOnboarding({
      tone: 'cloud',
      iconName: 'sparkles',
      title: 'Todo listo para analizar',
      text: 'Pulsa «Analizar con IA» para obtener una señal con Google Gemini.',
      actions: [actionButton('Analizar ahora', 'sparkles', () => runAnalysis({ manual: true }))],
    });
    return;
  }

  makeOnboarding({
    tone: 'cloud',
    iconName: 'sparkles',
    title: 'Activa tu analista de IA',
    text: 'La IA local no está disponible en este navegador. Conecta una clave gratuita de Google Gemini y empieza en menos de un minuto.',
    actions: [
      actionButton('Conectar Gemini', 'key', () => openSettings({ focusGemini: true, selectProvider: 'gemini' })),
      actionLink('Conseguir clave gratis ↗'),
    ],
    note: 'Solo necesitas una clave gratuita de Google AI Studio.',
  });
}

/* ------------------------------------------------------------------ */
/* Análisis                                                            */
/* ------------------------------------------------------------------ */

function buildDisplayResult(market, aiResult) {
  return {
    version: 1,
    symbol: market.symbol,
    pair: market.pair,
    baseAsset: market.baseAsset,
    quoteAsset: market.quoteAsset,
    timeframe: market.timeframe,
    price: market.price,
    change24hPct: market.change24hPct,
    high24h: market.high24h,
    low24h: market.low24h,
    sparkline: market.sparkline,
    indicators: market.indicators,
    closedCandles: market.closedCount,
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
  return Boolean(cache)
    && cache.symbol === symbol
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

    setStage('Obteniendo datos de Binance…', null);
    await yieldToPaint();
    const market = await fetchMarketData(symbol, state.timeframe);

    setStage('Calculando indicadores técnicos…', null);
    await yieldToPaint();
    const snapshot = buildMarketSnapshot(market);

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
    } else {
      setStage('Consultando a Google Gemini…', null);
      await yieldToPaint();
      aiResult = await analyzeWithGemini(snapshot, provider.apiKey, { timeframe: state.timeframe });
    }

    const result = buildDisplayResult(market, aiResult);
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
    } else {
      setStage('Consultando a Google Gemini…', null);
      await yieldToPaint();
      aiResult = await analyzeScreenWithGemini(image, provider.apiKey);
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

function renderTech(indicators, closedCandles) {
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
  els.resTechNote.textContent = Number.isFinite(count) && count > 0
    ? `Calculado con ${count} velas cerradas`
    : 'Calculado con velas cerradas';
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
  }

  if (!isChart) {
    els.signalCard.hidden = true;
    els.planCard.hidden = true;
    els.reasonsCard.hidden = true;
    els.risksCard.hidden = true;
    setMainPanel('result');
    return;
  }

  els.signalCard.hidden = false;
  els.planCard.hidden = false;
  const meta = SIGNAL_META[analysis.signal] || SIGNAL_META.ESPERAR;

  if (!isScreen) {
    els.resPair.textContent = result.pair;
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

  if (!isScreen) renderTech(result.indicators, result.closedCandles ?? result.indicators?.closedCandles);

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
  els.backtestSummary.textContent = 'Calculando con velas históricas de Binance…';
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
  els.backtestMeta.textContent = `${result.totalCandles} velas cerradas · ${result.candlesEvaluated} evaluadas · ${formatShortDate(result.periodStart)} → ${formatShortDate(result.periodEnd)} · ${result.pair} ${result.timeframe}`;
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
      item.append(createEl('div', 'log-detail', 'No se pudo comprobar este par en Binance. No cuenta.'));
    } else {
      const change = typeof record.changePct === 'number' && Number.isFinite(record.changePct)
        ? formatPercent(record.changePct)
        : '';
      item.append(createEl('div', 'log-detail', `Entrada ${formatPriceLocal(record.entryPrice)} → salida ${formatPriceLocal(record.exitPrice)}${change ? ` (${change})` : ''}`));
    }

    const providerText = record.provider?.kind === 'local'
      ? 'IA local'
      : record.provider?.kind === 'gemini' ? 'Google Gemini' : 'IA';
    item.append(createEl('div', 'log-meta', `Señal: ${formatShortDate(record.createdAt)} · ${providerText} · confianza ${record.confidence} % · horizonte ${record.horizonLabel || `${record.horizonCandles} velas`}`));
    return item;
  }));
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
  if (state.busy || state.preparingLocal || state.testingGemini || state.backtestBusy) return;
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

function setGeminiStatus(message, tone = '') {
  els.geminiStatus.textContent = message || '';
  els.geminiStatus.className = `form-status${tone ? ` ${tone}` : ''}`;
}

function updateGeminiIndicators() {
  const hasKey = Boolean(state.settings.apiKey);
  els.geminiDot.className = `status-dot ${hasKey ? 'is-cloud' : 'is-off'}`;
}

function updateSettingsBusyControls() {
  const locked = state.preparingLocal || state.testingGemini;
  els.closeSettings.disabled = locked;
  els.providerInputs.forEach((input) => { input.disabled = locked; });
  els.saveGemini.disabled = state.testingGemini || state.preparingLocal;
  els.saveGemini.textContent = state.testingGemini ? 'Probando…' : 'Guardar y probar';
  els.toggleKey.disabled = locked;
  els.geminiKey.disabled = locked;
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
    els.localNote.textContent = 'Necesitas Chrome de escritorio reciente con hardware compatible (16 GB de RAM o más). También puedes usar Google Gemini.';
  }

  updateSettingsBusyControls();
}

function renderSettingsState() {
  els.providerInputs.forEach((input) => { input.checked = input.value === state.settings.provider; });
  els.geminiKey.value = state.settings.apiKey || '';
  els.geminiKey.type = 'password';
  els.toggleKey.textContent = 'Mostrar';
  els.toggleKey.setAttribute('aria-label', 'Mostrar clave');
  setGeminiStatus('');
  updateGeminiIndicators();
  renderLocalPanel();
}

async function openSettings({ focusGemini = false, selectProvider = null } = {}) {
  if (state.busy || state.preparingLocal || state.testingGemini || state.backtestBusy) return;

  if (selectProvider && ['auto', 'local', 'gemini'].includes(selectProvider) && state.settings.provider !== selectProvider) {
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

  if (focusGemini) {
    setTimeout(() => {
      try {
        els.geminiKey.focus();
      } catch {
        // Sin foco disponible.
      }
    }, 60);
  }

  state.localStatus = await getLocalAIStatus();
  if (state.view === 'settings' && !state.preparingLocal) renderLocalPanel();
}

async function closeSettings() {
  if (state.preparingLocal || state.testingGemini) return;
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
  if (!['auto', 'local', 'gemini'].includes(value)) return;
  if (state.settings.provider === value) return;
  state.settings.provider = value;
  state.settingsDirty = true;
  try {
    state.settings = await saveSettings({ provider: value });
  } catch (error) {
    console.warn('[Pulso AI] no se pudo guardar el motor', error);
  }
  updateHeaderEngine();
  updateGeminiIndicators();
  setGeminiStatus('');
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

async function handleSaveGemini() {
  if (state.testingGemini || state.preparingLocal) return;
  const rawKey = els.geminiKey.value.trim();

  if (!rawKey) {
    const hadKey = Boolean(state.settings.apiKey);
    state.settings.apiKey = '';
    try {
      state.settings = await saveSettings({ apiKey: '' });
    } catch (error) {
      console.warn('[Pulso AI] no se pudo borrar la clave', error);
    }
    if (hadKey) state.settingsDirty = true;
    updateGeminiIndicators();
    updateHeaderEngine();
    if (hadKey) {
      setGeminiStatus('Clave eliminada de este navegador.', '');
    } else {
      setGeminiStatus(
        state.settings.provider === 'gemini'
          ? 'Escribe una clave para usar Google Gemini.'
          : 'Escribe una clave de Gemini.',
        'is-error',
      );
    }
    return;
  }

  state.testingGemini = true;
  updateSettingsBusyControls();
  setGeminiStatus('Probando conexión con Google…', '');

  try {
    const { model } = await testGeminiConnection(rawKey);
    state.settings.apiKey = rawKey;
    try {
      state.settings = await saveSettings({ apiKey: rawKey });
    } catch (error) {
      console.warn('[Pulso AI] no se pudo guardar la clave', error);
    }
    state.settingsDirty = true;
    updateGeminiIndicators();
    updateHeaderEngine();
    setGeminiStatus(`Conexión correcta. Modelo: ${model}.`, 'is-ok');
  } catch (error) {
    console.error('[Pulso AI] probar Gemini', error);
    setGeminiStatus(normalizeError(error).message, 'is-error');
  } finally {
    state.testingGemini = false;
    if (state.view === 'settings') updateSettingsBusyControls();
  }
}

function toggleKeyVisibility() {
  const show = els.geminiKey.type === 'password';
  els.geminiKey.type = show ? 'text' : 'password';
  els.toggleKey.textContent = show ? 'Ocultar' : 'Mostrar';
  els.toggleKey.setAttribute('aria-label', show ? 'Ocultar clave' : 'Mostrar clave');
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
  els.saveGemini.addEventListener('click', handleSaveGemini);
  els.toggleKey.addEventListener('click', toggleKeyVisibility);
  els.geminiKey.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      handleSaveGemini();
    }
  });

  els.screenBtn.addEventListener('click', () => runScreenAnalysis());
  els.errorRetry.addEventListener('click', () => {
    if (state.lastAction === 'screen') runScreenAnalysis();
    else runAnalysis({ manual: true });
  });
  els.errorSettings.addEventListener('click', () => openSettings());
}

async function init() {
  if (state.preview) document.documentElement.classList.add('preview');
  try {
    state.settings = await getSettings();
  } catch (error) {
    console.warn('[Pulso AI] no se pudieron leer los ajustes', error);
  }
  applySettingsToForm();
  bindEvents();
  updateGeminiIndicators();
  updateHeaderEngine();
  renderLocalPanel();
  await autoStart();
}

init();
