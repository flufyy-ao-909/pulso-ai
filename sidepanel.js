import { getSettings } from './src/storage.js';
import {
  getLocalAIStatus,
  analyzeScreenWithLocal,
  analyzeScreenWithGemini,
  analyzeScreenWithGroq,
  analyzeScreenWithOpenRouter,
  AIError,
} from './src/ai.js';
import { captureVisibleTab, optimizeScreenshot, ScreenError } from './src/screen.js';
import {
  getMonitorSettings,
  saveMonitorSettings,
  selectVisionProvider,
  requestCapturePermission,
  evaluateAlert,
  buildAlertNotification,
} from './src/monitor.js';

const $ = (id) => document.getElementById(id);

const els = {
  engine: $('monitor-engine'),
  engineDot: $('monitor-engine-dot'),
  status: $('monitor-status'),
  statusText: $('monitor-status-text'),
  setupNote: $('monitor-setup-note'),
  interval: $('monitor-interval'),
  sound: $('monitor-sound'),
  toggle: $('monitor-toggle'),
  next: $('monitor-next'),
  error: $('monitor-error'),
  signalCard: $('monitor-signal-card'),
  updated: $('monitor-updated'),
  shot: $('monitor-shot'),
  shotEmpty: $('monitor-shot-empty'),
  shotBadge: $('monitor-shot-badge'),
  assetRow: $('monitor-asset-row'),
  asset: $('monitor-asset'),
  tf: $('monitor-tf'),
  price: $('monitor-price'),
  signalBody: $('monitor-signal-body'),
  signal: $('monitor-signal'),
  signalSub: $('monitor-signal-sub'),
  confidence: $('monitor-confidence'),
  summary: $('monitor-summary'),
  plan: $('monitor-plan'),
  reasons: $('monitor-reasons'),
  provider: $('monitor-provider'),
  action: $('monitor-action'),
  actionQuestion: $('monitor-action-question'),
  actionText: $('monitor-action-text'),
  actionBtn: $('monitor-action-btn'),
  actionNote: $('monitor-action-note'),
  nochart: $('monitor-nochart'),
  alertCount: $('monitor-alert-count'),
  latestAlert: $('monitor-latest-alert'),
  alertEmpty: $('monitor-alert-empty'),
  alertList: $('monitor-alert-list'),
};

const PROVIDER_NAMES = {
  local: 'IA local',
  gemini: 'Google Gemini',
  groq: 'Groq',
  openrouter: 'OpenRouter',
};

const SIGNAL_META = {
  COMPRAR: { label: 'COMPRAR', sub: 'Sesgo alcista', cls: 'is-buy' },
  VENDER: { label: 'VENDER', sub: 'Sesgo bajista', cls: 'is-sell' },
  ESPERAR: { label: 'ESPERAR', sub: 'Sin señal clara', cls: 'is-hold' },
};

const FATAL_AI_CODES = new Set([
  'NO_KEY',
  'CLOUD_AUTH',
  'GEMINI_KEY_INVALID',
  'GEMINI_HTTP_401',
  'GEMINI_HTTP_403',
  'LOCAL_UNAVAILABLE',
  'LOCAL_ACTIVATION',
  'NO_MODEL',
  'CLOUD_MODEL',
]);

const state = {
  settings: null,
  localStatus: 'unavailable',
  monitor: { intervalSec: 30, sound: true },
  running: false,
  analyzing: false,
  runSerial: 0,
  failureCount: 0,
  provider: null,
  lastAnalysis: null,
  lastAlert: null,
  alerts: [],
  lastResult: null,
  currentScreenAction: null,
  timerId: null,
  nextRunAt: null,
  audioCtx: null,
  windowId: null,
};

function providerName(kind) {
  return PROVIDER_NAMES[kind] || 'IA';
}

function providerDisplay(provider) {
  if (!provider) return '';
  const base = provider.kind === 'local'
    ? 'IA local · Gemini Nano'
    : `${providerName(provider.kind)}${provider.model ? ` · ${provider.model}` : ' · modelo automático'}`;
  return `${base} · visión`;
}

function formatPrice(value) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return '';
  const digits = value >= 1000 ? 2 : value >= 1 ? 2 : value >= 0.01 ? 4 : 8;
  try {
    return new Intl.NumberFormat('es-ES', {
      minimumFractionDigits: 2,
      maximumFractionDigits: digits,
    }).format(value);
  } catch {
    return String(value);
  }
}

