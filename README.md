# Pulso AI

Extensión de Chrome y Edge que analiza criptomonedas, acciones, fondos e índices con inteligencia artificial y estima cuándo **comprar**, **vender** o **esperar**. Los precios de cripto salen de la API pública de Binance y los de acciones, fondos e índices, de Yahoo Finance.

> Solo fines educativos. Pulso AI estima probabilidades con datos históricos; no garantiza resultados ni es asesoría financiera. No ejecuta órdenes ni toca tus fondos.

## Funciones

- Datos públicos: Binance para cripto y Yahoo Finance para acciones, fondos e índices (por ejemplo `NVDA`, `SPY`, `SP500`, `^GSPC`, `^IBEX` o `SAN.MC`). Incluye precio, variación, volumen, 300 velas y contexto de tendencia de una temporalidad mayor (1h para 15m, 4h para 1h, 1d para 4h y semanal para 1d cuando hay historial suficiente). En acciones, fondos e índices, las velas de 4 h se construyen agrupando velas de 1 h de cada sesión de mercado.
- Indicadores calculados en local: RSI(14), MACD(12, 26, 9), EMA 20/50/200, Bollinger(20, 2), ATR(14), ADX(14), volumen relativo, soporte y resistencia.
- Señal de la IA: **COMPRAR**, **VENDER** o **ESPERAR**, con confianza estimada, resumen, motivos y riesgos. La IA recibe un snapshot compacto con el voto técnico determinista y la tendencia de la temporalidad mayor.
- Plan sugerido: entrada, objetivo, stop loss y relación riesgo/beneficio. El plan se descarta si los niveles no son coherentes o si la relación riesgo/beneficio es menor que 1.
- Gráfico de precio y temporalidades de 15 minutos, 1 hora, 4 horas y 1 día.
- **Leer pantalla**: captura la pestaña visible, detecta si hay un gráfico y lo analiza con visión. Si la pantalla no es de trading, lo indica sin forzar una señal.
- **Seguimiento en vivo**: abre un panel lateral que permanece visible mientras navegas. Mira la pestaña activa cada 15, 30 o 60 segundos y avisa en el panel, con una notificación y un sonido opcional cuando aparece una señal de COMPRAR o VENDER o cambia la señal. Requiere un permiso de captura que se pide al iniciar y se puede detener en cualquier momento.
- **Aviso de actualización**: al abrir el popup consulta la última release pública de Pulso AI en GitHub (como máximo una vez por hora). Si hay una versión más nueva, muestra un diálogo con la versión disponible, un botón para descargar el ZIP y los pasos para recargar la extensión. El botón **Más tarde** lo oculta durante 24 horas.
- **Aciertos**: porcentaje medido de dos formas: un backtest histórico sobre velas del activo (Binance o Yahoo Finance) con la regla técnica por perfil (general para cripto y 15m; selectiva para acciones, fondos e índices en 1d, 4h y 1h), y un registro de las señales reales de la IA comparadas con el precio posterior. Incluye un desglose de efectividad por motor y modelo.
- Caché de 2 minutos para no repetir llamadas a la IA al reabrir el popup. Las capturas de pantalla nunca se guardan.
- Cuatro motores de IA:
  - **IA local**: Gemini Nano en Chrome, gratis y en tu equipo.
  - **Google Gemini**: en la nube, con una clave API gratuita.
  - **Groq**: en la nube, con una clave gratuita, GPT-OSS 120B para texto y Qwen 3.8 para visión.
  - **OpenRouter**: en la nube, con una clave gratuita y modelos gratuitos con visión.

## Instalación

### Desde una release

1. Descarga `pulso-ai-v1.9.1.zip` desde la página de releases.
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

### Leer pantalla

1. Abre en la pestaña actual una web con un gráfico de trading (por ejemplo TradingView o Binance).
2. Pulsa el icono de Pulso AI para abrir el popup.
3. Pulsa **Leer pantalla**.
4. Pulso AI captura la parte visible de la pestaña, la analiza con visión y muestra la captura, la señal, el plan y los motivos. El análisis de pantalla no se guarda en la caché.

