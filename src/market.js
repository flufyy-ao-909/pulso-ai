import { analyzeIndicators, roundTo, technicalVote } from './indicators.js';

export const TIMEFRAMES = ['15m', '1h', '4h', '1d'];
export const HIGHER_TIMEFRAMES = { '15m': '1h', '1h': '4h', '4h': '1d', '1d': '1w' };
const FETCH_TIMEFRAMES = [...TIMEFRAMES, '1w'];
export const TIME_LABELS = {
  '15m': '15 min',
  '1h': '1 hora',
  '4h': '4 horas',
  '1d': '1 día',
  '1w': '1 semana',
};

export const SOURCE_BINANCE = 'Binance spot';
export const SOURCE_YAHOO = 'Yahoo Finance';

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
const YAHOO_BASES = ['https://query1.finance.yahoo.com', 'https://query2.finance.yahoo.com'];
const YAHOO_PREFIX = 'Y:';
const KLINE_LIMIT = 300;
const MIN_CANDLES = 80;
const CANDLE_TO_DROP = 1;

// Atajos para índices y fondos cotizados frecuentes. Las claves no llevan
// espacios, puntos ni símbolos: "S&P 500" y "SP500" usan la misma clave.
const YAHOO_ALIASES = {
  // Índices de EE. UU.
  SP500: '^GSPC', SPX: '^GSPC', GSPC: '^GSPC', US500: '^GSPC', INX: '^GSPC',
  NDX: '^NDX', NASDAQ: '^NDX', NASDAQ100: '^NDX', NAS100: '^NDX', US100: '^NDX',
  DJI: '^DJI', DOW: '^DJI', DOWJONES: '^DJI', US30: '^DJI',
  RUT: '^RUT', RUSSELL2000: '^RUT', US2000: '^RUT',
  VIX: '^VIX',
  // Índices de Europa y Asia
  DAX: '^GDAXI', DAX40: '^GDAXI', GDAXI: '^GDAXI',
  IBEX: '^IBEX', IBEX35: '^IBEX',
  FTSE: '^FTSE', FTSE100: '^FTSE', UK100: '^FTSE',
  N225: '^N225', NIKKEI: '^N225', NIKKEI225: '^N225', JP225: '^N225',
  CAC: '^FCHI', CAC40: '^FCHI', FCHI: '^FCHI',
  HSI: '^HSI', HANGSENG: '^HSI',
  EUROSTOXX50: '^STOXX50E', STOXX50: '^STOXX50E', SX5E: '^STOXX50E',
  // Bolsa española: Yahoo usa el sufijo .MC
  SAN: 'SAN.MC', BBVA: 'BBVA.MC', ITX: 'ITX.MC', IBE: 'IBE.MC', TEF: 'TEF.MC',
  REP: 'REP.MC', CABK: 'CABK.MC', ACS: 'ACS.MC', AENA: 'AENA.MC', AMS: 'AMS.MC',
  ENG: 'ENG.MC', FER: 'FER.MC', IAG: 'IAG.MC', MAP: 'MAP.MC', MTS: 'MTS.MC',
  NTGY: 'NTGY.MC', SAB: 'SAB.MC', ELE: 'ELE.MC', CLNX: 'CLNX.MC', COL: 'COL.MC',
  LOG: 'LOG.MC', PUIG: 'PUIG.MC', GRF: 'GRF.MC', SCYR: 'SCYR.MC', ANA: 'ANA.MC',
};

const YAHOO_INDEX_META = {
  '^GSPC': { name: 'S&P 500', currency: 'USD' },
  '^NDX': { name: 'Nasdaq 100', currency: 'USD' },
  '^DJI': { name: 'Dow Jones', currency: 'USD' },
  '^RUT': { name: 'Russell 2000', currency: 'USD' },
  '^VIX': { name: 'VIX', currency: 'USD' },
  '^GDAXI': { name: 'DAX', currency: 'EUR' },
  '^IBEX': { name: 'IBEX 35', currency: 'EUR' },
  '^FTSE': { name: 'FTSE 100', currency: 'GBP' },
  '^N225': { name: 'Nikkei 225', currency: 'JPY' },
  '^FCHI': { name: 'CAC 40', currency: 'EUR' },
  '^STOXX50E': { name: 'Euro Stoxx 50', currency: 'EUR' },
  '^HSI': { name: 'Hang Seng', currency: 'HKD' },
};