function formatTime(timestamp) {
  const value = Number(timestamp);
  if (!Number.isFinite(value)) return '—';
  try {
    return new Intl.DateTimeFormat('es-ES', {
      hour: '2-digit', minute: '2-digit', second: '2-digit',
    }).format(new Date(value));
  } catch {
    return '—';
  }
}

function createEl(tag, className = '', text = null) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== null) node.textContent = text;
  return node;
}

function actionLabel(action) {
  if (!action || action.type === 'ninguna') return '';
  if (action.type === 'cambiar_temporalidad') return `Cambiar temporalidad a ${action.value || '4h'}`;
  if (action.type === 'activar_indicador') return `Activar indicador: ${action.value || 'Perfil de volumen'}`;
  if (action.type === 'desactivar_indicador') return `Desactivar indicador: ${action.value || ''}`;
  return action.value || 'Aplicar acción';
}

function renderScreenAction(analysis) {
  state.currentScreenAction = analysis?.action || null;
  const action = state.currentScreenAction;
  const hasAction = Boolean(action && action.type && action.type !== 'ninguna');
  const question = String(analysis?.question || '').trim();

  els.actionQuestion.hidden = !question;
  els.actionQuestion.textContent = question;
  els.actionText.textContent = hasAction ? actionLabel(action) : (question ? '' : '');
  els.actionBtn.hidden = !hasAction;
  els.actionBtn.disabled = !hasAction;
  els.actionNote.textContent = hasAction
    ? 'Experimental: Pulso AI intentará aplicar el cambio en la pestaña activa. Si no funciona, hazlo a mano.'
    : '';
  els.action.hidden = !hasAction && !question;
}

async function applyScreenAction() {
  const action = state.currentScreenAction;
  if (!action || action.type === 'ninguna') return;
  els.actionBtn.disabled = true;
  els.actionNote.textContent = 'Intentando aplicar el cambio…';
  try {
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    const tab = tabs && tabs[0];
    if (!tab?.id) throw new Error('No hay pestaña activa.');
    const results = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: (type, value) => {
        const norm = (s) => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();
        const target = norm(value);
        const variants = type === 'cambiar_temporalidad'
          ? [value, value.toUpperCase(), value.toLowerCase(), `${value}h`, value.replace('h', '')]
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
    els.actionNote.textContent = ok
      ? 'Cambio aplicado (o al menos se hizo clic). Revisa el gráfico.'
      : 'No se encontró el control en la página. Hazlo a mano.';
  } catch (error) {
    console.warn('[Pulso AI] no se pudo aplicar la acción', error);
    els.actionNote.textContent = 'No se pudo aplicar automáticamente. Hazlo a mano.';
  } finally {
    els.actionBtn.disabled = false;
  }
}

function providerErrorText(choice) {
  if (choice?.error === 'missing-key') {
    return `Añade tu clave de ${providerName(choice.kind)} en Ajustes para vigilar la pantalla. Abre el icono de Pulso AI y entra en Ajustes.`;
  }
  if (choice?.error === 'screen-local-unavailable') {
    return 'La IA local no está lista para leer imágenes. Prepárala en el popup de Pulso AI o elige Google Gemini, Groq u OpenRouter en Ajustes.';
  }
  return 'Para vigilar la pantalla necesitas visión: una clave de Google Gemini, Groq u OpenRouter, o IA local con imágenes. Añádela en Ajustes desde el icono de Pulso AI.';
}

async function refreshEnginePreview() {
  try {
    state.settings = await getSettings();
  } catch {
    state.settings = { provider: 'auto', apiKey: '', groqApiKey: '', openRouterApiKey: '' };
  }

  const provider = state.settings.provider;
  if (provider === 'local' || provider === 'auto') {
    try {
      state.localStatus = await getLocalAIStatus({ multimodal: true });
    } catch {
      state.localStatus = 'unavailable';
    }
  } else {
    state.localStatus = 'unavailable';
  }

  const choice = selectVisionProvider(state.settings, {
    localAvailable: state.localStatus === 'available',
  });
  state.previewChoice = choice;

  if (choice.error) {
    els.engine.textContent = choice.error === 'missing-key'
      ? `${providerName(choice.kind)} · sin clave`
      : 'Sin motor';
    els.engineDot.className = 'engine-dot is-off';
    els.setupNote.hidden = false;
    els.setupNote.textContent = providerErrorText(choice);
    return;
  }

  els.engine.textContent = providerName(choice.kind);
  els.engineDot.className = `engine-dot ${choice.kind === 'local' ? 'is-local' : 'is-cloud'}`;
  els.setupNote.hidden = true;
  els.setupNote.textContent = '';
}

function setStatus(kind, text) {
  els.status.className = `status-pill is-${kind}`;
  els.statusText.textContent = text;
}

function showMonitorError(message) {
  els.error.hidden = false;
  els.error.textContent = message;
}

function clearMonitorError() {
  els.error.hidden = true;
  els.error.textContent = '';
}

function updateToggleButton() {
  els.toggle.classList.toggle('is-stop', state.running);
  els.toggle.textContent = state.running ? 'Detener seguimiento' : 'Iniciar seguimiento';
  els.toggle.setAttribute('aria-pressed', state.running ? 'true' : 'false');
}

function updateNextLine() {
  if (state.analyzing) {
    els.next.textContent = 'Capturando y analizando la pantalla…';
    return;
  }
  if (state.running && state.nextRunAt) {
    const seconds = Math.max(0, Math.ceil((state.nextRunAt - Date.now()) / 1000));
    els.next.textContent = seconds > 0 ? `Próximo análisis en ${seconds} s.` : 'Analizando la pantalla…';
    return;
  }
  if (state.running) {
    els.next.textContent = 'Preparando el siguiente análisis…';
    return;
  }
  els.next.textContent = state.lastResult
    ? `En pausa. Último análisis: ${formatTime(state.lastResult.analyzedAt)}.`
    : 'En pausa. Pulsa «Iniciar seguimiento» para empezar.';
}

function clearTimers() {
  if (state.timerId) {
    clearTimeout(state.timerId);
    state.timerId = null;
  }
  state.nextRunAt = null;
}

function scheduleNext() {
  clearTimers();
  if (!state.running) return;
  const delay = Math.max(5, Number(state.monitor.intervalSec) || 30) * 1000;
  state.nextRunAt = Date.now() + delay;
  state.timerId = setTimeout(() => {
    state.timerId = null;
    if (state.running) runCycle();
  }, delay);
  updateNextLine();
}

function primeAudio() {
  if (!state.monitor.sound) return;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    if (!state.audioCtx) state.audioCtx = new Ctx();
    if (state.audioCtx.state === 'suspended') state.audioCtx.resume().catch(() => {});
  } catch {
    // Sin audio disponible: el aviso visual y la notificación siguen funcionando.
  }
}

