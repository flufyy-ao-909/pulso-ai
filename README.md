# Pulso AI

Extensión de Chrome y Edge que analiza criptomonedas con inteligencia artificial y estima cuándo **comprar**, **vender** o **esperar**. Los precios salen de la API pública de Binance.

> Solo fines educativos. Pulso AI estima probabilidades con datos históricos; no garantiza resultados ni es asesoría financiera. No ejecuta órdenes ni toca tus fondos.

## Funciones

- Datos públicos de Binance: precio, variación 24 h, volumen y 300 velas.
- Indicadores calculados en local: RSI(14), MACD(12, 26, 9), EMA 20/50/200, Bollinger(20, 2), ATR(14), ADX(14), volumen relativo, soporte y resistencia.
- Señal de la IA: **COMPRAR**, **VENDER** o **ESPERAR**, con confianza estimada, resumen, motivos y riesgos.
- Plan sugerido: entrada, objetivo, stop loss y relación riesgo/beneficio. El plan se descarta si los niveles no son coherentes.
- Gráfico de precio y temporalidades de 15 minutos, 1 hora, 4 horas y 1 día.
- **Leer pantalla**: captura la pestaña visible, detecta si hay un gráfico y lo analiza con visión. Si la pantalla no es de trading, lo indica sin forzar una señal.
- **Aciertos**: porcentaje medido de dos formas: un backtest histórico sobre velas de Binance (regla EMA + MACD + RSI) y un registro de las señales reales de la IA comparadas con el precio posterior.
- Caché de 2 minutos para no repetir llamadas a la IA al reabrir el popup. Las capturas de pantalla nunca se guardan.
- Cuatro motores de IA:
  - **IA local**: Gemini Nano en Chrome, gratis y en tu equipo.
  - **Google Gemini**: en la nube, con una clave API gratuita.
  - **Groq**: en la nube, con una clave gratuita y el modelo Qwen 3.8 para texto y visión.
  - **OpenRouter**: en la nube, con una clave gratuita y modelos gratuitos con visión.

## Instalación

### Desde una release

1. Descarga `pulso-ai-v1.3.0.zip` desde la página de releases.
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
4. Pulsa **Analizar con IA** para analizar el par con datos de Binance.

### Leer pantalla

1. Abre en la pestaña actual una web con un gráfico de trading (por ejemplo TradingView o Binance).
2. Pulsa el icono de Pulso AI para abrir el popup.
3. Pulsa **Leer pantalla**.
4. Pulso AI captura la parte visible de la pestaña, la analiza con visión y muestra la captura, la señal, el plan y los motivos. El análisis de pantalla no se guarda en la caché.

La lectura de pantalla necesita visión: la IA local en Chrome si el modelo admite imágenes o, si no, una clave de Google Gemini, Groq u OpenRouter. En Edge hace falta una de esas claves. No funciona en páginas internas del navegador (`chrome://`, `edge://`) ni en algunas páginas restringidas.

### Porcentaje de acierto

Pulsa **Ver porcentaje de acierto** debajo del formulario. La vista de Aciertos usa el activo y la temporalidad seleccionados y muestra dos cifras distintas:

- **Backtest histórico**: descarga 1000 velas de Binance del par actual, usa las cerradas y evalúa la regla técnica en cada vela. La regla es: tendencia EMA 20/50/200, MACD y RSI; compra si al menos 2 de 3 son alcistas y vende si al menos 2 de 3 son bajistas. Una operación entra al cierre de la vela y se compara con el cierre N velas después (16 en 15m, 24 en 1h, 12 en 4h y 7 en 1d). Muestra el porcentaje total, el desglose de COMPRAR y VENDER, y cuántas veces la regla dijo ESPERAR (no cuenta). Es una medida real de esa regla técnica, no de la IA.
- **Señales de la IA**: cada señal COMPRAR o VENDER de **Analizar con IA** se guarda con su precio de entrada y su horizonte. Al abrir Aciertos, las señales vencidas se comparan con el cierre de la vela posterior en Binance y se marcan como acierto o fallo. Las señales ESPERAR no cuentan porque no tienen dirección. Las de **Leer pantalla** no se registran porque el precio leído en la imagen no es verificable. Con menos de 10 señales cerradas la cifra es solo orientativa.

### Motor de IA