// Acciones y fondos de EE. UU. muy conocidos que se piden directo a Yahoo
// Finance para no intentar antes un par de Binance que no existe. Ninguno
// coincide con un activo base de Binance (comprobado con exchangeInfo).
const YAHOO_TICKERS = new Set([
  'NVDA', 'AAPL', 'MSFT', 'AMZN', 'GOOGL', 'GOOG', 'META', 'TSLA', 'AVGO', 'AMD',
  'NFLX', 'COST', 'ADBE', 'CRM', 'ORCL', 'INTC', 'QCOM', 'MU', 'TSM', 'ASML',
  'ARM', 'SMCI', 'PLTR', 'SNOW', 'CRWD', 'PANW', 'FTNT', 'SHOP', 'UBER', 'ABNB',
  'COIN', 'HOOD', 'SOFI', 'BABA', 'NVO', 'MSTR', 'RIOT', 'MARA', 'CLSK', 'IREN',
  'QBTS', 'RGTI', 'IONQ', 'OKLO', 'SMR', 'CEG', 'VST', 'NEE', 'DUK', 'AEP',
  'VZ', 'TMUS', 'CMCSA', 'CHTR', 'ZM', 'DOCU', 'TWLO', 'OKTA', 'DDOG', 'NET',
  'ZS', 'MDB', 'TEAM', 'WDAY', 'NOW', 'INTU', 'SAP', 'SONY', 'TM', 'HMC',
  'STLA', 'RACE', 'LVMH', 'XPEV', 'NIO', 'LI', 'JD', 'PDD', 'BIDU', 'TCEHY',
  'LULU', 'CMG', 'DPZ', 'YUM', 'MAR', 'HLT', 'BKNG', 'EXPE', 'DAL', 'UAL',
  'AAL', 'LUV', 'CCL', 'RCL', 'NCLH', 'WYNN', 'MGM', 'LVS', 'PINS', 'SNAP',
  'SPOT', 'RBLX', 'TTD', 'APP', 'DUOL', 'RDDT', 'CVNA', 'ETSY', 'EBAY', 'MELI',
  'GRAB', 'HUBS', 'VEEV', 'AXON', 'LMT', 'RTX', 'NOC', 'GD', 'LHX', 'HII',
  'MMM', 'EMR', 'ETN', 'PH', 'ITW', 'CARR', 'OTIS', 'TT', 'JCI', 'LII', 'CMI',
  'PCAR', 'ROK', 'DHR', 'MDT', 'SYK', 'BSX', 'ZBH', 'BDX', 'ISRG', 'VRTX', 'REGN',
  'BIIB', 'ILMN', 'DXCM', 'IDXX', 'ALGN', 'EW', 'HOLX', 'RMD', 'COO', 'ALC',
  'EL', 'CL', 'KMB', 'PG', 'UL', 'MO', 'PM', 'STZ', 'TAP', 'BF-B', 'KHC',
  'GIS', 'HSY', 'MDLZ', 'CAG', 'CPB', 'SJM', 'HRL', 'TSN', 'ADM', 'BG', 'MOS',
  'CF', 'DVN', 'FANG', 'EOG', 'MPC', 'PSX', 'VLO', 'HAL', 'SLB', 'BKR', 'WMB',
  'KMI', 'OKE', 'LNG', 'EXC', 'ED', 'SRE', 'PCG', 'XEL', 'WEC', 'ES', 'AWK',
  'EVRG', 'DTE', 'ETR', 'PEG', 'PPL', 'FE', 'AES', 'NRG',
  'JPM', 'BAC', 'WFC', 'GS', 'MS', 'AXP', 'PYPL', 'BLK', 'SCHW', 'BRK-B', 'BRK-A',
  'DIS', 'KO', 'PEP', 'MCD', 'NKE', 'SBUX', 'WMT', 'TGT', 'HD', 'LOW', 'XOM',
  'COP', 'OXY', 'PFE', 'MRNA', 'JNJ', 'LLY', 'UNH', 'ABBV', 'TMO', 'ABT', 'MRK',
  'AMGN', 'GILD', 'CAT', 'DE', 'BA', 'GE', 'HON', 'UPS', 'FDX', 'GM', 'RIVN', 'LCID',
  // Fondos cotizados (ETF)
  'SPY', 'QQQ', 'VOO', 'VTI', 'IVV', 'IWM', 'VEA', 'VWO', 'VGK', 'EWJ', 'EWW',
  'INDA', 'MCHI', 'FXI', 'KWEB', 'ARKK', 'XLF', 'XLK', 'XLE', 'XLV', 'XLY', 'XLP',
  'XLI', 'XLB', 'XLRE', 'XLU', 'XLC', 'SCHD', 'JEPI', 'VIG', 'VYM', 'VUG', 'VTV',
  'IJH', 'IJR', 'VGT', 'SMH', 'SOXX', 'SOXL', 'TQQQ', 'SQQQ', 'UVXY', 'TLT',
  'IEF', 'SHY', 'HYG', 'LQD', 'AGG', 'BND', 'TIP', 'GLD', 'IAU', 'SLV', 'USO',
  'UNG', 'BITO', 'IBIT', 'ETHA', 'NUGT', 'URA', 'LIT', 'ICLN', 'TAN', 'JETS',
  'XBI', 'IBB', 'VNQ', 'SCHH', 'AMLP', 'XOP', 'OIH', 'KRE', 'KBE', 'ITOT',
  'SCHB', 'SCHX', 'SPLG', 'SPYD', 'DGRO', 'NOBL', 'QUAL', 'MTUM', 'USMV', 'SPHB',
  'SPLV', 'COWZ', 'CALF', 'PAVE', 'IGV', 'XRT', 'XHB', 'ITB', 'XME', 'GDX',
  'GDXJ', 'PPLT', 'PALL', 'DBA', 'DBC', 'GSG', 'EMB', 'BKLN', 'JNK', 'SJNK',
  'VTEB', 'MINT', 'BIL', 'SHV', 'SGOV', 'USFR', 'BOXX', 'MOAT',
]);

