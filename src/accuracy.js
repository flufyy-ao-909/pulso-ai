/**
 * Medición de aciertos: backtest histórico sobre velas de Binance (cripto) y
 * Yahoo Finance (acciones, fondos e índices) y registro de las señales reales
 * de la IA comparadas con el precio posterior.
 */
import { emaSeries, rsiSeries, adxSeries, atrSeries, trendFromEma, technicalVote } from './indicators.js';
import { TIMEFRAMES, HIGHER_TIMEFRAMES, MarketError, fetchKlines, SOURCE_YAHOO } from './market.js';
import { readSignals, writeSignals } from './storage.js';

export { technicalVote } from './indicators.js';

export const EVAL_HORIZONS = {
  '15m': { candles: 16, label: '4 horas' },
  '1h': { candles: 24, label: '1 día' },
  '4h': { candles: 12, label: '2 días' },
  '1d': { candles: 7, label: '7 días' },
};

export const TIMEFRAME_MS = {
  '15m': 15 * 60 * 1000,
  '1h': 60 * 60 * 1000,
  '4h': 4 * 60 * 60 * 1000,
  '1d': 24 * 60 * 60 * 1000,
};

export const BACKTEST_RULE_TEXT = 'Regla técnica actualizada. Cripto: 15m compra si tendencia mayor alcista y retroceso ≥ 0,5 ATR; venta si tendencia mayor bajista, RSI(14) > 60 y cierre bajo la EMA200. 1h venta si tendencia mayor bajista y RSI(14) > 60; compra si tendencia EMA 20/50/200 alcista, tendencia mayor alcista, retroceso ≥ 0,25 ATR y RSI mayor ≤ 70. 4h venta si tendencia mayor bajista, ADX mayor ≥ 25, RSI mayor ≥ 30 y ADX(14) cae en 5 velas; compra si tendencia EMA alcista, tendencia mayor alcista, retroceso ≥ 0,25 ATR y RSI mayor ≤ 70. 1d regla general: tendencia EMA estricta, ADX(14) ≥ 30, retroceso ≥ 0,25 ATR y temporalidad mayor alineada. Acciones, fondos e índices: 1d compra si tendencia mayor alcista y rentabilidad de 5 velas < 0; venta si RSI(14) ≥ 70 y cierre bajo la EMA200. 4h compra si tendencia mayor alcista y ADX(14) sube más de 6 puntos en 5 velas; venta si tendencia mayor bajista y ADX(14) cae más de 2 puntos en 5 velas. 15m compra si tendencia mayor alcista y retroceso ≥ 1 ATR; venta si pila EMA bajista, tendencia mayor bajista y retroceso ≥ 0,25 ATR. 1h sin señales por falta de fiabilidad. Acierto = el cierre N velas después se movió en la dirección de la señal. Sin comisiones ni deslizamiento.';

const MIN_BACKTEST_CANDLES = 230;
const BACKTEST_START_INDEX = 200;
const MAX_SIGNALS = 200;

function round1(value) {
  return Math.round(value * 10) / 10;
}

function rateOf(wins, total) {
  return total > 0 ? round1((wins / total) * 100) : null;
}

/**
 * Backtest puro. Recibe velas cerradas y evalúa la regla técnica en cada vela.
 * Una operación entra al cierre de la vela i y se compara con el cierre de i + horizonte.
 */