function playAlertSound(signal) {
  if (!state.monitor.sound) return;
  try {
    primeAudio();
    const ctx = state.audioCtx;
    if (!ctx) return;
    const notes = signal === 'COMPRAR' ? [523.25, 659.25, 783.99] : [783.99, 659.25, 523.25];
    const start = ctx.currentTime + 0.02;
    notes.forEach((frequency, index) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = frequency;
      const at = start + index * 0.13;
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(0.08, at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(at);
      osc.stop(at + 0.18);
    });
  } catch {
    // Sin audio disponible.
  }
}

function renderAlerts() {
  const count = state.alerts.length;
  els.alertCount.textContent = count === 0 ? '0' : `${count} ${count === 1 ? 'aviso' : 'avisos'}`;

  if (count === 0) {
    els.latestAlert.hidden = true;
    els.latestAlert.replaceChildren();
    els.alertEmpty.hidden = false;
    els.alertList.hidden = true;
    els.alertList.replaceChildren();
    return;
  }

  const latest = state.alerts[0];
  els.latestAlert.hidden = false;
  els.latestAlert.className = `latest-alert ${latest.signal === 'VENDER' ? 'is-sell' : 'is-buy'}`;
  els.latestAlert.replaceChildren();
  els.latestAlert.append(
    createEl('span', 'latest-badge', latest.signal),
    createEl('strong', 'latest-title', `${latest.asset || 'Pantalla actual'}${Number.isFinite(latest.confidence) ? ` · ${latest.confidence} %` : ''}`),
    createEl('span', 'latest-time', formatTime(latest.at)),
  );

  const plan = latest.plan;
  if (plan
    && [plan.entry, plan.target, plan.stopLoss].every((value) => typeof value === 'number' && Number.isFinite(value) && value > 0)) {
    els.latestAlert.append(createEl(
      'p', 'latest-plan',
      `Entrada ${formatPrice(plan.entry)} · Objetivo ${formatPrice(plan.target)} · Stop ${formatPrice(plan.stopLoss)}`,
    ));
  }

  els.alertEmpty.hidden = true;
  els.alertList.hidden = false;
  els.alertList.replaceChildren(...state.alerts.map((alert) => {
    const item = createEl('li', `alert-item ${alert.signal === 'VENDER' ? 'is-sell' : 'is-buy'}`);
    item.append(
      createEl('span', 'alert-item-signal', alert.signal),
      createEl('span', 'alert-item-asset', alert.asset || 'Pantalla actual'),
      createEl('span', 'alert-item-conf', Number.isFinite(alert.confidence) ? `${alert.confidence} %` : ''),
      createEl('span', 'alert-item-time', formatTime(alert.at)),
    );
    return item;
  }));
}

