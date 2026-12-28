/**
 * Indicadores técnicos puros. No dependen del DOM ni de APIs.
 */

export function roundTo(value, digits = 2) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  const factor = 10 ** digits;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

function lastFinite(series) {
  for (let i = series.length - 1; i >= 0; i -= 1) {
    if (typeof series[i] === 'number' && Number.isFinite(series[i])) return series[i];
  }
  return null;
}

function mean(values) {
  if (!values.length) return 0;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function emaSeries(values, period) {
  const out = new Array(values.length).fill(null);
  if (!Number.isInteger(period) || period < 1 || values.length < period) return out;
  const k = 2 / (period + 1);
  let seed = 0;
  for (let i = 0; i < period; i += 1) seed += values[i];
  out[period - 1] = seed / period;
  for (let i = period; i < values.length; i += 1) {
    out[i] = values[i] * k + out[i - 1] * (1 - k);
  }
  return out;
}

export function rsiSeries(values, period = 14) {
  const out = new Array(values.length).fill(null);
  if (values.length <= period) return out;

  let gain = 0;
  let loss = 0;
  for (let i = 1; i <= period; i += 1) {
    const change = values[i] - values[i - 1];
    if (change > 0) gain += change;
    else loss -= change;
  }
  let avgGain = gain / period;
  let avgLoss = loss / period;

  const rsiFrom = () => {
    if (avgLoss === 0) return avgGain === 0 ? 50 : 100;
    const rs = avgGain / avgLoss;
    return 100 - 100 / (1 + rs);
  };

  out[period] = rsiFrom();
  for (let i = period + 1; i < values.length; i += 1) {
    const change = values[i] - values[i - 1];
    const up = change > 0 ? change : 0;
    const down = change < 0 ? -change : 0;
    avgGain = (avgGain * (period - 1) + up) / period;
    avgLoss = (avgLoss * (period - 1) + down) / period;
    out[i] = rsiFrom();
  }
  return out;
}

export function macdSeries(values, fast = 12, slow = 26, signalPeriod = 9) {
  const empty = new Array(values.length).fill(null);
  if (values.length < slow + signalPeriod - 1) {
    return { macd: [...empty], signal: [...empty], histogram: [...empty] };
  }

  const fastEma = emaSeries(values, fast);
  const slowEma = emaSeries(values, slow);
  const macd = values.map((_, i) => (
    fastEma[i] !== null && slowEma[i] !== null ? fastEma[i] - slowEma[i] : null
  ));

  const firstIndex = slow - 1;
  const compact = macd.slice(firstIndex);
  const compactSignal = emaSeries(compact, signalPeriod);
  const signal = new Array(values.length).fill(null);
  compactSignal.forEach((value, index) => {
    if (value !== null) signal[firstIndex + index] = value;
  });

  const histogram = macd.map((value, i) => (
    value !== null && signal[i] !== null ? value - signal[i] : null
  ));

  return { macd, signal, histogram };
}

export function atr(candles, period = 14) {
  if (candles.length <= period) return null;
  const trueRanges = [];
  for (let i = 1; i < candles.length; i += 1) {
    const current = candles[i];
    const previous = candles[i - 1];
    trueRanges.push(Math.max(
      current.high - current.low,
      Math.abs(current.high - previous.close),
      Math.abs(current.low - previous.close),
    ));
  }
  if (trueRanges.length < period) return null;
  let value = mean(trueRanges.slice(0, period));
  for (let i = period; i < trueRanges.length; i += 1) {
    value = (value * (period - 1) + trueRanges[i]) / period;
  }
  return value;
}

export function atrSeries(candles, period = 14) {
  const n = candles.length;
  const out = new Array(n).fill(null);
  if (n <= period) return out;
  const trueRanges = [0];
  for (let i = 1; i < n; i += 1) {
    trueRanges.push(Math.max(
      candles[i].high - candles[i].low,
      Math.abs(candles[i].high - candles[i - 1].close),
      Math.abs(candles[i].low - candles[i - 1].close),
    ));
  }
  let value = mean(trueRanges.slice(1, period + 1));
  out[period] = value;
  for (let i = period + 1; i < n; i += 1) {
    value = (value * (period - 1) + trueRanges[i]) / period;
    out[i] = value;
  }
  return out;
}

export function adxSeries(candles, period = 14) {
  const n = candles.length;
  const out = new Array(n).fill(null);
  if (n < 2 * period + 1) return out;
  let trSmooth = 0;
  let plusSmooth = 0;
  let minusSmooth = 0;
  const dxValues = [];
  for (let i = 1; i < n; i += 1) {
    const upMove = candles[i].high - candles[i - 1].high;
    const downMove = candles[i - 1].low - candles[i].low;
    const plusDm = upMove > downMove && upMove > 0 ? upMove : 0;
    const minusDm = downMove > upMove && downMove > 0 ? downMove : 0;
    const tr = Math.max(
      candles[i].high - candles[i].low,
      Math.abs(candles[i].high - candles[i - 1].close),
      Math.abs(candles[i].low - candles[i - 1].close),
    );
    if (i <= period) {
      trSmooth += tr;
      plusSmooth += plusDm;
      minusSmooth += minusDm;
    } else {
      trSmooth = trSmooth - trSmooth / period + tr;
      plusSmooth = plusSmooth - plusSmooth / period + plusDm;
      minusSmooth = minusSmooth - minusSmooth / period + minusDm;
    }
    if (i >= period) {
      const plusDi = trSmooth === 0 ? 0 : (100 * plusSmooth) / trSmooth;
      const minusDi = trSmooth === 0 ? 0 : (100 * minusSmooth) / trSmooth;
      const sum = plusDi + minusDi;
      const dx = sum === 0 ? 0 : (100 * Math.abs(plusDi - minusDi)) / sum;
      dxValues.push(dx);
      if (dxValues.length === period) {
        out[i] = mean(dxValues);
      } else if (dxValues.length > period) {
        out[i] = ((out[i - 1] ?? out[i - 2]) * (period - 1) + dx) / period;
      }
    }
  }
  return out;
}

export function adx(candles, period = 14) {
  const n = candles.length;
  if (n < 2 * period + 1) return null;

  let trSmooth = 0;
  let plusSmooth = 0;
  let minusSmooth = 0;
  const dxValues = [];

  for (let i = 1; i < n; i += 1) {
    const upMove = candles[i].high - candles[i - 1].high;
    const downMove = candles[i - 1].low - candles[i].low;
    const plusDm = upMove > downMove && upMove > 0 ? upMove : 0;
    const minusDm = downMove > upMove && downMove > 0 ? downMove : 0;
    const tr = Math.max(
      candles[i].high - candles[i].low,
      Math.abs(candles[i].high - candles[i - 1].close),
      Math.abs(candles[i].low - candles[i - 1].close),
    );

    if (i <= period) {
      trSmooth += tr;
      plusSmooth += plusDm;
      minusSmooth += minusDm;
    } else {
      trSmooth = trSmooth - trSmooth / period + tr;
      plusSmooth = plusSmooth - plusSmooth / period + plusDm;
      minusSmooth = minusSmooth - minusSmooth / period + minusDm;
    }

    if (i >= period) {
      const plusDi = trSmooth === 0 ? 0 : (100 * plusSmooth) / trSmooth;
      const minusDi = trSmooth === 0 ? 0 : (100 * minusSmooth) / trSmooth;
      const sum = plusDi + minusDi;
      dxValues.push(sum === 0 ? 0 : (100 * Math.abs(plusDi - minusDi)) / sum);
    }
  }

  if (dxValues.length < period) return null;
  let value = mean(dxValues.slice(0, period));
  for (let i = period; i < dxValues.length; i += 1) {
    value = (value * (period - 1) + dxValues[i]) / period;
  }
  return value;
}

export function bollinger(values, period = 20, multiplier = 2) {
  if (values.length < period) return null;
  const window = values.slice(-period);
  const middle = mean(window);
  const variance = window.reduce((sum, value) => sum + (value - middle) ** 2, 0) / period;
  const deviation = Math.sqrt(variance);
  const upper = middle + multiplier * deviation;
  const lower = middle - multiplier * deviation;
  const last = values[values.length - 1];
  const percentB = upper === lower ? 50 : ((last - lower) / (upper - lower)) * 100;
  return { upper, middle, lower, percentB, widthPct: middle === 0 ? 0 : ((upper - lower) / middle) * 100 };
}

export function trendFromEma(price, ema20, ema50, ema200) {
  if (![price, ema20, ema50, ema200].every((value) => typeof value === 'number' && Number.isFinite(value))) {
    return { label: 'Sin datos', tone: 'neutral' };
  }
  let score = 0;
  if (ema20 > ema50) score += 1;
  else if (ema20 < ema50) score -= 1;
  if (ema50 > ema200) score += 1;
  else if (ema50 < ema200) score -= 1;
  if (price > ema200) score += 1;
  else if (price < ema200) score -= 1;

  if (score >= 2) return { label: 'Alcista', tone: 'positive' };
  if (score <= -2) return { label: 'Bajista', tone: 'negative' };
  return { label: 'Mixta', tone: 'neutral' };
}

/**
 * Voto técnico determinista. Regla general (cripto y 15m): retroceso de al
 * menos 0,25 ATR dentro de una tendencia EMA estricta y fuerte (ADX >= 30),
 * alineada con la temporalidad mayor y con su RSI fuera de extremos.
 * Perfil de acciones, fondos e índices (Yahoo Finance): compras selectivas en
 * retrocesos profundos con confirmación de la vela y ADX de la mayor fuerte;
 * en 1d añade venta por RSI(14) >= 70 bajo la EMA200; en 4h y 1h no emite
 * ventas. Devuelve COMPRAR, VENDER o ESPERAR.
 */
export function technicalVote({
  price,
  ema20,
  ema50,
  ema200,
  adx,
  atr,
  higherTrend = null,
  higherRsi = null,
  higherAdx = null,
  rsi14 = null,
  rangePos = null,
  adxChange5 = null,
  ret5 = null,
  prevClose = null,
  lastClose = null,
  profile = 'crypto',
  timeframe = null,
} = {}) {
  const numbers = [price, ema20, ema50, ema200, adx, atr, higherRsi];
  if (!numbers.every((value) => typeof value === 'number' && Number.isFinite(value))) return 'ESPERAR';
  if (!(price > 0) || !(atr > 0) || adx < 30) return 'ESPERAR';
  if (higherTrend !== 'Alcista' && higherTrend !== 'Bajista') return 'ESPERAR';

  if (profile === 'equity') {
    const close = typeof lastClose === 'number' && Number.isFinite(lastClose) && lastClose > 0 ? lastClose : price;
    const extension = (close - ema20) / atr;
    const bearStack = ema20 < ema50 && ema50 < ema200;

    if (timeframe === '1d') {
      if (higherTrend === 'Alcista' && typeof ret5 === 'number' && Number.isFinite(ret5) && ret5 < 0 && (typeof higherRsi !== 'number' || !Number.isFinite(higherRsi) || higherRsi <= 70)) return 'COMPRAR';
      if (typeof rsi14 === 'number' && Number.isFinite(rsi14) && rsi14 >= 70 && close < ema200) return 'VENDER';
      return 'ESPERAR';
    }
    if (timeframe === '4h') {
      if (higherTrend === 'Alcista' && typeof adxChange5 === 'number' && Number.isFinite(adxChange5) && adxChange5 > 6) return 'COMPRAR';
      if (higherTrend === 'Bajista' && typeof adxChange5 === 'number' && Number.isFinite(adxChange5) && adxChange5 < -2) return 'VENDER';
      return 'ESPERAR';
    }
    if (timeframe === '1h') {
      return 'ESPERAR';
    }
    if (timeframe === '15m') {
      if (higherTrend === 'Alcista' && extension <= -1.0) return 'COMPRAR';
      if (bearStack && higherTrend === 'Bajista' && extension >= 0.25) return 'VENDER';
      return 'ESPERAR';
    }
  }

  if (profile === 'crypto') {
    const extension = (price - ema20) / atr;
    const bullStack = ema20 > ema50 && ema50 > ema200;
    const bearStack = ema20 < ema50 && ema50 < ema200;

    if (timeframe === '15m') {
      if (higherTrend === 'Alcista' && extension <= -0.5) return 'COMPRAR';
      if (higherTrend === 'Bajista' && typeof rsi14 === 'number' && Number.isFinite(rsi14) && rsi14 > 60 && price < ema200) return 'VENDER';
      return 'ESPERAR';
    }
    if (timeframe === '1h') {
      if (higherTrend === 'Bajista' && typeof rsi14 === 'number' && Number.isFinite(rsi14) && rsi14 > 60) return 'VENDER';
      if (bullStack && higherTrend === 'Alcista' && extension <= -0.25 && higherRsi <= 70) return 'COMPRAR';
      return 'ESPERAR';
    }
    if (timeframe === '4h') {
      if (higherTrend === 'Bajista' && typeof higherAdx === 'number' && Number.isFinite(higherAdx) && higherAdx >= 25
        && typeof higherRsi === 'number' && Number.isFinite(higherRsi) && higherRsi >= 30
        && typeof adxChange5 === 'number' && Number.isFinite(adxChange5) && adxChange5 < 0) return 'VENDER';
      if (bullStack && higherTrend === 'Alcista' && extension <= -0.25 && higherRsi <= 70) return 'COMPRAR';
      return 'ESPERAR';
    }
  }

  // Legacy rule (cripto 1d and fallback)
  const extension = (price - ema20) / atr;
  if (higherTrend === 'Alcista') {
    return ema20 > ema50 && ema50 > ema200 && extension <= -0.25 && higherRsi <= 70 ? 'COMPRAR' : 'ESPERAR';
  }
  return ema20 < ema50 && ema50 < ema200 && extension >= 0.25 && higherRsi >= 30 ? 'VENDER' : 'ESPERAR';
}

function changePct(values, lookback) {
  if (values.length <= lookback) return null;
  const from = values[values.length - 1 - lookback];
  const to = values[values.length - 1];
  if (!(from > 0)) return null;
  return (to / from - 1) * 100;
}

/**
 * Calcula todos los indicadores con velas cerradas.
 * @param {Array<{open:number,high:number,low:number,close:number,volume:number}>} candles
 * @param {number} currentPrice
 */
export function analyzeIndicators(candles, currentPrice) {
  const empty = {
    closedCandles: candles.length,
    rsi14: null,
    macd: { line: null, signal: null, histogram: null },
    ema20: null,
    ema50: null,
    ema200: null,
    trend: 'Sin datos',
    trendTone: 'neutral',
    bollinger: null,
    atr14: null,
    atrPct: null,
    adx14: null,
    adxChange5: null,
    rangePos: null,
    change5Pct: null,
    prevClose: null,
    volumeRatio: null,
    support: null,
    resistance: null,
    change7Pct: null,
    change30Pct: null,
    lastClose: null,
  };
  if (!Array.isArray(candles) || candles.length === 0) return empty;

  const closes = candles.map((candle) => candle.close);
  const price = Number.isFinite(currentPrice) && currentPrice > 0 ? currentPrice : closes[closes.length - 1];

  const ema20 = lastFinite(emaSeries(closes, 20));
  const ema50 = lastFinite(emaSeries(closes, 50));
  const ema200 = lastFinite(emaSeries(closes, 200));
  const rsi14 = lastFinite(rsiSeries(closes, 14));
  const macd = macdSeries(closes);
  const bb = bollinger(closes, 20, 2);
  const atr14 = atr(candles, 14);
  const adxValues = adxSeries(candles, 14);
  const adx14 = lastFinite(adxValues);
  const lastIndex = candles.length - 1;
  const lastCandle = candles[lastIndex];
  const adxChange5 = lastIndex >= 5 && Number.isFinite(adxValues[lastIndex]) && Number.isFinite(adxValues[lastIndex - 5])
    ? adxValues[lastIndex] - adxValues[lastIndex - 5]
    : null;
  const rangePos = lastCandle.high > lastCandle.low
    ? (lastCandle.close - lastCandle.low) / (lastCandle.high - lastCandle.low)
    : 0.5;
  const prevClose = closes.length >= 2 ? closes[closes.length - 2] : null;
  const trend = trendFromEma(price, ema20, ema50, ema200);

  let volumeRatio = null;
  if (candles.length >= 22) {
    const baseline = mean(candles.slice(-21, -1).map((candle) => candle.volume));
    if (baseline > 0) volumeRatio = candles[candles.length - 1].volume / baseline;
  }

  const recent = candles.slice(-50);
  const support = Math.min(...recent.map((candle) => candle.low));
  const resistance = Math.max(...recent.map((candle) => candle.high));

  return {
    closedCandles: candles.length,
    rsi14,
    macd: {
      line: lastFinite(macd.macd),
      signal: lastFinite(macd.signal),
      histogram: lastFinite(macd.histogram),
    },
    ema20,
    ema50,
    ema200,
    trend: trend.label,
    trendTone: trend.tone,
    bollinger: bb,
    atr14,
    atrPct: atr14 !== null && price > 0 ? (atr14 / price) * 100 : null,
    adx14,
    adxChange5,
    rangePos,
    change5Pct: changePct(closes, 5),
    prevClose,
    volumeRatio,
    support,
    resistance,
    change7Pct: changePct(closes, 7),
    change30Pct: changePct(closes, 30),
    lastClose: closes[closes.length - 1],
  };
}

/**
 * Resumen corto de indicadores para las tarjetas de la interfaz.
 */
export function summarizeIndicators(indicators) {
  const rsiValue = indicators?.rsi14;
  let rsiZone = 'Sin datos';
  let rsiTone = 'neutral';
  if (Number.isFinite(rsiValue)) {
    if (rsiValue >= 70) {
      rsiZone = 'Sobrecompra';
      rsiTone = 'warn';
    } else if (rsiValue <= 30) {
      rsiZone = 'Sobreventa';
      rsiTone = 'warn';
    } else {
      rsiZone = 'Neutral';
    }
  }

  const histogram = indicators?.macd?.histogram;
  let macdBias = 'Sin datos';
  let macdTone = 'neutral';
  if (Number.isFinite(histogram)) {
    if (histogram > 0) {
      macdBias = 'Alcista';
      macdTone = 'positive';
    } else if (histogram < 0) {
      macdBias = 'Bajista';
      macdTone = 'negative';
    } else {
      macdBias = 'Plano';
    }
  }

  const adxValue = indicators?.adx14;
  let adxLabel = 'Sin datos';
  let adxTone = 'neutral';
  if (Number.isFinite(adxValue)) {
    if (adxValue >= 25) {
      adxLabel = 'Fuerte';
      adxTone = 'info';
    } else {
      adxLabel = 'Débil';
    }
  }

  return {
    rsi: { value: rsiValue ?? null, zone: rsiZone, tone: rsiTone },
    macd: { value: histogram ?? null, bias: macdBias, tone: macdTone },
    trend: {
      label: indicators?.trend || 'Sin datos',
      tone: indicators?.trendTone || 'neutral',
      ema20: indicators?.ema20 ?? null,
      ema50: indicators?.ema50 ?? null,
      ema200: indicators?.ema200 ?? null,
    },
    adx: { value: adxValue ?? null, label: adxLabel, tone: adxTone },
  };
}