export function evaluateBacktest(candles, { timeframe = '1h', horizonCandles, higherCandles, profile = 'crypto' } = {}) {
  const horizon = Number.isInteger(horizonCandles) && horizonCandles > 0
    ? horizonCandles
    : (EVAL_HORIZONS[timeframe]?.candles || 24);
  const list = Array.isArray(candles) ? candles : [];
  const first = list[0] || null;
  const last = list[list.length - 1] || null;
  const empty = {
    winRate: null,
    wins: 0,
    losses: 0,
    trades: 0,
    buy: { trades: 0, wins: 0, winRate: null },
    sell: { trades: 0, wins: 0, winRate: null },
    neutralSignals: 0,
    candlesEvaluated: 0,
    candlesTotal: list.length,
    horizonCandles: horizon,
    periodStart: first ? first.time : null,
    periodEnd: last ? (last.closeTime || last.time) : null,
  };

  if (list.length < BACKTEST_START_INDEX + 5 + horizon) return empty;

  const closes = list.map((candle) => candle.close);
  const ema20 = emaSeries(closes, 20);
  const ema50 = emaSeries(closes, 50);
  const ema200 = emaSeries(closes, 200);
  const adxValues = adxSeries(list, 14);
  const atrValues = atrSeries(list, 14);
  const rsiValues = rsiSeries(closes, 14);

  // Alinea la temporalidad mayor usando solo velas ya cerradas en cada vela base.
  const higherList = Array.isArray(higherCandles) ? higherCandles : [];
  const higherTrendAt = new Array(list.length).fill(null);
  const higherRsiAt = new Array(list.length).fill(null);
  const higherAdxAt = new Array(list.length).fill(null);
  if (higherList.length >= 200) {
    const hCloses = higherList.map((candle) => candle.close);
    const hEma20 = emaSeries(hCloses, 20);
    const hEma50 = emaSeries(hCloses, 50);
    const hEma200 = emaSeries(hCloses, 200);
    const hRsi = rsiSeries(hCloses, 14);
    const hAdx = adxSeries(higherList, 14);
    const hTrend = hCloses.map((close, index) => trendFromEma(close, hEma20[index], hEma50[index], hEma200[index]).label);
    let h = -1;
    for (let i = 0; i < list.length; i += 1) {
      const baseCloseTime = list[i].closeTime || list[i].time;
      while (h + 1 < higherList.length && (higherList[h + 1].closeTime || higherList[h + 1].time) <= baseCloseTime) {
        h += 1;
      }
      if (h < 0) continue;
      const label = hTrend[h];
      if ((label === 'Alcista' || label === 'Bajista') && Number.isFinite(hRsi[h])) {
        higherTrendAt[i] = label;
        higherRsiAt[i] = hRsi[h];
        higherAdxAt[i] = Number.isFinite(hAdx[h]) ? hAdx[h] : null;
      }
    }
  }

  let wins = 0;
  let losses = 0;
  let trades = 0;
  let buyTrades = 0;
  let buyWins = 0;
  let sellTrades = 0;
  let sellWins = 0;
  let neutralSignals = 0;
  let evaluated = 0;

  const lastIndex = list.length - 1 - horizon;
  for (let i = BACKTEST_START_INDEX; i <= lastIndex; i += 1) {
    const price = closes[i];
    if (!(price > 0)) continue;
    evaluated += 1;

    const candle = list[i];
    const rangePos = candle.high > candle.low ? (price - candle.low) / (candle.high - candle.low) : 0.5;
    const adxChange5 = i >= 5 && Number.isFinite(adxValues[i]) && Number.isFinite(adxValues[i - 5])
      ? adxValues[i] - adxValues[i - 5]
      : null;
    const signal = technicalVote({
      price,
      ema20: ema20[i],
      ema50: ema50[i],
      ema200: ema200[i],
      adx: adxValues[i],
      atr: atrValues[i],
      higherTrend: higherTrendAt[i],
      higherRsi: higherRsiAt[i],
      higherAdx: higherAdxAt[i],
      rsi14: rsiValues[i],
      rangePos,
      adxChange5,
      ret5: i >= 5 ? (price / closes[i - 5] - 1) * 100 : null,
      prevClose: i > 0 ? closes[i - 1] : null,
      lastClose: price,
      profile,
      timeframe,
    });
    if (signal === 'ESPERAR') {
      neutralSignals += 1;
      continue;
    }

    const exit = closes[i + horizon];
    const win = signal === 'COMPRAR' ? exit > price : exit < price;
    trades += 1;
    if (win) wins += 1;
    else losses += 1;

    if (signal === 'COMPRAR') {
      buyTrades += 1;
      if (win) buyWins += 1;
    } else {
      sellTrades += 1;
      if (win) sellWins += 1;
    }
  }

  return {
    winRate: rateOf(wins, trades),
    wins,
    losses,
    trades,
    buy: { trades: buyTrades, wins: buyWins, winRate: rateOf(buyWins, buyTrades) },
    sell: { trades: sellTrades, wins: sellWins, winRate: rateOf(sellWins, sellTrades) },
    neutralSignals,
    candlesEvaluated: evaluated,
    candlesTotal: list.length,
    horizonCandles: horizon,
    periodStart: list[BACKTEST_START_INDEX].time,
    periodEnd: list[list.length - 1].closeTime || list[list.length - 1].time,
  };
}

