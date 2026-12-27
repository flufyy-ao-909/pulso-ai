import { analyzeIndicators, roundTo, technicalVote } from './indicators.js';

export const TIMEFRAMES = ['15m', '1h', '4h', '1d'];
export const HIGHER_TIMEFRAMES = { '15m': '1h', '1h': '4h', '4h': '1d', '1d': null };
export const TIME_LABELS = {
  '15m': '15 min',
  '1h': '1 hora',
  '4h': '4 horas',
  '1d': '1 día',
};

const QUOTE_ASSETS = [
  'USDT', 'USDC', 'FDUSD', 'BUSD', 'TUSD', 'USDP', 'DAI', 'USD',
  'EUR', 'TRY', 'BRL', 'ARS', 'BTC', 'ETH', 'BNB', 'SOL', 'JPY', 'GBP', 'AUD',
].sort((a, b) => b.length - a.length);

// Monedas que no se usan solas como activo base (BTC, ETH, SOL o BNB sí pueden serlo).
const QUOTE_ONLY = new Set([
  'USDT', 'USDC', 'FDUSD', 'BUSD', 'TUSD', 'USDP', 'DAI', 'USD',
  'EUR', 'TRY', 'BRL', 'ARS', 'JPY', 'GBP', 'AUD',
]);

const BINANCE_BASES = ['https://data-api.binance.vision', 'https://api.binance.com'];
const KLINE_LIMIT = 300;
const MIN_CANDLES = 80;
const CANDLE_TO_DROP = 1;

export class MarketError extends Error {
  constructor(message, code = 'MARKET_ERROR') {
    super(message);
    this.name = 'MarketError';
    this.code = code;
  }
}

export function detectQuote(symbol) {
  return QUOTE_ASSETS.find((quote) => symbol.endsWith(quote) && symbol.length > quote.length) || null;
}

/**
 * Convierte "btc", "ETH/USDT" o "SOL-USDT" en un símbolo de Binance.
 * Si falta la moneda de cotización, agrega USDT.
 */
export function normalizeSymbol(input) {
  const cleaned = String(input ?? '').trim().toUpperCase().replace(/\s+/g, '');
  if (!cleaned || !/^[A-Z0-9/_-]{2,20}$/.test(cleaned)) {
    throw new MarketError('Escribe un par válido, por ejemplo BTC, ETH o SOL/USDT.', 'INVALID_INPUT');
  }
  const compact = cleaned.replace(/[/_-]/g, '');
  if (!/^[A-Z0-9]{2,20}$/.test(compact)) {
    throw new MarketError('Escribe un par válido, por ejemplo BTC, ETH o SOL/USDT.', 'INVALID_INPUT');
  }
  if (QUOTE_ONLY.has(compact)) {
    throw new MarketError('Escribe la moneda base antes de la cotizada, por ejemplo BTC/USDT.', 'INVALID_INPUT');
  }
  return detectQuote(compact) ? compact : `${compact}USDT`;
}

export function pairParts(symbol) {
  const quote = detectQuote(symbol) || 'USDT';
  const base = symbol.length > quote.length ? symbol.slice(0, -quote.length) : symbol;
  return { base, quote, pair: `${base}/${quote}` };
}

export function priceDecimals(value) {
  const abs = Math.abs(Number(value));
  if (!Number.isFinite(abs)) return 2;
  if (abs >= 100) return 2;
  if (abs >= 1) return 4;
  if (abs >= 0.01) return 5;
  if (abs >= 0.0001) return 7;
  return 10;
}

export function roundPrice(value, referencePrice) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  return roundTo(value, priceDecimals(referencePrice));
}

async function requestJson(url, fetchImpl, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchImpl(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      cache: 'no-store',
      signal: controller.signal,
    });
    let payload = null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
    if (!response.ok) {
      const apiCode = payload?.code;
      const apiMessage = String(payload?.msg || '');
      if (response.status === 400 && (apiCode === -1121 || /invalid symbol/i.test(apiMessage))) {
        throw new MarketError('Símbolo no encontrado en Binance.', 'INVALID_SYMBOL');
      }
      if (response.status === 429) {
        throw new MarketError('Binance limitó las solicitudes temporalmente. Espera unos segundos y reintenta.', 'RATE_LIMIT');
      }
      throw new MarketError(`Binance respondió con un error (${response.status}).`, 'HTTP_ERROR');
    }
    return payload;
  } catch (error) {
    if (error instanceof MarketError) throw error;
    if (error?.name === 'AbortError') {
      throw new MarketError('Binance tardó demasiado en responder. Revisa tu conexión e inténtalo de nuevo.', 'TIMEOUT');
    }
    throw new MarketError('No se pudo conectar con Binance. Revisa tu conexión a internet.', 'NETWORK');
  } finally {
    clearTimeout(timer);
  }
}

