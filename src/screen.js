/**
 * Captura de la pestaña visible y preparación de la imagen para la IA.
 */

export class ScreenError extends Error {
  constructor(message, code = 'SCREEN_ERROR') {
    super(message);
    this.name = 'ScreenError';
    this.code = code;
  }
}

const DATA_URL_RE = /^data:(image\/[a-z0-9.+-]+);base64,([\s\S]+)$/i;

export function parseImageDataUrl(dataUrl) {
  if (typeof dataUrl !== 'string') {
    throw new ScreenError('La captura de pantalla no es válida.', 'SCREEN_CAPTURE');
  }
  const match = DATA_URL_RE.exec(dataUrl.trim());
  if (!match) {
    throw new ScreenError('La captura de pantalla no es válida.', 'SCREEN_CAPTURE');
  }
  return {
    mimeType: match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase(),
    base64: match[2].replace(/\s+/g, ''),
  };
}

export function dataUrlToBlob(dataUrl) {
  const { mimeType, base64 } = parseImageDataUrl(dataUrl);
  let binary;
  try {
    binary = atob(base64);
  } catch {
    throw new ScreenError('La captura de pantalla no es válida.', 'SCREEN_CAPTURE');
  }
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: mimeType });
}

async function downscaleInBrowser(dataUrl, originalBlob, originalMime, options) {
  const {
    maxSide = 1920,
    quality = 0.84,
    maxBytesBeforeRecompress = 900000,
  } = options;

  if (typeof document === 'undefined' || typeof createImageBitmap !== 'function') {
    return null;
  }

  let bitmap = null;
  try {
    bitmap = await createImageBitmap(originalBlob);
    const longest = Math.max(bitmap.width, bitmap.height);
    const needsResize = longest > maxSide;
    const needsRecompress = originalBlob.size > maxBytesBeforeRecompress;
    if (!needsResize && !needsRecompress) {
      return {
        dataUrl,
        blob: originalBlob,
        base64: parseImageDataUrl(dataUrl).base64,
        mimeType: originalMime,
        width: bitmap.width,
        height: bitmap.height,
      };
    }

    const scale = Math.min(1, maxSide / longest);
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) return null;
    context.drawImage(bitmap, 0, 0, width, height);
    const outUrl = canvas.toDataURL('image/jpeg', quality);
    const outBlob = dataUrlToBlob(outUrl);
    const originalBase64 = parseImageDataUrl(dataUrl).base64;

    if (!needsResize && outBlob.size >= originalBlob.size) {
      return {
        dataUrl,
        blob: originalBlob,
        base64: originalBase64,
        mimeType: originalMime,
        width: bitmap.width,
        height: bitmap.height,
      };
    }

    return {
      dataUrl: outUrl,
      blob: outBlob,
      base64: parseImageDataUrl(outUrl).base64,
      mimeType: 'image/jpeg',
      width,
      height,
    };
  } catch {
    return null;
  } finally {
    try {
      if (bitmap?.close) bitmap.close();
    } catch {
      // El bitmap ya estaba cerrado.
    }
  }
}

/**
 * Devuelve una versión lista para la IA: data URL para mostrar, Blob para la IA
 * local y base64 + MIME para Gemini. Si no hay DOM, usa la captura original.
 */
export async function optimizeScreenshot(dataUrl, options = {}) {
  const { mimeType, base64 } = parseImageDataUrl(dataUrl);
  const blob = dataUrlToBlob(dataUrl);

  const resized = await downscaleInBrowser(dataUrl, blob, mimeType, options);
  if (resized) return resized;

  return {
    dataUrl,
    blob,
    base64,
    mimeType,
    width: null,
    height: null,
  };
}

/**
 * Captura el área visible de la pestaña activa. Requiere el permiso activeTab,
 * que el navegador concede al abrir el popup desde el icono de la extensión.
 */
export async function captureVisibleTab({ tabs = globalThis.chrome?.tabs } = {}) {
  if (!tabs || typeof tabs.captureVisibleTab !== 'function') {
    throw new ScreenError('La lectura de pantalla solo funciona dentro de la extensión.', 'SCREEN_UNAVAILABLE');
  }

  try {
    let activeTab = null;
    if (typeof tabs.query === 'function') {
      try {
        const tabsFound = await tabs.query({ active: true, lastFocusedWindow: true });
        activeTab = Array.isArray(tabsFound) ? tabsFound[0] || null : null;
      } catch {
        activeTab = null;
      }
    }
    const windowId = typeof activeTab?.windowId === 'number' ? activeTab.windowId : null;
    const dataUrl = await tabs.captureVisibleTab(windowId, { format: 'jpeg', quality: 86 });
    parseImageDataUrl(dataUrl);
    return { dataUrl };
  } catch (error) {
    if (error instanceof ScreenError) throw error;
    const message = String(error?.message || error || '');
    if (/activeTab|not been invoked|has not been invoked|permission/i.test(message)) {
      throw new ScreenError(
        'El navegador no dio permiso para leer esta pestaña. Cierra el popup, pulsa el icono de Pulso AI y prueba otra vez.',
        'SCREEN_PERMISSION',
      );
    }
    if (/chrome:\/\/|edge:\/\/|cannot be captured|cannot access|restricted|screenshot/i.test(message)) {
      throw new ScreenError(
        'No se puede leer esta página del navegador. Abre una web normal con un gráfico y vuelve a intentarlo.',
        'SCREEN_RESTRICTED',
      );
    }
    throw new ScreenError('No se pudo capturar la pantalla. Inténtalo de nuevo.', 'SCREEN_CAPTURE');
  }
}