/**
 * Descarga velas históricas del activo (Binance o Yahoo Finance) y ejecuta el backtest.
 */
export async function runBacktest(inputSymbol, timeframe = '1h', { fetchImpl, limit = 1000, bases, timeoutMs } = {}) {
  if (!TIMEFRAMES.includes(timeframe) || !EVAL_HORIZONS[timeframe]) {
    throw new MarketError('La temporalidad seleccionada no es válida.', 'INVALID_TIMEFRAME');
  }
  const higherTimeframe = HIGHER_TIMEFRAMES[timeframe];
  const [data, higherData] = await Promise.all([
    fetchKlines(inputSymbol, timeframe, { fetchImpl, limit, bases, timeoutMs }),
    fetchKlines(inputSymbol, higherTimeframe, { fetchImpl, limit: 1000, bases, timeoutMs }),
  ]);
  // La última vela puede estar abierta: solo se usan velas cerradas.
  const closed = data.candles.slice(0, -1);
  const higherClosed = higherData.candles.slice(0, -1);
  if (closed.length < MIN_BACKTEST_CANDLES) {
    throw new MarketError(
      `${data.source} solo devolvió ${closed.length} velas cerradas para ${data.pair}. Prueba otro activo o temporalidad.`,
      'INSUFFICIENT_DATA',
    );
  }
  const profile = data.source === SOURCE_YAHOO ? 'equity' : 'crypto';
  const metrics = evaluateBacktest(closed, { timeframe, higherCandles: higherClosed, profile });
  return {
    ...metrics,
    symbol: data.symbol,
    pair: data.pair,
    timeframe,
    profile,
    higherTimeframe,
    horizonLabel: EVAL_HORIZONS[timeframe].label,
    totalCandles: closed.length,
    higherCandles: higherClosed.length,
    source: data.source,
  };
}

/* ------------------------------------------------------------------ */
/* Registro de señales reales de la IA                                 */
/* ------------------------------------------------------------------ */

export function buildSignalRecord(result, { now = Date.now() } = {}) {
  const analysis = result?.analysis;
  const signal = analysis?.signal;
  if (!['COMPRAR', 'VENDER'].includes(signal)) return null;
  const timeframe = result?.timeframe;
  const horizon = EVAL_HORIZONS[timeframe];
  if (!horizon) return null;
  const entryPrice = Number(result?.price);
  if (!(entryPrice > 0) || !Number.isFinite(entryPrice)) return null;
  if (!result?.symbol) return null;

  const analyzedAt = Number.isFinite(Number(result.analyzedAt)) ? Number(result.analyzedAt) : now;
  const dueAt = analyzedAt + horizon.candles * TIMEFRAME_MS[timeframe];
  return {
    id: `${result.symbol}|${timeframe}|${analyzedAt}`,
    symbol: result.symbol,
    pair: result.pair || result.symbol,
    timeframe,
    signal,
    confidence: Number.isFinite(Number(analysis.confidence)) ? Math.round(Number(analysis.confidence)) : 0,
    entryPrice,
    createdAt: analyzedAt,
    dueAt,
    horizonCandles: horizon.candles,
    horizonLabel: horizon.label,
    provider: {
      kind: result.provider?.kind || '',
      model: result.provider?.model || '',
    },
    status: 'pendiente',
    exitPrice: null,
    resolvedAt: null,
    changePct: null,
  };
}

function isValidRecord(record) {
  return Boolean(record)
    && typeof record === 'object'
    && typeof record.id === 'string'
    && typeof record.symbol === 'string'
    && typeof record.timeframe === 'string'
    && ['COMPRAR', 'VENDER'].includes(record.signal)
    && Number.isFinite(Number(record.createdAt))
    && Number.isFinite(Number(record.dueAt))
    && Number(record.entryPrice) > 0
    && ['pendiente', 'acierto', 'fallo', 'descartada'].includes(record.status);
}

/**
 * Guarda una señal COMPRAR/VENDER de la IA. Evita duplicar señales pendientes
 * del mismo activo y temporalidad.
 */