- **Automático** (recomendado): usa la IA local si está lista. Si no, usa Google Gemini, Groq u OpenRouter, en ese orden, según la clave que tengas.
- **IA local**: requiere Chrome de escritorio reciente con hardware compatible. La primera vez descarga el modelo. En Edge no está disponible. Para leer pantalla, el modelo local debe admitir imágenes; si no, usa Google Gemini, Groq u OpenRouter con clave.
- **Google Gemini**: pega una clave de [Google AI Studio](https://aistudio.google.com/app/apikey) en Ajustes y pulsa **Guardar y probar**.
- **Groq**: pega una clave gratuita de [Groq Console](https://console.groq.com/keys) en Ajustes y pulsa **Guardar y probar**. Usa el modelo Qwen 3.8 con visión para texto y pantalla.
- **OpenRouter**: pega una clave gratuita de [OpenRouter](https://openrouter.ai/settings/keys) en Ajustes y pulsa **Guardar y probar**. Pulso AI elige automáticamente un modelo gratuito con visión de la lista pública; si falla, prueba otro. Los modelos gratuitos pueden cambiar.

Pulso AI elige automáticamente un modelo Flash compatible en Gemini. Los planes gratuitos de Gemini, Groq y OpenRouter tienen límites de uso (por ejemplo, peticiones por minuto y por día).

## Privacidad y permisos

- `storage`: guarda ajustes, las claves de Gemini, Groq y OpenRouter, y la última caché en el navegador. Las claves no se sincronizan.
- `activeTab`: solo al pulsar **Leer pantalla** permite capturar la parte visible de la pestaña actual. No se pide acceso a todas las webs.
- `data-api.binance.vision` y `api.binance.com`: lectura de velas y precios públicos.
- `generativelanguage.googleapis.com`: solo se usa si eliges Google Gemini. Se envía un resumen numérico del mercado o la captura que analices con **Leer pantalla**.
- `api.groq.com`: solo se usa si eliges Groq. Se envía un resumen numérico del mercado o la captura que analices con **Leer pantalla**.
- `openrouter.ai`: solo se usa si eliges OpenRouter. Incluye la lista pública de modelos para elegir uno gratuito con visión y el envío del resumen numérico o la captura que analices con **Leer pantalla**.
- El registro de señales para medir aciertos se guarda solo en el almacenamiento local de la extensión. Guarda hasta 200 señales con su activo, precio y resultado.

Con la IA local, el análisis y la captura no salen de tu equipo. Con Google Gemini, Groq u OpenRouter, la captura se envía solo al proveedor del motor elegido cuando pulsas **Leer pantalla**; no se guarda en disco ni en la caché. Pulso AI no lee la pantalla por su cuenta.

## Estructura

```text
manifest.json
popup.html / popup.css / popup.js   Interfaz y controlador
src/market.js                       Binance, símbolos y snapshot para la IA
src/indicators.js                   Indicadores técnicos
src/ai.js                           Prompt API local, Gemini, Groq, OpenRouter, visión y validación de respuestas
src/screen.js                       Captura de la pestaña visible y optimización de la imagen
src/accuracy.js                     Backtest, registro de señales y resolución de aciertos
src/storage.js                      Ajustes, caché y registro de señales
icons/                              Iconos de la extensión
```

## Límites

- Solo analiza pares disponibles en Binance Spot.
- Usa datos técnicos de precio y volumen. No lee noticias ni datos fundamentales.
- **Leer pantalla** solo analiza la parte visible de la pestaña actual. La calidad depende de la imagen: zoom, solapamientos o gráficos muy pequeños pueden reducir la precisión. No hace capturas en segundo plano.
- El backtest mide una regla técnica fija con los indicadores que recibe la IA; no ejecuta la IA sobre el pasado ni predice el futuro. No incluye comisiones, deslizamiento ni impuestos. Los resultados pasados no garantizan resultados futuros.
- El porcentaje de las señales de la IA empieza sin datos: se llena con las señales COMPRAR o VENDER que generes y que ya hayan vencido. Con pocas señales la cifra no es fiable.
- La lectura de pantalla no se registra en el historial de aciertos.
- Los planes gratuitos de Gemini, Groq y OpenRouter tienen límites de peticiones. Los modelos gratuitos de OpenRouter pueden cambiar o desaparecer; Pulso AI intenta elegir otro con visión.
- La confianza es una estimación de la IA, no una probabilidad estadística verificada.
- Las señales pueden fallar. Verifica siempre antes de operar y no inviertas dinero que no puedas perder.

## Versión

`1.3.0` — añade Groq y OpenRouter como motores opcionales de texto y visión, sin quitar Gemini ni la IA local.

`1.2.0` — añade la medición de aciertos: backtest histórico y registro de señales de la IA.

`1.1.0` — añade la lectura de pantalla con visión.

`1.0.0` — primera versión pública.