const YAHOO_SUFFIX_CURRENCIES = {
  '.MC': 'EUR', '.DE': 'EUR', '.PA': 'EUR', '.AS': 'EUR', '.MI': 'EUR',
  '.F': 'EUR', '.VI': 'EUR', '.BR': 'EUR', '.LS': 'EUR',
  '.L': 'GBP', '.TO': 'CAD', '.HK': 'HKD', '.T': 'JPY', '.SW': 'CHF',
  '.VX': 'CHF', '.AX': 'AUD',
};

// Especificación de velas de Yahoo Finance. "4h" no existe en Yahoo: se
// construye agrupando velas de 1 hora de cada sesión de mercado.
const YAHOO_SPECS = {
  '15m': {
    interval: '15m', intraday: true, barMs: 15 * 60 * 1000,
    rangeFor: (limit) => (limit <= 500 ? '1mo' : '60d'),
  },
  '1h': {
    interval: '60m', intraday: true, barMs: 60 * 60 * 1000,
    rangeFor: (limit) => (limit <= 500 ? '6mo' : '2y'),
  },
  '4h': {
    interval: '60m', intraday: true, barMs: 60 * 60 * 1000, resample: 4,
    rangeFor: (limit) => (limit <= 500 ? '1y' : '2y'),
  },
  '1d': {
    interval: '1d', intraday: false, barMs: 24 * 60 * 60 * 1000,
    rangeFor: (limit) => (limit <= 500 ? '2y' : '5y'),
  },
  '1w': {
    interval: '1wk', intraday: false, barMs: 7 * 24 * 60 * 60 * 1000,
    rangeFor: () => '20y',
  },
};

export class MarketError extends Error {
  constructor(message, code = 'MARKET_ERROR') {
    super(message);
    this.name = 'MarketError';
    this.code = code;
  }
}

export function isYahooSymbol(symbol) {
  return typeof symbol === 'string' && symbol.startsWith(YAHOO_PREFIX);
}

export function detectQuote(symbol) {
  return QUOTE_ASSETS.find((quote) => symbol.endsWith(quote) && symbol.length > quote.length) || null;
}

function invalidInputError() {
  return new MarketError('Escribe un activo válido, por ejemplo BTC, ETH, NVDA o SP500.', 'INVALID_INPUT');
}

/**
 * Convierte la entrada del usuario en un identificador canónico:
 * - Cripto: símbolo de Binance ("BTC" → "BTCUSDT").
 * - Acciones, fondos e índices: "Y:" + ticker de Yahoo Finance
 *   ("NVDA" → "Y:NVDA", "SP500" → "Y:^GSPC").
 * - Ticker desconocido: se intenta primero Binance y, si no existe, Yahoo Finance.
 */