function parseKlines(rows) {
  const candles = [];
  if (!Array.isArray(rows)) return candles;
  for (const row of rows) {
    if (!Array.isArray(row) || row.length < 6) continue;
    const time = Number(row[0]);
    const closeTime = Number(row[6]);
    const candle = {
      time,
      closeTime: Number.isFinite(closeTime) ? closeTime : time,
      open: Number(row[1]),
      high: Number(row[2]),
      low: Number(row[3]),
      close: Number(row[4]),
      volume: Number(row[5]),
    };
    const valid = [
      candle.time, candle.open, candle.high, candle.low, candle.close, candle.volume,
    ].every(Number.isFinite);
    if (valid && candle.open > 0 && candle.close > 0 && candle.high >= candle.low && candle.volume >= 0) {
      candles.push(candle);
    }
  }
  return candles;
}

function positiveNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : null;
}

/**
 * Obtiene velas y ticker 24 h de Binance y calcula los indicadores.
 */
/**
 * Descarga velas públicas de Binance. Se usa en el backtest y en la resolución
 * de las señales registradas.
 */
export async function fetchKlines(inputSymbol, timeframe = '1h', options = {}) {
  const symbol = normalizeSymbol(inputSymbol);
  if (!TIMEFRAMES.includes(timeframe)) {
    throw new MarketError('La temporalidad seleccionada no es válida.', 'INVALID_TIMEFRAME');
  }
  const fetchImpl = options.fetchImpl || fetch;
  const bases = options.bases || BINANCE_BASES;
  const timeoutMs = options.timeoutMs || 12000;
  const limitValue = Number(options.limit);
  const limit = Math.min(1000, Math.max(1, Number.isFinite(limitValue) ? Math.trunc(limitValue) : 500));
  const { pair } = pairParts(symbol);

  const params = new URLSearchParams({ symbol, interval: timeframe, limit: String(limit) });
  if (Number.isFinite(Number(options.startTime))) params.set('startTime', String(Math.trunc(Number(options.startTime))));
  if (Number.isFinite(Number(options.endTime))) params.set('endTime', String(Math.trunc(Number(options.endTime))));

  let lastError = null;
  for (const baseUrl of bases) {
    try {
      const raw = await requestJson(`${baseUrl}/api/v3/klines?${params.toString()}`, fetchImpl, timeoutMs);
      if (!Array.isArray(raw)) {
        throw new MarketError('Binance devolvió una respuesta inesperada.', 'HTTP_ERROR');
      }
      return { symbol, pair, timeframe, candles: parseKlines(raw), source: 'Binance spot' };
    } catch (error) {
      if (error instanceof MarketError) {
        if (error.code === 'INVALID_SYMBOL') {
          throw new MarketError(
            `No encontramos el par ${pair} en Binance. Prueba con BTC, ETH o SOL, o escribe el par completo.`,
            'INVALID_SYMBOL',
          );
        }
        if (error.code === 'RATE_LIMIT') throw error;
      }
      lastError = error;
    }
  }

  if (lastError instanceof MarketError) throw lastError;
  throw new MarketError('No se pudieron obtener las velas de Binance. Revisa tu conexión e inténtalo de nuevo.', 'NETWORK');
}

/**
 * Contexto de tendencia de una temporalidad mayor. Si el análisis ya es diario,
 * devuelve null. Un fallo aquí no debe impedir el análisis principal.
 */
export async function fetchHigherTimeframeContext(inputSymbol, timeframe = '1h', options = {}) {
  const higherTimeframe = HIGHER_TIMEFRAMES[timeframe];
  if (!higherTimeframe) return null;
  const fetchImpl = options.fetchImpl || fetch;
  const bases = options.bases || BINANCE_BASES;
  const timeoutMs = options.timeoutMs || 10000;
  const data = await fetchKlines(inputSymbol, higherTimeframe, { fetchImpl, bases, timeoutMs, limit: 300 });
  const closed = data.candles.slice(0, -1);
  if (closed.length < 60) return null;
  const last = closed[closed.length - 1];
  const ind = analyzeIndicators(closed, last.close);
  const r2 = (value) => (typeof value === 'number' && Number.isFinite(value) ? roundTo(value, 2) : null);
  const r1 = (value) => (typeof value === 'number' && Number.isFinite(value) ? roundTo(value, 1) : null);
  return {
    intervalo: higherTimeframe,
    tendencia_ema: ind.trend,
    precio_vs_ema200_pct: ind.ema200 ? r2(((last.close - ind.ema200) / ind.ema200) * 100) : null,
    rsi14: r1(ind.rsi14),
    adx14: r1(ind.adx14),
    cambio_30_velas_pct: r2(ind.change30Pct),
  };
}

