<p align="center">
  <img src="https://raw.githubusercontent.com/flufyy-ao-909/pulso-ai/main/icons/icon128.png" alt="Pulso AI" width="96" />
</p>

<p align="center">
  <a href="https://github.com/flufyy-ao-909/pulso-ai/releases/latest"><img alt="Descargar" src="https://img.shields.io/badge/APP-descargar_Pulso_AI-1f6feb?style=for-the-badge&labelColor=0d1117" /></a>
  <img alt="Chrome" src="https://img.shields.io/badge/Chrome-116+-4285F4?style=for-the-badge&logo=googlechrome&logoColor=white" />
  <img alt="Edge" src="https://img.shields.io/badge/Edge-compatible-0078D4?style=for-the-badge&logo=microsoftedge&logoColor=white" />
  <img alt="Versión" src="https://img.shields.io/github/v/release/flufyy-ao-909/pulso-ai?style=for-the-badge&label=versión" />
</p>

<h3 align="center">Señales de trading con IA, en tu navegador.</h3>

<p align="center">
  Analiza criptomonedas, acciones, fondos e índices y estima <b>comprar</b>, <b>vender</b> o <b>esperar</b>.<br />
  Lee la pantalla, vigila en vivo y mide su acierto por motor.
</p>

<p align="center">
  <b><a href="https://github.com/flufyy-ao-909/pulso-ai/releases/latest">Descargar la extensión</a></b> ·
  <a href="https://github.com/flufyy-ao-909/pulso-ai">Código</a> ·
  <a href="https://github.com/flufyy-ao-909/pulso-ai/releases">Releases</a>
</p>

> **Solo fines educativos.** Pulso AI estima probabilidades con datos históricos; no garantiza resultados ni es asesoría financiera. No ejecuta órdenes ni toca tus fondos.

## Contenido