export function normalizeSymbol(input) {
  const cleaned = String(input ?? '').trim().toUpperCase().replace(/\s+/g, '');
  if (!cleaned || !/^[A-Z0-9/_.^&:=-]{2,22}$/.test(cleaned)) {
    throw invalidInputError();
  }
  // Identificador de Yahoo ya resuelto (se guarda en caché y en el registro de señales).
  if (isYahooSymbol(cleaned)) {
    if (!/^Y:[A-Z0-9.^=-]{1,18}$/.test(cleaned)) throw invalidInputError();
    return cleaned;
  }
  // Atajos de índices y bolsa española. "S&P 500" → clave "SP500".
  const aliasKey = cleaned.replace(/[^A-Z0-9]/g, '');
  const alias = YAHOO_ALIASES[aliasKey];
  if (alias) return `${YAHOO_PREFIX}${alias}`;
  // "NVDA/USD", "SP500/USDT", "SAN.MC/EUR": activo de Yahoo con moneda explícita.
  const slashPair = cleaned.split('/');
  if (slashPair.length === 2 && ['USD', 'USDT', 'EUR', 'GBP', 'JPY'].includes(slashPair[1])) {
    const left = slashPair[0];
    const leftAlias = YAHOO_ALIASES[left.replace(/[^A-Z0-9]/g, '')];
    if (leftAlias) return `${YAHOO_PREFIX}${leftAlias}`;
    if (YAHOO_TICKERS.has(left) || left.includes('.') || left.includes('^') || left.includes('-')) {
      return `${YAHOO_PREFIX}${left}`;
    }
  }
  const compact = cleaned.replace(/[/_-]/g, '');
  if (QUOTE_ONLY.has(compact)) {
    throw new MarketError('Escribe la moneda base antes de la cotizada, por ejemplo BTC/USDT.', 'INVALID_INPUT');
  }
  const hasCryptoQuote = Boolean(detectQuote(compact));
  if (hasCryptoQuote) {
    if (!/^[A-Z0-9]{2,20}$/.test(compact)) throw invalidInputError();
    return compact;
  }
  // Tickers de Yahoo con mercado explícito: ^GSPC, SAN.MC, BRK-B.
  if (cleaned.includes('^') || cleaned.includes('.')) {
    if (!/^[A-Z0-9.^-]{2,20}$/.test(cleaned)) throw invalidInputError();
    return `${YAHOO_PREFIX}${cleaned}`;
  }
  if (YAHOO_TICKERS.has(cleaned)) return `${YAHOO_PREFIX}${cleaned}`;
  if (!/^[A-Z0-9]{2,20}$/.test(cleaned)) throw invalidInputError();
  // Ticker simple: Binance primero (cripto); si no existe, se prueba Yahoo.
  return `${cleaned}USDT`;
}

function defaultYahooCurrency(ticker) {
  const upper = ticker.toUpperCase();
  for (const [suffix, currency] of Object.entries(YAHOO_SUFFIX_CURRENCIES)) {
    if (upper.endsWith(suffix)) return currency;
  }
  return 'USD';
}

function yahooParts(symbol, currency = null) {
  const ticker = symbol.slice(YAHOO_PREFIX.length);
  const index = YAHOO_INDEX_META[ticker];
  const quote = String(currency || index?.currency || defaultYahooCurrency(ticker) || 'USD').toUpperCase();
  if (index) return { ticker, base: index.name, quote, pair: index.name };
  return { ticker, base: ticker, quote, pair: `${ticker}/${quote}` };
}