function notifyAlert(alert, analysis) {
  if (typeof chrome === 'undefined' || !chrome.notifications?.create) return;
  let note;
  try {
    note = buildAlertNotification(analysis);
  } catch {
    note = { title: `Pulso AI · ${alert.signal}`, message: alert.asset || 'Pantalla actual' };
  }
  try {
    const iconUrl = chrome.runtime?.getURL ? chrome.runtime.getURL('icons/icon128.png') : 'icons/icon128.png';
    chrome.notifications.create(`pulso-monitor-${alert.at}`, {
      type: 'basic',
      iconUrl,
      title: note.title,
      message: note.message,
      priority: 2,
      requireInteraction: true,
      silent: true,
    }, () => {
      void chrome.runtime?.lastError;
    });
  } catch (error) {
    console.warn('[Pulso AI] no se pudo mostrar la notificación', error);
  }
}

function renderLiveResult(result) {
  const analysis = result.analysis;
  els.shot.src = result.screenshot;
  els.shot.alt = analysis.isChart ? 'Última captura del gráfico analizado' : 'Última captura de pantalla analizada';
  els.shot.hidden = false;
  els.shotEmpty.hidden = true;
  els.shotBadge.hidden = false;
  els.updated.textContent = `Último análisis: ${formatTime(result.analyzedAt)}`;

  els.assetRow.hidden = false;
  els.asset.textContent = analysis.asset || 'Pantalla analizada';
  els.tf.hidden = !analysis.screenTimeframe;
  els.tf.textContent = analysis.screenTimeframe || '';
  const hasPrice = typeof analysis.screenPrice === 'number' && analysis.screenPrice > 0;
  els.price.hidden = !hasPrice;
  els.price.textContent = hasPrice ? formatPrice(analysis.screenPrice) : '';

  if (!analysis.isChart) {
    els.signalCard.className = 'card signal-card is-hold';
    els.signalCard.dataset.signal = 'NO_APLICA';
    els.signalBody.hidden = true;
    els.nochart.hidden = false;
    els.provider.textContent = providerDisplay(result.provider);
    els.action.hidden = true;
    return;
  }

  const meta = SIGNAL_META[analysis.signal] || SIGNAL_META.ESPERAR;
  els.nochart.hidden = true;
  els.signalBody.hidden = false;
  els.signalCard.className = `card signal-card ${meta.cls}`;
  els.signalCard.dataset.signal = analysis.signal;
  els.signal.textContent = meta.label;
  els.signalSub.textContent = meta.sub;
  els.confidence.textContent = Number.isFinite(Number(analysis.confidence)) ? `${analysis.confidence}%` : '—';
  els.summary.textContent = analysis.summary || '';

  const plan = analysis.plan;
  const hasPlan = Boolean(plan)
    && [plan.entry, plan.target, plan.stopLoss].every((value) => typeof value === 'number' && Number.isFinite(value) && value > 0);
  els.plan.hidden = !hasPlan;
  els.plan.replaceChildren();
  if (hasPlan) {
    [['Entrada', plan.entry, ''], ['Objetivo', plan.target, 'target'], ['Stop', plan.stopLoss, 'stop']].forEach(([label, value, tone]) => {
      const item = createEl('div', `plan-item ${tone}`.trim());
      item.append(createEl('span', '', label), createEl('strong', '', formatPrice(value)));
      els.plan.append(item);
    });
  }

  const reasons = Array.isArray(analysis.reasons) ? analysis.reasons.slice(0, 4) : [];
  els.reasons.replaceChildren(...reasons.map((reason) => createEl('li', '', reason)));
  els.reasons.hidden = reasons.length === 0;
  els.provider.textContent = providerDisplay(result.provider);
  renderScreenAction(analysis);
}