La lectura de pantalla necesita visión: la IA local en Chrome si el modelo admite imágenes o, si no, una clave de Google Gemini, Groq u OpenRouter. En Edge hace falta una de esas claves. No funciona en páginas internas del navegador (`chrome://`, `edge://`) ni en algunas páginas restringidas.

### Seguimiento en vivo

1. Abre en la pestaña actual una web con un gráfico de trading (por ejemplo TradingView o Binance).
2. Pulsa el icono de Pulso AI y después **Vigilar pantalla en vivo**. Se abre el panel lateral y el popup se cierra.
3. Elige el intervalo (15, 30 o 60 segundos) y si quieres sonido al avisar.
4. Pulsa **Iniciar seguimiento**. La primera vez el navegador pide permiso para capturar la pestaña activa; acéptalo.
5. Deja el panel lateral abierto. Pulso AI analiza la pestaña activa al momento y después repite cada intervalo. Verás la última captura, la señal, la confianza, el plan y los motivos.
6. Cuando detecta COMPRAR o VENDER por primera vez, o cuando cambia la señal o el activo, muestra un aviso destacado, envía una notificación del navegador y emite un sonido si está activado. Si la misma señal vuelve tras un ESPERAR en menos de 2 minutos, no repite el aviso.
7. Pulsa **Detener seguimiento** o cierra el panel para parar. Al cerrar el panel, se deja de capturar.

El seguimiento necesita un motor con visión (IA local disponible para imágenes o una clave de Google Gemini, Groq u OpenRouter) y consume cuota de ese motor en cada análisis. Las capturas se muestran en el panel, pero no se guardan en disco ni en la caché, y las señales del seguimiento no se registran en Aciertos porque el precio leído en la imagen no es verificable.

### Aviso de actualización

1. Cuando exista una versión nueva publicada en GitHub, al abrir el popup aparece el diálogo **Actualiza Pulso AI** con tu versión actual y la nueva.
2. Pulsa **Descargar actualización**. Se abre una pestaña nueva con la descarga del ZIP (o con la página de la release si no hay ZIP).
3. Descomprime el ZIP y reemplaza los archivos de la carpeta de tu extensión.
4. Abre `chrome://extensions` o `edge://extensions` y pulsa **Recargar** en Pulso AI.

Si no quieres actualizar ahora, pulsa **Más tarde** (o Escape). El aviso de esa versión vuelve a aparecer a las 24 horas. El enlace **Ver novedades de la versión** abre la página de la release en GitHub.

La extensión se carga descomprimida, así que el navegador no la actualiza sola: el aviso sirve para que sepas que hay una versión nueva y te lleva a la descarga. La comprobación usa una caché de una hora; si no hay conexión o GitHub falla, se ignora sin mostrar errores.

### Porcentaje de acierto

Pulsa **Ver porcentaje de acierto** debajo del formulario. La vista de Aciertos usa el activo y la temporalidad seleccionados y muestra dos cifras distintas:

- **Backtest histórico**: descarga 1000 velas del activo actual (Binance para cripto; Yahoo Finance para acciones, fondos e índices) y hasta 1000 de su temporalidad mayor (1h para 15m, 4h para 1h, 1d para 4h y semanal para 1d), y usa solo las cerradas. En acciones, fondos e índices, las velas de 4 h se forman con las velas de 1 h de cada sesión. La regla general (cripto y 15m) es: tendencia EMA 20/50/200 estricta, ADX(14) ≥ 30, precio al menos 0,25 ATR por debajo de la EMA20 en compra o por encima en venta (retroceso), y temporalidad mayor alineada (alcista o bajista) con RSI(14) ≤ 70 en compra o ≥ 30 en venta. En acciones, fondos e índices (con ADX(14) ≥ 30 y temporalidad mayor disponible): en 1d, compra con EMA 20>50>200, retroceso ≥ 1 ATR, cierre en la mitad alta de la vela, tendencia semanal alcista, ADX semanal ≥ 30 y RSI semanal ≤ 70, o venta con RSI(14) ≥ 70 y cierre bajo la EMA200; en 4h, compra con EMA 20>50>200, retroceso ≥ 1 ATR, cierre alcista en la mitad alta, tendencia diaria alcista, ADX diario ≥ 25 y RSI diario ≤ 70, sin ventas; en 1h, compra con EMA 20>50>200, retroceso ≥ 0,25 ATR, ADX(14) que sube más de 6 puntos en 5 velas, tendencia de 4h alcista, ADX de 4h ≥ 25 y RSI de 4h ≤ 70, sin ventas. Si no se cumple, la señal es ESPERAR. Una operación entra al cierre de la vela y se compara con el cierre N velas después (16 en 15m, 24 en 1h, 12 en 4h y 7 en 1d). Muestra el porcentaje total, el desglose de COMPRAR y VENDER, y cuántas veces la regla dijo ESPERAR (no cuenta). Es una medida real de esa regla técnica, no de la IA. La misma regla se envía a la IA dentro del snapshot como voto y se muestra bajo el contexto técnico del resultado.
- **Señales de la IA**: cada señal COMPRAR o VENDER de **Analizar con IA** se guarda con su precio de entrada, su horizonte y el motor que la generó. Al abrir Aciertos, las señales vencidas se comparan con el cierre de la vela posterior en la misma fuente del activo (Binance o Yahoo Finance) y se marcan como acierto o fallo. Las señales ESPERAR no cuentan porque no tienen dirección. Las de **Leer pantalla** y del **seguimiento en vivo** no se registran porque el precio leído en la imagen no es verificable. Con menos de 10 señales cerradas la cifra es solo orientativa. La tarjeta **Efectividad por motor** agrupa las señales cerradas por proveedor y modelo; con menos de 5 cerradas por motor, la cifra es solo orientativa.

### Motor de IA