export function pairParts(symbol) {
  if (isYahooSymbol(symbol)) {
    const { base, quote, pair } = yahooParts(symbol);
    return { base, quote, pair };
  }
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

async function requestJson(url, fetchImpl, timeoutMs, label = 'Binance') {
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
      if (label === 'Yahoo Finance') {
        if (response.status === 404) {
          throw new MarketError('Símbolo no encontrado en Yahoo Finance.', 'INVALID_SYMBOL');
        }
        if (response.status === 429) {
          throw new MarketError('Yahoo Finance limitó las solicitudes temporalmente. Espera unos segundos y reintenta.', 'RATE_LIMIT');
        }
        throw new MarketError(`Yahoo Finance respondió con un error (${response.status}).`, 'HTTP_ERROR');
      }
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
      throw new MarketError(`${label} tardó demasiado en responder. Revisa tu conexión e inténtalo de nuevo.`, 'TIMEOUT');
    }
    throw new MarketError(`No se pudo conectar con ${label}. Revisa tu conexión a internet.`, 'NETWORK');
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

function normalizeLimit(value) {
  const number = Number(value);
  return Math.min(1000, Math.max(1, Number.isFinite(number) ? Math.trunc(number) : 500));
}

/* ------------------------------------------------------------------ */
/* Yahoo Finance: acciones, fondos e índices                           */
/* ------------------------------------------------------------------ */

/**
 * Agrupa velas de 1 hora por sesión de mercado y forma bloques de 4 horas.
 * En EE. UU. una sesión normal (7 velas de 60 min) da dos velas de 4 h:
 * la primera cubre 4 horas y la segunda el resto de la sesión.
 */
function resampleSessions(candles, size = 4) {
  const out = [];
  let session = [];
  const flush = () => {
    for (let i = 0; i < session.length; i += size) {
      const chunk = session.slice(i, i + size);
      if (chunk.length < 2) continue;
      out.push({
        time: chunk[0].time,
        closeTime: chunk[chunk.length - 1].closeTime,
        open: chunk[0].open,
        high: Math.max(...chunk.map((candle) => candle.high)),
        low: Math.min(...chunk.map((candle) => candle.low)),
        close: chunk[chunk.length - 1].close,
        volume: chunk.reduce((sum, candle) => sum + candle.volume, 0),
      });
    }
    session = [];
  };
  for (const candle of candles) {
    if (session.length && candle.time - session[session.length - 1].time > 2 * 60 * 60 * 1000) {
      flush();
    }
    session.push(candle);
  }
  flush();
  return out;
}

function parseYahooChart(payload, spec) {
  const chart = payload?.chart;
  if (chart?.error) {
    const description = String(chart.error.description || '');
    if (/no data found|delisted|not found/i.test(description) || chart.error.code === 'Not Found') {
      throw new MarketError('Símbolo no encontrado en Yahoo Finance.', 'INVALID_SYMBOL');
    }
    throw new MarketError('Yahoo Finance devolvió un error.', 'HTTP_ERROR');
  }
  const result = Array.isArray(chart?.result) ? chart.result[0] : null;
  if (!result) {
    throw new MarketError('Yahoo Finance devolvió una respuesta inesperada.', 'HTTP_ERROR');
  }
  const meta = result.meta && typeof result.meta === 'object' ? result.meta : {};
  const instrumentType = String(meta.instrumentType || '').toUpperCase();
  // En acciones y fondos, Yahoo a veces añade una barra intradía vacía al
  // cierre de la sesión (volumen 0). En índices el volumen 0 es normal.
  const dropEmpty = spec.intraday && ['EQUITY', 'ETF', 'MUTUALFUND'].includes(instrumentType);
  const stamps = Array.isArray(result.timestamp) ? result.timestamp : [];
  const quote = result.indicators?.quote?.[0] || {};
  const candles = [];
  for (let i = 0; i < stamps.length; i += 1) {
    const time = Number(stamps[i]) * 1000;
    const open = Number(quote.open?.[i]);
    const high = Number(quote.high?.[i]);
    const low = Number(quote.low?.[i]);
    const close = Number(quote.close?.[i]);
    if (![time, open, high, low, close].every(Number.isFinite)) continue;
    if (!(open > 0) || !(close > 0) || high < low) continue;
    let volume = Number(quote.volume?.[i]);
    if (!Number.isFinite(volume) || volume < 0) volume = 0;
    if (dropEmpty && volume === 0) continue;
    candles.push({ time, closeTime: time + spec.barMs, open, high, low, close, volume });
  }
  candles.sort((a, b) => a.time - b.time);
  return { meta, candles: spec.resample ? resampleSessions(candles, spec.resample) : candles };
}

async function fetchYahooChart(ticker, timeframe, limit, options = {}) {
  const spec = YAHOO_SPECS[timeframe];
  if (!spec) {
    throw new MarketError('La temporalidad seleccionada no es válida.', 'INVALID_TIMEFRAME');
  }
  const fetchImpl = options.fetchImpl || fetch;
  const bases = Array.isArray(options.yahooBases) && options.yahooBases.length ? options.yahooBases : YAHOO_BASES;
  const timeoutMs = options.timeoutMs || 12000;
  const params = new URLSearchParams({
    interval: spec.interval,
    includePrePost: 'false',
    events: 'div,split',
  });
  const startTime = Number(options.startTime);
  const endTime = Number(options.endTime);
  // startTime se usa al resolver señales: pide la ventana desde la señal y
  // devuelve las primeras velas cerradas, no las últimas.
  const usePeriod = Number.isFinite(startTime) && startTime > 0;
  if (usePeriod) {
    const period1 = Math.floor((startTime - spec.barMs) / 1000);
    const period2 = Math.floor((Number.isFinite(endTime) && endTime > startTime ? endTime : Date.now()) / 1000);
    params.set('period1', String(Math.max(0, period1)));
    params.set('period2', String(period2));
  } else {
    params.set('range', spec.rangeFor(limit));
  }

  let lastError = null;
  for (const baseUrl of bases) {
    try {
      const payload = await requestJson(
        `${baseUrl}/v8/finance/chart/${encodeURIComponent(ticker)}?${params.toString()}`,
        fetchImpl,
        timeoutMs,
        'Yahoo Finance',
      );
      const { meta, candles } = parseYahooChart(payload, spec);
      if (usePeriod) {
        return { meta, candles: candles.filter((candle) => candle.closeTime > startTime).slice(0, limit) };
      }
      return { meta, candles: candles.slice(-limit) };
    } catch (error) {
      if (error instanceof MarketError) {
        if (error.code === 'INVALID_SYMBOL' || error.code === 'RATE_LIMIT') throw error;
      }
      lastError = error;
    }
  }
  if (lastError instanceof MarketError) throw lastError;
  throw new MarketError('No se pudieron obtener los datos de Yahoo Finance. Revisa tu conexión e inténtalo de nuevo.', 'NETWORK');
}

async function fetchYahooKlines(yahooSymbol, timeframe, options = {}) {
  const ticker = yahooSymbol.slice(YAHOO_PREFIX.length);
  const limit = normalizeLimit(options.limit);
  const { meta, candles } = await fetchYahooChart(ticker, timeframe, limit, options);
  const parts = yahooParts(yahooSymbol, meta.currency);
  return {
    symbol: yahooSymbol,
    pair: parts.pair,
    baseAsset: parts.base,
    quoteAsset: parts.quote,
    timeframe,
    candles,
    source: SOURCE_YAHOO,
    meta,
  };
}

async function fetchYahooMarketData(yahooSymbol, timeframe, options = {}) {
  const ticker = yahooSymbol.slice(YAHOO_PREFIX.length);
  const { meta, candles } = await fetchYahooChart(ticker, timeframe, KLINE_LIMIT + 2, options);
  if (candles.length < MIN_CANDLES) {
    throw new MarketError('Este activo tiene muy pocos datos históricos para un análisis fiable.', 'INSUFFICIENT_DATA');
  }

  const closed = candles.slice(0, -CANDLE_TO_DROP);
  const lastClosed = closed[closed.length - 1];
  const lastCandle = candles[candles.length - 1];
  const price = positiveNumber(meta.regularMarketPrice) || lastCandle.close;

  let previousClose = positiveNumber(meta.previousClose);
  if (!(previousClose > 0)) {
    // En velas diarias Yahoo no siempre envía previousClose: se usa la vela anterior.
    const reference = (timeframe === '1d' || timeframe === '4h')
      ? candles[candles.length - 2]
      : closed[closed.length - 2];
    previousClose = positiveNumber(reference?.close);
  }
  const change = previousClose > 0 ? ((price - previousClose) / previousClose) * 100 : 0;

  const recentHighs = candles.slice(-24).map((candle) => candle.high);
  const recentLows = candles.slice(-24).map((candle) => candle.low);
  const high24h = positiveNumber(meta.regularMarketDayHigh) || Math.max(...recentHighs);
  const low24h = positiveNumber(meta.regularMarketDayLow) || Math.min(...recentLows);
  const indicators = analyzeIndicators(closed, price);

  const sparkline = closed.slice(-69).map((candle) => candle.close);
  if (sparkline[sparkline.length - 1] !== price) sparkline.push(price);
  if (sparkline.length < 2) sparkline.push(price);

  const parts = yahooParts(yahooSymbol, meta.currency);
  return {
    symbol: yahooSymbol,
    pair: parts.pair,
    baseAsset: parts.base,
    quoteAsset: parts.quote,
    name: String(meta.shortName || meta.longName || ''),
    instrumentType: String(meta.instrumentType || ''),
    timeframe,
    price,
    change24hPct: Number.isFinite(change) ? change : 0,
    high24h,
    low24h,
    quoteVolume24h: positiveNumber(meta.regularMarketVolume) || 0,
    candles,
    lastClosedCandles: closed.slice(-12),
    sparkline,
    indicators,
    fetchedAt: Date.now(),
    closedCount: closed.length,
    source: SOURCE_YAHOO,
    _lastClosed: lastClosed,
  };
}

/* ------------------------------------------------------------------ */
/* Binance: criptomonedas                                              */
/* ------------------------------------------------------------------ */

async function fetchBinanceKlines(symbol, timeframe, options = {}) {
  const fetchImpl = options.fetchImpl || fetch;
  const bases = options.bases || BINANCE_BASES;
  const timeoutMs = options.timeoutMs || 12000;
  const limit = normalizeLimit(options.limit);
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
      return { symbol, pair, baseAsset: pairParts(symbol).base, quoteAsset: pairParts(symbol).quote, timeframe, candles: parseKlines(raw), source: SOURCE_BINANCE };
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

// Tickers que ya se resolvieron como Yahoo Finance tras fallar en Binance.
const yahooResolved = new Set();

function yahooCandidateFor(symbol) {
  if (!/^[A-Z0-9]{2,10}USDT$/.test(symbol)) return null;
  const base = symbol.slice(0, -4);
  if (!base || base.length < 2) return null;
  return `${YAHOO_PREFIX}${base}`;
}

function rememberYahoo(symbol, yahooSymbol) {
  yahooResolved.add(symbol);
  return yahooSymbol;
}

function notFoundAssetError(symbol) {
  const base = symbol.replace(/USDT$/, '');
  return new MarketError(
    `No encontramos ${base} en Binance ni en Yahoo Finance. Prueba con BTC, ETH, NVDA, SPY o SP500.`,
    'INVALID_SYMBOL',
  );
}

/**
 * Descarga velas públicas. Cripto: Binance. Acciones, fondos e índices:
 * Yahoo Finance. Se usa en el análisis, el backtest y la resolución de señales.
 */
export async function fetchKlines(inputSymbol, timeframe = '1h', options = {}) {
  const symbol = normalizeSymbol(inputSymbol);
  if (!FETCH_TIMEFRAMES.includes(timeframe)) {
    throw new MarketError('La temporalidad seleccionada no es válida.', 'INVALID_TIMEFRAME');
  }
  if (isYahooSymbol(symbol)) {
    return fetchYahooKlines(symbol, timeframe, options);
  }
  if (!options.noYahooFallback && yahooResolved.has(symbol)) {
    return fetchYahooKlines(`${YAHOO_PREFIX}${symbol.slice(0, -4)}`, timeframe, options);
  }

  try {
    return await fetchBinanceKlines(symbol, timeframe, options);
  } catch (error) {
    if (error instanceof MarketError && error.code === 'INVALID_SYMBOL' && !options.noYahooFallback) {
      const candidate = yahooCandidateFor(symbol);
      if (candidate) {
        try {
          const data = await fetchYahooKlines(candidate, timeframe, options);
          rememberYahoo(symbol, candidate);
          return data;
        } catch (fallbackError) {
          if (fallbackError instanceof MarketError && fallbackError.code === 'INVALID_SYMBOL') {
            throw notFoundAssetError(symbol);
          }
          throw fallbackError;
        }
      }
    }
    throw error;
  }
}

/**
 * Contexto de tendencia de la temporalidad mayor (1h, 4h, 1d o semanal para 1d).
 * Devuelve null si no hay datos suficientes. Un fallo aquí no debe impedir el
 * análisis principal.
 */
export async function fetchHigherTimeframeContext(inputSymbol, timeframe = '1h', options = {}) {
  const higherTimeframe = HIGHER_TIMEFRAMES[timeframe];
  if (!higherTimeframe) return null;
  const fetchImpl = options.fetchImpl || fetch;
  const bases = options.bases || BINANCE_BASES;
  const timeoutMs = options.timeoutMs || 10000;
  const limit = higherTimeframe === '1w' ? 1000 : 300;
  const data = await fetchKlines(inputSymbol, higherTimeframe, {
    fetchImpl, bases, timeoutMs, limit, yahooBases: options.yahooBases, noYahooFallback: options.noYahooFallback,
  });
  const closed = data.candles.slice(0, -1);
  if (closed.length < 60) return null;
  const last = closed[closed.length - 1];
  const ind = analyzeIndicators(closed, last.close);
  if (ind.trend === 'Sin datos') return null;
  return {
    intervalo: higherTimeframe,
    tendencia_ema: ind.trend,
    rsi14: Number.isFinite(ind.rsi14) ? ind.rsi14 : null,
    adx14: Number.isFinite(ind.adx14) ? ind.adx14 : null,
  };
}

async function fetchBinanceMarketData(symbol, timeframe, options = {}) {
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
        source: SOURCE_BINANCE,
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
 * Obtiene velas, precio y ticker del activo y calcula los indicadores.
 * Cripto usa Binance; acciones, fondos e índices usan Yahoo Finance.
 */
export async function fetchMarketData(inputSymbol, timeframe = '1h', options = {}) {
  const symbol = normalizeSymbol(inputSymbol);
  if (!TIMEFRAMES.includes(timeframe)) {
    throw new MarketError('La temporalidad seleccionada no es válida.', 'INVALID_TIMEFRAME');
  }
  if (isYahooSymbol(symbol)) {
    return fetchYahooMarketData(symbol, timeframe, options);
  }
  if (!options.noYahooFallback && yahooResolved.has(symbol)) {
    return fetchYahooMarketData(`${YAHOO_PREFIX}${symbol.slice(0, -4)}`, timeframe, options);
  }

  try {
    return await fetchBinanceMarketData(symbol, timeframe, options);
  } catch (error) {
    if (error instanceof MarketError && error.code === 'INVALID_SYMBOL' && !options.noYahooFallback) {
      const candidate = yahooCandidateFor(symbol);
      if (candidate) {
        try {
          const market = await fetchYahooMarketData(candidate, timeframe, options);
          rememberYahoo(symbol, candidate);
          return market;
        } catch (fallbackError) {
          if (fallbackError instanceof MarketError && fallbackError.code === 'INVALID_SYMBOL') {
            throw notFoundAssetError(symbol);
          }
          throw fallbackError;
        }
      }
    }
    throw error;
  }
}

/**
 * Voto técnico del activo según su fuente (perfil de acciones/fondos/índices
 * para Yahoo Finance; regla general para cripto y el resto).
 */
export function technicalVoteForMarket(market, higherContext = null) {
  const ind = market.indicators || {};
  return technicalVote({
    price: market.price,
    ema20: ind.ema20,
    ema50: ind.ema50,
    ema200: ind.ema200,
    adx: ind.adx14,
    atr: ind.atr14,
    higherTrend: higherContext?.tendencia_ema ?? null,
    higherRsi: higherContext?.rsi14 ?? null,
    higherAdx: higherContext?.adx14 ?? null,
    rsi14: ind.rsi14,
    rangePos: ind.rangePos,
    adxChange5: ind.adxChange5,
    ret5: ind.change5Pct,
    prevClose: ind.prevClose,
    lastClose: ind.lastClose,
    profile: market.source === SOURCE_YAHOO ? 'equity' : 'crypto',
    timeframe: market.timeframe,
  });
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
  const r3 = (value) => (typeof value === 'number' && Number.isFinite(value) ? roundTo(value, 3) : null);
  const emaPct = (ema) => (Number.isFinite(ema) && ema > 0 ? r2(((price - ema) / ema) * 100) : null);
  const macdPct = Number.isFinite(ind.macd?.histogram) && price > 0
    ? r3((ind.macd.histogram / price) * 100)
    : null;
  const vote = technicalVoteForMarket(market, higherContext);

  return {
    par: market.pair,
    tf: market.timeframe,
    precio: rp(price),
    var24h: r2(market.change24hPct),
    voto: vote,
    mayor: higherContext ? {
      tf: higherContext.intervalo,
      tendencia: higherContext.tendencia_ema,
      rsi: r1(higherContext.rsi14),
      adx: r1(higherContext.adx14),
    } : null,
    rsi: r1(ind.rsi14),
    adx: r1(ind.adx14),
    atr_pct: r2(ind.atrPct),
    macd_hist_pct: macdPct,
    ema20_pct: emaPct(ind.ema20),
    ema50_pct: emaPct(ind.ema50),
    ema200_pct: emaPct(ind.ema200),
    vol_ratio: ind.volumeRatio === null ? null : r2(ind.volumeRatio),
    soporte: rp(ind.support),
    resistencia: rp(ind.resistance),
  };
}