export async function fetchMarketData(inputSymbol, timeframe = '1h', options = {}) {
  const symbol = normalizeSymbol(inputSymbol);
  if (!TIMEFRAMES.includes(timeframe)) {
    throw new MarketError('La temporalidad seleccionada no es válida.', 'INVALID_TIMEFRAME');
  }
  const fetchImpl = options.fetchImpl || fetch;
  const bases = options.bases || BINANCE_BASES;
  const timeoutMs = options.timeoutMs || 12000;
  const { pair, base, quote } = pairParts(symbol);

  let lastError = null;
  for (const baseUrl of bases) {
    try {
      const query = `symbol=${encodeURIComponent(symbol)}`;
      const [rawKlines, ticker] = await Promise.all([
        requestJson(`${baseUrl}/api/v3/klines?${query}&interval=${timeframe}&limit=${KLINE_LIMIT}`, fetchImpl, timeoutMs),
        requestJson(`${baseUrl}/api/v3/ticker/24hr?${query}`, fetchImpl, timeoutMs),
      ]);

      const candles = parseKlines(rawKlines);
      if (candles.length < MIN_CANDLES) {
        throw new MarketError('Este par tiene muy pocos datos históricos para un análisis fiable.', 'INSUFFICIENT_DATA');
      }

      const closed = candles.slice(0, -CANDLE_TO_DROP);
      const lastClosed = closed[closed.length - 1];
      const lastCandle = candles[candles.length - 1];
      const price = positiveNumber(ticker?.lastPrice) || lastCandle.close;
      const change = Number(ticker?.priceChangePercent);
      const high24h = positiveNumber(ticker?.highPrice) || Math.max(...candles.slice(-24).map((c) => c.high));
      const low24h = positiveNumber(ticker?.lowPrice) || Math.min(...candles.slice(-24).map((c) => c.low));
      const indicators = analyzeIndicators(closed, price);

      const sparkline = closed.slice(-69).map((candle) => candle.close);
      if (sparkline[sparkline.length - 1] !== price) sparkline.push(price);
      if (sparkline.length < 2) sparkline.push(price);

      return {
        symbol,
        pair,
        baseAsset: base,
        quoteAsset: quote,
        timeframe,
        price,
        change24hPct: Number.isFinite(change) ? change : 0,
        high24h,
        low24h,
        quoteVolume24h: positiveNumber(ticker?.quoteVolume) || 0,
        candles,
        lastClosedCandles: closed.slice(-12),
        sparkline,
        indicators,
        fetchedAt: Date.now(),
        closedCount: closed.length,
        source: 'Binance spot',
        _lastClosed: lastClosed,
      };
    } catch (error) {
      if (error instanceof MarketError) {
        if (error.code === 'INVALID_SYMBOL') {
          throw new MarketError(
            `No encontramos el par ${pair} en Binance. Prueba con BTC, ETH o SOL, o escribe el par completo.`,
            'INVALID_SYMBOL',
          );
        }
        if (['INSUFFICIENT_DATA', 'RATE_LIMIT'].includes(error.code)) throw error;
      }
      lastError = error;
    }
  }

  if (lastError instanceof MarketError) throw lastError;
  throw new MarketError('No se pudieron obtener los datos de Binance. Revisa tu conexión e inténtalo de nuevo.', 'NETWORK');
}

/**
 * Snapshot compacto que se envía a la IA. Sin datos personales.
 */
export function buildMarketSnapshot(market, { higherContext = null } = {}) {
  const ind = market.indicators;
  const price = market.price;
  const rp = (value) => (typeof value === 'number' && Number.isFinite(value) ? roundPrice(value, price) : null);
  const r2 = (value) => (typeof value === 'number' && Number.isFinite(value) ? roundTo(value, 2) : null);
  const r1 = (value) => (typeof value === 'number' && Number.isFinite(value) ? roundTo(value, 1) : null);

  return {
    par: market.pair,
    intervalo: market.timeframe,
    precio_actual: rp(price),
    variacion_24h_pct: r2(market.change24hPct),
    velas_cerradas: ind.closedCandles,
    maximo_24h: rp(market.high24h),
    minimo_24h: rp(market.low24h),
    voto_tecnico: technicalVote({
      price,
      ema20: ind.ema20,
      ema50: ind.ema50,
      ema200: ind.ema200,
      rsi: ind.rsi14,
      adx: ind.adx14,
    }),
    contexto_tendencia_mayor: higherContext || null,
    indicadores: {
      rsi14: r1(ind.rsi14),
      macd: {
        linea: rp(ind.macd?.line),
        senal: rp(ind.macd?.signal),
        histograma: rp(ind.macd?.histogram),
      },
      ema20: rp(ind.ema20),
      ema50: rp(ind.ema50),
      ema200: rp(ind.ema200),
      tendencia_ema: ind.trend,
      bollinger: ind.bollinger ? {
        superior: rp(ind.bollinger.upper),
        media: rp(ind.bollinger.middle),
        inferior: rp(ind.bollinger.lower),
        porcentaje_b: r1(ind.bollinger.percentB),
      } : null,
      atr14: rp(ind.atr14),
      atr_pct: r2(ind.atrPct),
      adx14: r1(ind.adx14),
      volumen_ultimo_vs_promedio20: ind.volumeRatio === null ? null : r2(ind.volumeRatio),
      soporte_50_velas: rp(ind.support),
      resistencia_50_velas: rp(ind.resistance),
      cambio_7_velas_pct: r2(ind.change7Pct),
      cambio_30_velas_pct: r2(ind.change30Pct),
    },
    ultimas_8_velas: (market.lastClosedCandles || []).slice(-8).map((candle) => ({
      apertura: rp(candle.open),
      maximo: rp(candle.high),
      minimo: rp(candle.low),
      cierre: rp(candle.close),
      volumen: r2(candle.volume),
    })),
  };
}