function handleLiveResult(result) {
  const analysis = result.analysis;
  const previous = state.lastAnalysis;
  const now = Date.now();
  state.lastResult = result;
  renderLiveResult(result);

  const decision = evaluateAlert({
    previous,
    current: analysis,
    lastAlert: state.lastAlert,
    now,
  });
  state.lastAnalysis = analysis;

  if (!decision.shouldAlert) return;

  state.lastAlert = { key: decision.key, at: now };
  const alert = {
    key: decision.key,
    signal: analysis.signal,
    asset: analysis.asset || '',
    confidence: Number.isFinite(Number(analysis.confidence)) ? Math.round(Number(analysis.confidence)) : null,
    plan: analysis.plan,
    summary: analysis.summary || '',
    at: now,
  };
  state.alerts.unshift(alert);
  if (state.alerts.length > 12) state.alerts.length = 12;
  renderAlerts();
  notifyAlert(alert, analysis);
  playAlertSound(analysis.signal);
}

function stopMonitoring({ keepError = false } = {}) {
  const wasRunning = state.running;
  state.running = false;
  state.analyzing = false;
  state.runSerial += 1;
  state.failureCount = 0;
  clearTimers();
  if (!keepError) clearMonitorError();
  updateToggleButton();
  updateNextLine();
  if (wasRunning || !keepError) setStatus('paused', 'En pausa');
}

function friendlyError(error) {
  if (error instanceof ScreenError && error.code === 'SCREEN_PERMISSION') {
    return error.message;
  }
  if (error instanceof ScreenError && error.code === 'SCREEN_RESTRICTED') {
    return 'No se puede leer esta página del navegador. Abre una web normal con un gráfico; el seguimiento seguirá intentándolo.';
  }
  return error?.message ? String(error.message) : 'No se pudo analizar la pantalla.';
}

function handleCycleFailure(error) {
  console.warn('[Pulso AI] seguimiento en vivo', error);
  const fatalScreen = error instanceof ScreenError && error.code === 'SCREEN_PERMISSION';
  const fatalAI = error instanceof AIError && FATAL_AI_CODES.has(error.code);

  if (fatalScreen) {
    stopMonitoring({ keepError: true });
    showMonitorError(friendlyError(error));
    setStatus('error', 'Sin permiso');
    return;
  }

  if (error instanceof ScreenError && error.code === 'SCREEN_RESTRICTED') {
    showMonitorError(friendlyError(error));
    setStatus('waiting', 'Sin captura');
    return;
  }

  state.failureCount += 1;
  if (fatalAI || state.failureCount >= 3) {
    stopMonitoring({ keepError: true });
    showMonitorError(friendlyError(error));
    setStatus('error', 'Detenido');
    return;
  }

  showMonitorError(`${friendlyError(error)} Reintentando en el próximo ciclo.`);
  setStatus('waiting', 'Reintentando');
}

async function runCycle() {
  if (!state.running || state.analyzing) return;
  const serial = state.runSerial;
  const provider = state.provider;
  if (!provider) {
    stopMonitoring({ keepError: true });
    showMonitorError('No hay un motor con visión disponible.');
    setStatus('error', 'Sin motor');
    return;
  }

  state.analyzing = true;
  clearTimers();
  setStatus('analyzing', 'Analizando…');
  updateNextLine();

  let result = null;
  let failure = null;
  try {
    const capture = await captureVisibleTab();
    const image = await optimizeScreenshot(capture.dataUrl);
    let aiResult;
    if (provider.kind === 'local') {
      aiResult = await analyzeScreenWithLocal(image);
    } else if (provider.kind === 'gemini') {
      aiResult = await analyzeScreenWithGemini(image, provider.apiKey);
    } else if (provider.kind === 'groq') {
      aiResult = await analyzeScreenWithGroq(image, provider.apiKey);
    } else {
      aiResult = await analyzeScreenWithOpenRouter(image, provider.apiKey);
    }
    result = {
      mode: 'screen',
      screenshot: image.dataUrl,
      analysis: aiResult.analysis,
      provider: {
        kind: aiResult.provider?.kind || provider.kind,
        model: aiResult.provider?.model || aiResult.modelName || '',
      },
      analyzedAt: Date.now(),
    };
  } catch (error) {
    failure = error;
  }

  if (serial !== state.runSerial || !state.running) {
    state.analyzing = false;
    return;
  }

  state.analyzing = false;
  if (failure) {
    handleCycleFailure(failure);
    if (state.running) scheduleNext();
    return;
  }

  state.failureCount = 0;
  clearMonitorError();
  handleLiveResult(result);
  setStatus('live', 'En vivo');
  scheduleNext();
}