- [Qué es Pulso AI](#qué-es-pulso-ai)
- [Instalación](#instalación)
- [Cómo se usa](#cómo-se-usa)
- [Leer pantalla](#leer-pantalla)
- [Seguimiento en vivo](#seguimiento-en-vivo)
- [Aviso de actualización](#aviso-de-actualización)
- [Aciertos](#aciertos)
- [Motores de IA](#motores-de-ia)
- [Datos y permisos](#datos-y-permisos)
- [Estructura del proyecto](#estructura-del-proyecto)
- [Desarrollo local](#desarrollo-local)
- [Problemas típicos](#problemas-típicos)
- [Historial de versiones](#historial-de-versiones)

## Qué es Pulso AI

Extensión de Chrome y Edge que analiza criptomonedas, acciones, fondos e índices con inteligencia artificial y estima cuándo **comprar**, **vender** o **esperar**. Los precios de cripto salen de la API pública de Binance y los de acciones, fondos e índices, de Yahoo Finance.

| Área | Detalle |
| --- | --- |
| Datos | Binance para cripto y Yahoo Finance para acciones, fondos e índices (por ejemplo `NVDA`, `SPY`, `SP500`, `^GSPC`, `^IBEX` o `SAN.MC`). Incluye precio, variación, volumen, 300 velas y contexto de tendencia de una temporalidad mayor (1h para 15m, 4h para 1h, 1d para 4h y semanal para 1d cuando hay historial suficiente). En acciones, fondos e índices, las velas de 4 h se construyen agrupando velas de 1 h de cada sesión de mercado |
| Indicadores | RSI(14), MACD(12, 26, 9), EMA 20/50/200, Bollinger(20, 2), ATR(14), ADX(14), volumen relativo, soporte y resistencia; todo se calcula en local |
| Señal de la IA | **COMPRAR**, **VENDER** o **ESPERAR**, con confianza estimada, resumen, motivos y riesgos. La IA recibe un snapshot compacto con el voto técnico determinista y la tendencia de la temporalidad mayor |
| Plan sugerido | Entrada, objetivo, stop loss y relación riesgo/beneficio. Se descarta si los niveles no son coherentes o si la relación riesgo/beneficio es menor que 1 |
| Gráfico | Precio y temporalidades de 15 minutos, 1 hora, 4 horas y 1 día |
| Leer pantalla | Captura la pestaña visible, detecta si hay un gráfico y lo analiza con visión. Si la pantalla no es de trading, lo indica sin forzar una señal |
| Seguimiento en vivo | Panel lateral visible mientras navegas. Mira la pestaña activa cada 15, 30 o 60 segundos y avisa en el panel, con una notificación y un sonido opcional cuando aparece COMPRAR o VENDER o cambia la señal |
| Aviso de actualización | Al abrir el popup consulta la última release pública en GitHub (como máximo una vez por hora). Si hay una versión más nueva, muestra un diálogo con descarga y pasos para recargar. El botón **Más tarde** lo oculta durante 24 horas |
| Aciertos | Porcentaje medido con un backtest histórico sobre velas del activo y un registro de las señales reales de la IA comparadas con el precio posterior. Incluye desglose por motor y modelo |
| Caché | 2 minutos para no repetir llamadas a la IA al reabrir el popup. Las capturas de pantalla nunca se guardan |

## Instalación

### Desde una release

1. Descarga `pulso-ai-v1.9.3.zip` desde la página de releases.
2. Descomprime el archivo.
3. Abre `chrome://extensions` o `edge://extensions`.
4. Activa el **modo desarrollador**.
5. Pulsa **Cargar descomprimida** y elige la carpeta descomprimida, donde está `manifest.json`.

### Desde el código

1. Clona el repositorio.
2. Abre `chrome://extensions` o `edge://extensions`.
3. Activa el **modo desarrollador**.
4. Pulsa **Cargar descomprimida** y elige la carpeta del proyecto.

## Cómo se usa

1. Abre el popup de Pulso AI.
2. Escribe un activo (`BTC`, `ETH`, `PEPE/USDT`, `NVDA`, `SPY`, `SP500`, `SAN.MC`…) o pulsa un acceso rápido. Los tickers europeos pueden necesitar el sufijo del mercado (por ejemplo `SAN.MC` o `ITX.MC`).
3. Elige la temporalidad.
4. Pulsa **Analizar con IA** para analizar el activo con su fuente de datos: Binance para cripto y Yahoo Finance para acciones, fondos e índices.

## Leer pantalla

1. Abre en la pestaña actual una web con un gráfico de trading (por ejemplo TradingView o Binance).
2. Pulsa el icono de Pulso AI para abrir el popup.
3. Pulsa **Leer pantalla**.
4. Pulso AI captura la parte visible de la pestaña, la analiza con visión y muestra la captura, la señal, el plan y los motivos. El análisis de pantalla no se guarda en la caché.

La lectura de pantalla necesita visión: la IA local en Chrome si el modelo admite imágenes o, si no, una clave de Google Gemini, Groq u OpenRouter. En Edge hace falta una de esas claves. No funciona en páginas internas del navegador (`chrome://`, `edge://`) ni en algunas páginas restringidas.

## Seguimiento en vivo

1. Abre en la pestaña actual una web con un gráfico de trading (por ejemplo TradingView o Binance).
2. Pulsa el icono de Pulso AI y después **Vigilar pantalla en vivo**. Se abre el panel lateral y el popup se cierra.
3. Elige el intervalo (15, 30 o 60 segundos) y si quieres sonido al avisar.
4. Pulsa **Iniciar seguimiento**. La primera vez el navegador pide permiso para capturar la pestaña activa; acéptalo.
5. Deja el panel lateral abierto. Pulso AI analiza la pestaña activa al momento y después repite cada intervalo. Verás la última captura, la señal, la confianza, el plan y los motivos.
6. Cuando detecta COMPRAR o VENDER por primera vez, o cuando cambia la señal o el activo, muestra un aviso destacado, envía una notificación del navegador y emite un sonido si está activado. Si la misma señal vuelve tras un ESPERAR en menos de 2 minutos, no repite el aviso.
7. Pulsa **Detener seguimiento** o cierra el panel para parar. Al cerrar el panel, se deja de capturar.

El seguimiento necesita un motor con visión (IA local disponible para imágenes o una clave de Google Gemini, Groq u OpenRouter) y consume cuota de ese motor en cada análisis. Las capturas se muestran en el panel, pero no se guardan en disco ni en la caché, y las señales del seguimiento no se registran en Aciertos porque el precio leído en la imagen no es verificable.

## Aviso de actualización

1. Cuando exista una versión nueva publicada en GitHub, al abrir el popup aparece el diálogo **Actualiza Pulso AI** con tu versión actual y la nueva.
2. Pulsa **Descargar actualización**. Se abre una pestaña nueva con la descarga del ZIP (o con la página de releases si no hay ZIP adjunto) y se muestran los pasos para recargar la extensión.
3. Pulsa **Más tarde** para ocultar el aviso durante 24 horas.

## Aciertos

El porcentaje de acierto se mide de dos formas:

- **Backtest histórico**: sobre velas del activo (Binance o Yahoo Finance) con la regla técnica por perfil. Perfil general para cripto y 15m; perfil selectivo para acciones, fondos e índices en 1d, 4h y 1h.
- **Registro de señales**: las señales reales de la IA comparadas con el precio posterior.

Incluye un desglose de efectividad por motor y modelo.

La regla técnica selectiva para acciones, fondos e índices exige ADX(14) ≥ 30 y contexto de la temporalidad mayor disponible:

- **1d**: COMPRAR si EMA20 > EMA50 > EMA200, tendencia mayor alcista, RSI mayor ≤ 70, retroceso ≥ 1 ATR, cierre en la mitad alta y ADX semanal ≥ 30. VENDER si RSI(14) ≥ 70 y cierre bajo la EMA200.
- **4h**: COMPRAR si la pila de EMA es alcista, tendencia mayor alcista, RSI mayor ≤ 70, ADX ≥ 30, retroceso ≥ 1 ATR, posición en el rango ≥ 0,5, cierre mayor que el anterior y ADX diario ≥ 25. Sin ventas.
- **1h**: COMPRAR si la pila de EMA es alcista, tendencia mayor alcista, RSI mayor ≤ 70, ADX ≥ 30, retroceso ≥ 0,25 ATR, el ADX sube más de 6 puntos en 5 velas y ADX de 4h ≥ 25. Sin ventas.
- **15m en acciones y todo cripto**: regla general.

En la validación propia con 69 activos (1d desde 2012; 4h y 1h desde 2024), el perfil de acciones para 1d, 4h y 1h obtuvo 71,0 % en desarrollo (272/383) y 73,8 % en reserva 2024–2026 (104/141), con muestras pequeñas e intervalos de confianza amplios. No garantiza el 70 % general ni resultados futuros.

## Motores de IA

| Motor | Tipo | Notas |
| --- | --- | --- |
| IA local | En tu equipo | Gemini Nano en Chrome, gratis |
| Google Gemini | En la nube | Clave API gratuita |
| Groq | En la nube | Clave gratuita; GPT-OSS 120B para texto y Qwen 3.8 para visión |
| OpenRouter | En la nube | Clave gratuita y modelos gratuitos con visión |

OpenRouter prueba varios modelos gratuitos cuando uno falla, incluido el router `openrouter/free`, pide JSON a los modelos que lo admiten y explica mejor los límites diarios y el saldo negativo. Si OpenRouter rechaza los modelos gratuitos por privacidad (error 404 de política de datos), muestra un aviso claro con el enlace a <https://openrouter.ai/settings/privacy>.

## Datos y permisos

La extensión usa estas fuentes públicas:

- `https://api.binance.com/*` y `https://data-api.binance.vision/*` para cripto.
- `https://query1.finance.yahoo.com/*` y `https://query2.finance.yahoo.com/*` para acciones, fondos e índices.
- `https://api.github.com/*` para comprobar actualizaciones.

Los motores en la nube usan sus propias APIs (`generativelanguage.googleapis.com`, `api.groq.com`, `openrouter.ai`). Las claves se guardan en el almacenamiento local del navegador.

Permisos: `storage`, `activeTab`, `sidePanel` y `notifications`, más `optional_host_permissions` para `<all_urls>` (se piden al usar leer pantalla o seguimiento en vivo).

## Estructura del proyecto

```
pulso-ai-extension/
  manifest.json
  popup.html / popup.js / popup.css
  sidepanel.html / sidepanel.js / sidepanel.css
  icons/
  src/
    indicators.js   indicadores técnicos y voto técnico por perfil
    market.js       datos de mercado y contexto de temporalidad mayor
    accuracy.js     backtest y registro de aciertos
    ai.js           llamadas a los motores de IA
    monitor.js      seguimiento en vivo
    screen.js       captura y análisis de pantalla
    storage.js      almacenamiento local
    update.js       aviso de actualización
```

## Desarrollo local

No hay paso de build: la extensión se carga descomprimida. Para validar la sintaxis de los archivos JavaScript:

```bash
node --check src/ai.js
node --check popup.js
```

Para probar cambios, recarga la extensión en `chrome://extensions` o `edge://extensions`.

## Problemas típicos

- **La extensión no carga**: revisa que la carpeta elegida contenga `manifest.json` y que el modo desarrollador esté activo.
- **No aparecen datos de un activo**: comprueba el ticker. Los tickers europeos suelen necesitar sufijo (por ejemplo `SAN.MC`).
- **Leer pantalla no funciona**: no funciona en páginas internas (`chrome://`, `edge://`) ni en algunas páginas restringidas. Necesita un motor con visión.
- **OpenRouter falla por privacidad**: abre <https://openrouter.ai/settings/privacy> y permite los modelos gratuitos.
- **El aviso de actualización no aparece**: se consulta como máximo una vez por hora. Pulsa **Más tarde** lo oculta 24 horas.

## Historial de versiones

- `1.9.4` — acelera OpenRouter: caché de la lista de modelos 5 min, menos modelos por intento, tiempos de espera más cortos (30 s señal, 45 s pantalla) y fetch de modelos con 8 s.
- `1.9.3` — permite que la IA sugiera y, de forma experimental, aplique acciones en la pantalla (cambiar temporalidad, activar indicador) durante el seguimiento y la lectura de pantalla.
- `1.9.2` — mejora la efectividad de la regla técnica en cripto y acciones: 15m cripto 63,0 %, 1h 63,7 %, 4h 75,5 %, 1d 63,2 %; acciones 15m 63,2 %, 4h 62,2 %, 1d 62,6 %. Desactiva señales en acciones de 1h por falta de fiabilidad. Añade retorno de 5 velas a los indicadores.
- `1.9.1` — corrige OpenRouter: detecta el bloqueo por privacidad de datos (error 404) con enlace a la configuración de privacidad, prueba la conexión con una llamada real, reintenta con hasta 4 modelos (incluido `openrouter/free`), envía `response_format` JSON y reintenta sin extras ante un 400, y muestra mensajes más claros para 402, 403 y 429. Sin cambios en la regla técnica de la 1.9.0.
- `1.9.0` — mejora la regla técnica en acciones, fondos e índices (Yahoo Finance) con compras selectivas en retrocesos profundos, confirmación de la vela y ADX de la temporalidad mayor fuerte. En 1d añade venta con RSI(14) ≥ 70 y cierre bajo la EMA200. Cripto y 15m mantienen la regla general. Validación propia: 71,0 % en desarrollo (272/383) y 73,8 % en reserva (104/141) para el perfil de acciones en 1d, 4h y 1h.
- `1.8.0` — añade acciones, fondos e índices con datos públicos de Yahoo Finance. El análisis, el backtest, el registro de señales y los accesos rápidos funcionan con ambos tipos de activo.
- `1.7.0` — reduce el gasto de tokens y cambia la regla técnica a retroceso de 0,25 ATR en tendencia fuerte alineada con la temporalidad mayor. Acertó agregado de la regla 57,2 % en una validación con 16 pares.
- `1.6.0` — añade el aviso de actualización en el popup.
- `1.5.0` — añade el seguimiento de pantalla en vivo en un panel lateral.
- `1.4.0` — mejora la efectividad del análisis: contexto de tendencia mayor, voto técnico con ADX y RSI, prompt más estricto y efectividad por motor en Aciertos.
- `1.3.0` — añade Groq y OpenRouter como motores opcionales.
- `1.2.0` — añade la medición de aciertos: backtest histórico y registro de señales.
- `1.1.0` — añade la lectura de pantalla con visión.
- `1.0.0` — primera versión pública.