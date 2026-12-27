# Pulso AI

Extensión de Chrome y Edge que analiza criptomonedas con inteligencia artificial y estima cuándo **comprar**, **vender** o **esperar**. Los precios salen de la API pública de Binance.

> Solo fines educativos. Pulso AI estima probabilidades con datos históricos; no garantiza resultados ni es asesoría financiera. No ejecuta órdenes ni toca tus fondos.

## Funciones

- Datos públicos de Binance: precio, variación 24 h, volumen y 300 velas.
- Indicadores calculados en local: RSI(14), MACD(12, 26, 9), EMA 20/50/200, Bollinger(20, 2), ATR(14), ADX(14), volumen relativo, soporte y resistencia.
- Señal de la IA: **COMPRAR**, **VENDER** o **ESPERAR**, con confianza estimada, resumen, motivos y riesgos.
- Plan sugerido: entrada, objetivo, stop loss y relación riesgo/beneficio. El plan se descarta si los niveles no son coherentes.
- Gráfico de precio y temporalidades de 15 minutos, 1 hora, 4 horas y 1 día.
- Caché de 2 minutos para no repetir llamadas a la IA al reabrir el popup.
- Dos motores de IA:
  - **IA local**: Gemini Nano en Chrome, gratis y en tu equipo.
  - **Google Gemini**: en la nube, con una clave API gratuita.

## Instalación

### Desde una release

1. Descarga `pulso-ai-v1.0.0.zip` desde la página de releases.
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
2. Escribe un activo (`BTC`, `ETH`, `SOL`, `PEPE/USDT`…) o pulsa una moneda rápida.
3. Elige la temporalidad.
4. Pulsa **Analizar con IA**.

### Motor de IA

- **Automático** (recomendado): usa la IA local si está lista. Si no, usa Google Gemini.
- **IA local**: requiere Chrome de escritorio reciente con hardware compatible. La primera vez descarga el modelo. En Edge no está disponible.
- **Google Gemini**: pega una clave de [Google AI Studio](https://aistudio.google.com/app/apikey) en Ajustes y pulsa **Guardar y probar**.

El plan gratuito de Gemini tiene límites de uso. Pulso AI elige automáticamente un modelo Flash compatible.

## Privacidad y permisos

- `storage`: guarda ajustes, la clave de Gemini y la última caché en el navegador. La clave no se sincroniza.
- `data-api.binance.vision` y `api.binance.com`: lectura de velas y precios públicos.
- `generativelanguage.googleapis.com`: solo se usa si eliges Google Gemini. Se envía un resumen numérico del mercado, sin datos personales.

Con la IA local, el análisis no sale de tu equipo. La clave de Gemini solo se envía a Google.

## Estructura

```text
manifest.json
popup.html / popup.css / popup.js   Interfaz y controlador
src/market.js                       Binance, símbolos y snapshot para la IA
src/indicators.js                   Indicadores técnicos
src/ai.js                           Prompt API local, Gemini y validación de respuestas
src/storage.js                      Ajustes y caché
icons/                              Iconos de la extensión
```

## Límites

- Solo analiza pares disponibles en Binance Spot.
- Usa datos técnicos de precio y volumen. No lee noticias ni datos fundamentales.
- La confianza es una estimación de la IA, no una probabilidad estadística verificada.
- Las señales pueden fallar. Verifica siempre antes de operar y no inviertas dinero que no puedas perder.

## Versión

`1.0.0` — primera versión pública.