async function startMonitoring() {
  if (state.running) return;
  clearMonitorError();

  if (state.previewChoice?.error) {
    showMonitorError(providerErrorText(state.previewChoice));
    setStatus('error', 'Sin motor');
    updateNextLine();
    return;
  }

  // El permiso se pide en el mismo clic para que el navegador conserve el gesto de usuario.
  const permissionPromise = requestCapturePermission();
  primeAudio();

  const granted = await permissionPromise;
  if (!granted) {
    showMonitorError('Para vigilar la pantalla, Pulso AI necesita permiso para capturar la pestaña activa. Pulsa «Iniciar seguimiento» y acepta el permiso del navegador.');
    setStatus('error', 'Sin permiso');
    updateNextLine();
    return;
  }

  await refreshEnginePreview();
  const choice = state.previewChoice;
  if (!choice || choice.error) {
    showMonitorError(providerErrorText(choice || {}));
    setStatus('error', 'Sin motor');
    updateNextLine();
    return;
  }

  state.provider = { kind: choice.kind, apiKey: choice.apiKey || '' };
  state.running = true;
  state.runSerial += 1;
  state.failureCount = 0;
  state.lastAnalysis = null;
  clearMonitorError();
  updateToggleButton();
  setStatus('live', 'En vivo');
  updateNextLine();
  runCycle();
}

function bindEvents() {
  els.actionBtn?.addEventListener('click', () => { applyScreenAction(); });
  els.toggle.addEventListener('click', () => {
    if (state.running) stopMonitoring();
    else startMonitoring();
  });

  els.interval.addEventListener('change', async () => {
    state.monitor = await saveMonitorSettings({ intervalSec: Number(els.interval.value) });
    if (state.running && !state.analyzing) scheduleNext();
    updateNextLine();
  });

  els.sound.addEventListener('change', async () => {
    state.monitor = await saveMonitorSettings({ sound: els.sound.checked });
    if (els.sound.checked) primeAudio();
  });

  if (typeof chrome !== 'undefined' && chrome.notifications?.onClicked) {
    chrome.notifications.onClicked.addListener(async (id) => {
      if (!String(id).startsWith('pulso-monitor-')) return;
      try {
        if (typeof state.windowId === 'number' && chrome.windows?.update) {
          await chrome.windows.update(state.windowId, { focused: true });
        }
      } catch {
        // Sin ventana disponible.
      }
      try {
        chrome.notifications.clear(id);
      } catch {
        // Sin notificación que cerrar.
      }
    });
  }

  if (typeof chrome !== 'undefined' && chrome.storage?.onChanged) {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== 'local' || !changes['pulso.settings.v1']) return;
      const wasRunning = state.running;
      if (wasRunning) {
        stopMonitoring({ keepError: true });
        showMonitorError('Los ajustes de IA cambiaron. Pulsa «Iniciar seguimiento» para usar el nuevo motor.');
        setStatus('paused', 'En pausa');
      }
      refreshEnginePreview();
    });
  }

  window.addEventListener('pagehide', () => {
    if (state.running) stopMonitoring({ keepError: true });
  });
}

async function init() {
  try {
    state.monitor = await getMonitorSettings();
  } catch {
    state.monitor = { intervalSec: 30, sound: true };
  }
  els.interval.value = String(state.monitor.intervalSec);
  els.sound.checked = state.monitor.sound;

  try {
    if (typeof chrome !== 'undefined' && chrome.windows?.getCurrent) {
      const win = await chrome.windows.getCurrent();
      state.windowId = typeof win?.id === 'number' ? win.id : null;
    }
  } catch {
    state.windowId = null;
  }

  bindEvents();
  renderAlerts();
  updateToggleButton();
  updateNextLine();
  await refreshEnginePreview();
  setInterval(updateNextLine, 500);
}

init();