- **Automático** (recomendado): usa la IA local si está lista. Si no, usa Google Gemini, Groq u OpenRouter, en ese orden, según la clave que tengas.
- **IA local**: requiere Chrome de escritorio reciente con hardware compatible. La primera vez descarga el modelo. En Edge no está disponible. Para leer pantalla, el modelo local debe admitir imágenes; si no, usa Google Gemini, Groq u OpenRouter con clave.
- **Google Gemini**: pega una clave de [Google AI Studio](https://aistudio.google.com/app/apikey) en Ajustes y pulsa **Guardar y probar**.
- **Groq**: pega una clave gratuita de [Groq Console](https://console.groq.com/keys) en Ajustes y pulsa **Guardar y probar**. Usa GPT-OSS 120B para texto y Qwen 3.8 con visión para leer pantalla. Si GPT-OSS no está disponible en tu cuenta, usa Qwen 3.8 como respaldo.
- **OpenRouter**: pega una clave gratuita de [OpenRouter](https://openrouter.ai/settings/keys) en Ajustes y pulsa **Guardar y probar** (hace una petición real a un modelo gratuito). Pulso AI elige modelos gratuitos con visión de la lista pública, prueba otros si uno falla y usa el router `openrouter/free` como alternativa. Los modelos gratuitos pueden cambiar y tienen límite diario. Si OpenRouter rechaza los modelos gratuitos por privacidad, activa los modelos gratuitos (pueden entrenar con los prompts) en [Configuración de privacidad](https://openrouter.ai/settings/privacy).

Pulso AI elige automáticamente un modelo Flash compatible en Gemini. Los planes gratuitos de Gemini, Groq y OpenRouter tienen límites de uso (por ejemplo, peticiones por minuto y por día).

En **Analizar con IA**, la IA recibe un snapshot compacto con el voto técnico y la tendencia de la temporalidad mayor (incluida la semanal en 1d, si hay historial suficiente). Si tu señal contradice el voto, el prompt pide explicar la contradicción y no superar 60 de confianza; si falta la temporalidad mayor, pide prudencia. El contexto se pide a la misma fuente del activo en paralelo; si falla, el análisis continúa sin él y el voto queda en ESPERAR.

**Consumo de tokens**: el snapshot omite velas crudas y datos duplicados y usa claves cortas. En una medición con datos reales (BTC/USDT 1h), la entrada de texto bajó de 1355 a 463 tokens aproximados (−66 %; se midió con un tokenizador GPT y cada proveedor puede contar distinto) y el snapshot bajó de 1521 a 310 caracteres (−80 %). El prompt de sistema de pantalla bajó un 56 % y las capturas se reducen a 1280 px de lado mayor (−56 % de píxeles en una pantalla de 1920×1080). En Gemini se limita el razonamiento (nivel bajo en Gemini 3 y desactivado en 2.5 Flash; Gemini 3.8 Flash no admite el nivel mínimo), en Groq se usa `reasoning_effort: low` para GPT-OSS y en OpenRouter razonamiento `low` sin devolverlo; los máximos de salida bajan de 8192/4096 a 1536/2048 tokens. El gasto real depende de cada proveedor y de la longitud de la respuesta.

## Privacidad y permisos

- `storage`: guarda ajustes, las claves de Gemini, Groq y OpenRouter, la última caché, las preferencias del seguimiento en vivo y la caché del aviso de actualización en el navegador. Las claves no se sincronizan.
- `api.github.com`: solo se usa para consultar la última release pública de Pulso AI al abrir el popup. No se envía ningún dato tuyo ni ninguna clave.
- `activeTab`: solo al pulsar **Leer pantalla** permite capturar la parte visible de la pestaña actual. No se pide acceso a todas las webs de forma permanente.
- `sidePanel`: muestra el panel lateral del seguimiento en vivo mientras navegas.
- `notifications`: muestra el aviso del navegador cuando el seguimiento detecta una señal de COMPRAR o VENDER.
- `<all_urls>` (permiso opcional): solo se pide al pulsar **Iniciar seguimiento** y sirve para capturar la pestaña activa en cada ciclo. Se puede retirar desde la configuración de la extensión; sin él, el seguimiento no funciona.
- `data-api.binance.vision` y `api.binance.com`: lectura de velas y precios públicos de criptomonedas.
- `query1.finance.yahoo.com` y `query2.finance.yahoo.com`: lectura de velas, precios y nombres públicos de acciones, fondos e índices.
- `generativelanguage.googleapis.com`: solo se usa si eliges Google Gemini. Se envía un resumen numérico del mercado o la captura que analices con **Leer pantalla**.
- `api.groq.com`: solo se usa si eliges Groq. Se envía un resumen numérico del mercado o la captura que analices con **Leer pantalla**.
- `openrouter.ai`: solo se usa si eliges OpenRouter. Incluye la lista pública de modelos para elegir uno gratuito con visión y el envío del resumen numérico o la captura que analices con **Leer pantalla**.
- El registro de señales para medir aciertos se guarda solo en el almacenamiento local de la extensión. Guarda hasta 200 señales con su activo, precio y resultado.

Con la IA local, el análisis y la captura no salen de tu equipo. Con Google Gemini, Groq u OpenRouter, la captura se envía solo al proveedor del motor elegido cuando pulsas **Leer pantalla** o mientras el **seguimiento en vivo** está iniciado; no se guarda en disco ni en la caché. Pulso AI no lee la pantalla por su cuenta: solo captura cuando tú lo pides una vez o mientras el panel de seguimiento está activo. Para el aviso de actualización solo se consulta la última versión pública en GitHub; no se envían datos personales.

## Estructura

```text
manifest.json
popup.html / popup.css / popup.js   Interfaz y controlador del popup
sidepanel.html / sidepanel.css / sidepanel.js   Panel lateral de seguimiento en vivo
src/market.js                       Binance y Yahoo Finance, símbolos, contexto de tendencia mayor y snapshot para la IA
src/indicators.js                   Indicadores técnicos y voto técnico
src/ai.js                           Prompt API local, Gemini, Groq, OpenRouter, visión y validación de respuestas
src/screen.js                       Captura de la pestaña visible y optimización de la imagen
src/monitor.js                      Ajustes, motor de visión y decisión de avisos del seguimiento en vivo
src/update.js                       Consulta de la última release, comparación de versiones y aviso de actualización
src/accuracy.js                     Backtest, registro de señales y resolución de aciertos
src/storage.js                      Ajustes, caché y registro de señales
icons/                              Iconos de la extensión
```

## Límites

- Cripto: solo analiza pares disponibles en Binance Spot. Acciones, fondos e índices: solo valores disponibles en Yahoo Finance; los tickers europeos pueden necesitar el sufijo de su mercado (por ejemplo `SAN.MC`, `ITX.MC` o `^IBEX`).
- Los datos de acciones, fondos e índices de Yahoo Finance pueden estar retrasados según el mercado y la bolsa. En acciones y fondos, las velas de 4 h agrupan velas de 1 h de la sesión (normalmente dos velas al día en EE. UU.), así que no equivalen a una sesión continua de 24 h. El volumen de algunos índices puede faltar.
- Usa datos técnicos de precio y volumen. No lee noticias ni datos fundamentales ni descuenta dividendos, splits o comisiones.
- **Leer pantalla** solo analiza la parte visible de la pestaña actual. La calidad depende de la imagen: zoom, solapamientos o gráficos muy pequeños pueden reducir la precisión.
- El **seguimiento en vivo** solo funciona mientras el panel lateral está abierto y el seguimiento está iniciado. Captura la pestaña activa en cada ciclo, no otras pestañas ni ventanas. No funciona en páginas internas del navegador (`chrome://`, `edge://`) ni en páginas restringidas; en esos casos muestra un aviso y sigue intentándolo.
- El intervalo mínimo es de 15 segundos. Cada análisis consume una petición del plan gratuito o de pago del motor elegido; con intervalos cortos el límite diario o por minuto se puede agotar antes. Si hay errores repetidos, el seguimiento se detiene.
- Los avisos son orientativos: una señal COMPRAR o VENDER no es una orden ni una garantía. Pulso AI no ejecuta operaciones ni toca tus fondos.
- El seguimiento en vivo no guarda las capturas ni registra sus señales en Aciertos.
- La extensión cargada descomprimida no se actualiza sola. El aviso de actualización solo aparece cuando hay una versión más nueva en GitHub y se abre el popup; no descarga ni instala nada por su cuenta. La comprobación se guarda una hora en caché; si no hay conexión, no se muestra el aviso.
- El backtest mide una regla técnica fija con los indicadores que recibe la IA; no ejecuta la IA sobre el pasado ni predice el futuro. No incluye comisiones, deslizamiento ni impuestos. Los resultados pasados no garantizan resultados futuros.
- El voto técnico y la tendencia mayor son apoyo para la IA; la decisión final es de la IA. El contexto de tendencia mayor puede faltar si la fuente de datos no responde o si un activo nuevo no tiene suficientes velas semanales; en ese caso el voto técnico queda en ESPERAR.
- La regla técnica es selectiva: genera menos señales que versiones anteriores y devuelve ESPERAR con frecuencia, sobre todo en acciones, fondos e índices (en 4h y 1h solo emite COMPRAR; en 15m de acciones mantiene la regla general). En una validación propia con 69 acciones, fondos e índices (1d desde 2012; 4h y 1h desde 2024), el perfil de acciones para 1d, 4h y 1h logró 71,0 % en desarrollo (272/383) y 73,8 % en reserva 2024–2026 (104/141), con muestras pequeñas por temporalidad (1d: 56/71; 4h: 26/38; 1h: 22/32 en reserva) e intervalos de confianza amplios. La ventana real de 999 velas dio 57/72 en 1d, 45/57 en 4h y 13/19 en 1h (sin señales en NVDA, SPY ni ^GSPC en 1h y sin señales de NVDA en 4h). Cripto y 15m mantienen la regla general, con ~50–60 % según temporalidad y muestra. No se alcanza el 70 % general de forma estable ni es una garantía de resultados futuros.
- El porcentaje de las señales de la IA empieza sin datos: se llena con las señales COMPRAR o VENDER que generes y que ya hayan vencido. Con pocas señales la cifra no es fiable.
- La lectura de pantalla no se registra en el historial de aciertos.
- Los planes gratuitos de Gemini, Groq y OpenRouter tienen límites de peticiones. Los modelos gratuitos de OpenRouter pueden cambiar o desaparecer; Pulso AI prueba varios modelos con visión y el router `openrouter/free`. Para usar modelos gratuitos, OpenRouter puede exigir activar el entrenamiento con modelos gratuitos en https://openrouter.ai/settings/privacy; sin ese ajuste la API responde con un error de política de datos (404).
- La confianza es una estimación de la IA, no una probabilidad estadística verificada.
- Las señales pueden fallar. Verifica siempre antes de operar y no inviertas dinero que no puedas perder.

## Versión

`1.9.1` — corrige OpenRouter: **Guardar y probar** ahora envía una petición real a un modelo gratuito; si OpenRouter rechaza los modelos gratuitos por privacidad (error 404 de política de datos), muestra un aviso claro con el enlace a https://openrouter.ai/settings/privacy. Prueba más modelos cuando uno falla (incluido el router `openrouter/free`), pide JSON a los modelos que lo admiten y explica mejor los límites diarios y el saldo negativo. Sin cambios en la regla técnica de la 1.9.0.

`1.9.0` — mejora la regla técnica en acciones, fondos e índices (Yahoo Finance) con compras selectivas en retrocesos profundos, confirmación de la vela y ADX de la temporalidad mayor fuerte (1d: retroceso ≥ 1 ATR, cierre en la mitad alta y ADX semanal ≥ 30; 4h: retroceso ≥ 1 ATR, cierre alcista en la mitad alta y ADX diario ≥ 25, sin ventas; 1h: ADX que sube más de 6 puntos en 5 velas y ADX de 4h ≥ 25, sin ventas). En 1d añade venta con RSI(14) ≥ 70 y cierre bajo la EMA200. Cripto y 15m mantienen la regla general. En la validación propia con 69 activos (1d desde 2012; 4h y 1h desde 2024), el perfil de acciones para 1d, 4h y 1h pasó a 71,0 % en desarrollo (272/383) y 73,8 % en reserva 2024–2026 (104/141), con muestras pequeñas e intervalos de confianza amplios; no garantiza el 70 % general ni resultados futuros.

`1.8.0` — añade acciones, fondos e índices con datos públicos de Yahoo Finance (por ejemplo NVDA, SPY, SP500, `^GSPC`, `^IBEX` o SAN.MC) además de las criptomonedas de Binance. El análisis, el backtest, el registro de señales y los accesos rápidos funcionan con ambos tipos de activo. Añade los permisos de `query1.finance.yahoo.com` y `query2.finance.yahoo.com`.

`1.7.0` — reduce el gasto de tokens (entrada de texto ~66 % menos, snapshot ~80 % más corto, razonamiento y salida limitados, capturas a 1280 px) y cambia la regla técnica a retroceso de 0,25 ATR en tendencia fuerte alineada con la temporalidad mayor (semanal para 1d). En una validación con 16 pares, 4 temporalidades y 3 periodos, el acierto agregado de la regla pasó de 50,2 % a 57,2 % (compra 58,5 %, venta 56,7 %, diario 65,0 %) con muchas menos señales. No es una garantía ni alcanza el 65-75 % general.

`1.6.0` — añade el aviso de actualización en el popup: consulta la última release en GitHub, compara la versión y muestra un diálogo con descarga y pasos para recargar, con opción «Más tarde» durante 24 horas.

`1.5.0` — añade el seguimiento de pantalla en vivo en un panel lateral, con captura periódica de la pestaña activa, avisos de COMPRAR y VENDER en el panel y con notificación del navegador, sonido opcional y permiso de captura pedido solo al iniciar.

`1.4.0` — mejora la efectividad del análisis: contexto de tendencia mayor, voto técnico con ADX y RSI, prompt más estricto, GPT-OSS 120B para texto en Groq y efectividad por motor en Aciertos. La regla del backtest pasa a tendencia EMA + ADX(14) ≥ 25 + RSI fuera de extremos; en una muestra propia de 8 pares y 4 temporalidades, el acierto histórico agregado subió de ~47 % a ~52 %.

`1.3.0` — añade Groq y OpenRouter como motores opcionales de texto y visión, sin quitar Gemini ni la IA local.

`1.2.0` — añade la medición de aciertos: backtest histórico y registro de señales de la IA.

`1.1.0` — añade la lectura de pantalla con visión.

`1.0.0` — primera versión pública.