export async function registerSignal(result, { read = readSignals, write = writeSignals, now = Date.now() } = {}) {
  const record = buildSignalRecord(result, { now });
  if (!record) return null;

  const stored = await read();
  const records = (Array.isArray(stored) ? stored : []).filter(isValidRecord);
  const pendingSame = records.some((item) => (
    item.status === 'pendiente' && item.symbol === record.symbol && item.timeframe === record.timeframe
  ));
  const veryRecent = records.some((item) => (
    item.symbol === record.symbol
    && item.timeframe === record.timeframe
    && Math.abs(Number(item.createdAt) - record.createdAt) < 60000
  ));
  if (pendingSame || veryRecent) return null;

  records.unshift(record);
  await write(records.slice(0, MAX_SIGNALS));
  return record;
}

/**
 * Resuelve las señales pendientes cuyo horizonte ya venció usando velas de su
 * fuente de datos (Binance o Yahoo Finance). Un acierto es un movimiento del
 * precio en la dirección de la señal.
 */
export async function resolvePendingSignals({
  now = Date.now(),
  fetchKlinesImpl = fetchKlines,
  read = readSignals,
  write = writeSignals,
  maxChecks = 12,
} = {}) {
  const stored = await read();
  const records = (Array.isArray(stored) ? stored : []).filter(isValidRecord).map((item) => ({ ...item }));
  let changed = false;
  let checks = 0;

  for (const record of records) {
    if (record.status !== 'pendiente') continue;
    if (now < Number(record.dueAt)) continue;
    if (checks >= maxChecks) break;
    checks += 1;

    try {
      const raw = await fetchKlinesImpl(record.symbol, record.timeframe, {
        startTime: Number(record.createdAt),
        limit: Math.min(1000, (Number(record.horizonCandles) || 24) + 3),
      });
      const candles = Array.isArray(raw) ? raw : (Array.isArray(raw?.candles) ? raw.candles : []);
      const target = candles.find((candle) => (
        Number.isFinite(candle?.closeTime)
        && candle.closeTime >= Number(record.dueAt)
        && Number(candle.close) > 0
      ));
      if (!target) continue;

      const entry = Number(record.entryPrice);
      const exit = Number(target.close);
      const win = record.signal === 'COMPRAR' ? exit > entry : exit < entry;
      record.exitPrice = exit;
      record.resolvedAt = target.closeTime;
      record.changePct = Math.round(((exit - entry) / entry) * 10000) / 100;
      record.status = win ? 'acierto' : 'fallo';
      changed = true;
    } catch (error) {
      if (error instanceof MarketError && error.code === 'INVALID_SYMBOL') {
        record.status = 'descartada';
        record.resolvedAt = now;
        changed = true;
      }
      // Errores de red o límites: la señal sigue pendiente para el próximo intento.
    }
  }

  if (changed) await write(records);
  return records;
}

export function summarizeSignalLog(records) {
  const list = (Array.isArray(records) ? records : []).filter(isValidRecord);
  const resolved = list.filter((item) => item.status === 'acierto' || item.status === 'fallo');
  const wins = resolved.filter((item) => item.status === 'acierto').length;
  const losses = resolved.length - wins;
  const pending = list.filter((item) => item.status === 'pendiente').length;
  const discarded = list.filter((item) => item.status === 'descartada').length;
  const bySignal = (signal) => {
    const items = resolved.filter((item) => item.signal === signal);
    const signalWins = items.filter((item) => item.status === 'acierto').length;
    return { resolved: items.length, wins: signalWins, rate: rateOf(signalWins, items.length) };
  };
  const providerMap = new Map();
  for (const item of resolved) {
    const kind = item.provider?.kind || 'desconocido';
    const model = item.provider?.model || '';
    const key = `${kind}|${model}`;
    const entry = providerMap.get(key) || { kind, model, resolved: 0, wins: 0, losses: 0 };
    entry.resolved += 1;
    if (item.status === 'acierto') entry.wins += 1;
    else entry.losses += 1;
    providerMap.set(key, entry);
  }
  const byProvider = [...providerMap.values()]
    .map((entry) => ({ ...entry, rate: rateOf(entry.wins, entry.resolved) }))
    .sort((a, b) => (b.rate ?? 0) - (a.rate ?? 0) || b.resolved - a.resolved || a.kind.localeCompare(b.kind));

  return {
    total: list.length,
    resolved: resolved.length,
    wins,
    losses,
    pending,
    discarded,
    rate: rateOf(wins, resolved.length),
    buy: bySignal('COMPRAR'),
    sell: bySignal('VENDER'),
    byProvider,
    recent: list.slice(0, 6),
  };
}
