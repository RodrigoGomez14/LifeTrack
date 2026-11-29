# Auditoría técnica — LifeTrack

> Fecha: 2026-10-27
> Alcance: árbol de trabajo actual (post `0.2.0`, con cambios locales sin commitear).
> Stack: React 18 + Create React App, Firebase RTDB / Auth / Storage, Cloud Functions (Node 22).
> Método: revisión estática de la estructura y los flujos críticos (212 archivos en `src/`), build de producción, suite de tests, ESLint, `npm audit` y análisis de los flujos de lectura/escritura. No se accedió a la base productiva ni a las reglas desplegadas; los puntos de seguridad que dependen de ellas están marcados como “no verificable”.
>
> **Estado:** los hallazgos de §1–§10 son la línea base. Fase 0 y Fase 1 ya están implementadas; Fase 2 está parcialmente implementada. El estado actualizado está en §12, §13, §14 y §15.

---

## 1. Resumen ejecutivo

La app está en buen estado para un proyecto personal: el build compila, los 84 tests pasan, la navegación está centralizada, los componentes no hablan con Firebase directamente y hay una capa de servicios y un design system reales. **No hace falta reescribir la app.**

Los problemas importantes no son de estética sino de **escala y consistencia**:

1. **Un único listener al árbol completo del usuario** (`/{uid}`) alimenta todo el estado. Cada evento reconstruye todo el modelo en `App.filterData` y despierta a los 45 consumidores de `useStore()`. Hoy funciona; a medida que crecen los historiales se vuelve lento y frágil.
2. **Las escrituras de dinero no son atómicas ni consistentes**: hay flujos con 2–24 escrituras separadas, varias sin `await`, y algunos casos donde un fallo parcial descuadra saldo vs. movimiento.
3. **El bundle no tiene code splitting**: 1.06 MB gzip en un solo archivo, con las 105 rutas, ApexCharts, Framer Motion y SweetAlert2 cargados siempre.
4. **Las reglas de RTDB/Storage no están versionadas** en el repo y el `firebase.json` no las despliega. No se puede auditar el aislamiento por usuario.
5. **Hay reglas de negocio duplicadas** (totales, fechas, formatos) que ya producen números distintos entre Home, Finanzas y Perfil.

### Semáforo

| Área | Estado | Comentario |
|---|---|---|
| Funcionalidad | 🟡 | Base sólida, con bugs puntuales de dinero/fechas |
| Arquitectura de carpetas | 🟢 | Navegación y servicios bien separados |
| Tamaño de componentes | 🔴 | Varias páginas de 800–1.100 líneas |
| Lecturas RTDB | 🔴 | Un listener global; sin carga por dominio ni paginación |
| Escrituras RTDB | 🔴 | Atomicidad despareja y errores silenciados |
| Performance de render | 🟡 | Buenos memo en páginas nuevas; charts y carruseles pesados |
| Bundle | 🔴 | 1.06 MB gzip, 0 chunks por ruta |
| Seguridad | 🔴 | Reglas no versionadas + deps con CVEs |
| Tests | 🟡 | 84 tests verdes, pero solo cubren helpers |
| Documentación | 🟡 | `CLAUDE.md` desactualizado en paths y estructura |

### Top 7 prioridades

| # | Prioridad | Hallazgo | Impacto | Esfuerzo |
|---|---|---|---|---|
| 1 | P0 | Reglas de RTDB/Storage: ya versionadas en Fase 0; falta desplegarlas y probarlas | Un error de reglas expone o bloquea todos los datos | S |
| 2 | P0 | Escrituras de dinero no atómicas / sin `await` | Saldos y movimientos pueden quedar descuadrados | M |
| 3 | P1 | Pago parcial de tarjeta marca la tarjeta como pagada | Datos financieros incorrectos | S |
| 4 | P1 | Listener global + `filterData` completo por evento | Startup y jank crecientes; difícil escalar | L |
| 5 | P1 | Bundle sin code splitting | Carga inicial lenta en mobile/PWA | M |
| 6 | P1 | Totales en USD excluidos de KPIs y categorías | Números visibles incorrectos | S |
| 7 | P1 | Borrados sin cascada (tarjeta, fondo, hábito) | Huérfanos, cuota y hasta pérdida de saldo | M |

Definición usada: **P0** = pérdida/corrupción de datos o app inutilizable; **P1** = riesgo alto de escala/seguridad o bug visible frecuente; **P2** = deuda de mantenimiento.

---

## 2. Métricas objetivas

> Estas son las métricas de la línea base (antes de Fase 0). El estado actualizado está en §12.

| Métrica | Valor |
|---|---|
| LOC de aplicación (sin tests) | ~39.850 |
| Archivos `src/` | 212 (162 `.jsx`, 47 `.js`, 9 tests) |
| Rutas declaradas | 105 (≈50 activas + legado) |
| Tests | 9 suites / 84 tests, todos verdes |
| Build | OK, con warning de tamaño |
| Bundle principal | **1.06 MB gzip** · 3.9 MB raw |
| Chunks por ruta | 0 |
| Source map desplegado | 12 MB (`main.*.js.map`) |
| `useMemo` / `useCallback` | 191 / 28 |
| `React.memo` | 0 |
| `useStore()` sin selector | 45 |
| `useEffect` | 83 |
| ESLint | 8 problemas (4 imports muertos, 2 deps de hooks, 2 en tests) |
| `npm audit` (frontend) | 89 vulnerabilidades: 5 críticas, 43 altas (mayoría tooling CRA) |
| `npm audit` (functions) | 0 |

---

## 3. Lo que está bien (y conviene preservar)

- **Navegación como manifiesto único** (`src/navigation/routes.js`, `modules.js`, `paths.js`): una sola fuente para URLs, módulos, títulos y jerarquía. Es la mejor decisión estructural del proyecto.
- **Capa de servicios real**: ningún componente usa `database.ref(...)` directamente; todo pasa por `src/services/*`. Eso permitirá cambiar la estrategia de suscripción sin tocar 45 componentes.
- **Helpers puros y testeados**: `creditCardsHelpers`, `plantsHelpers`, `financesMetrics`, `savingsHelpers`, `measurement` tienen tests y son el lugar correcto para la lógica.
- **`buildPaymentUpdates` + `bulkUpdate`**: el pago de tarjetas ya se guarda en una sola operación atómica. Es el patrón a replicar.
- **Cola de fotos idempotente** (`photoUploadQueue.js`): keys estables, reintentos que pisan la misma entrada, uploads en background y compresión/thumbnails con cache inmutable. Muy bien resuelto.
- **Imágenes**: compresión en cliente, WebP con fallback a JPEG para Safari, `Cache-Control: immutable` en Storage. Ahorra cuota y acelera galerías.
- **Diseño**: design system consistente, contrato responsive documentado y auditoría mobile previa (`MOBILE_AUDIT.md`).
- **Functions**: secreto de Groq con `defineSecret`, restricción al UID dueño, límites de tamaño/MIME y `maxInstances`. Bien.

---

## 4. Arquitectura y estructura

### 4.1 Flujo actual

```
Firebase Auth
   └─► App.js
        └─► subscribeToUserData()  ──►  ref('/{uid}').on('value')
              └─► filterData(data)  ──►  agrupa TODO (finanzas, plantas, hábitos…)
                    └─► Zustand userData
                          └─► 45 × useStore()  ──►  páginas y componentes
```

### 4.2 Hallazgos

#### A1 — `App.js` es un god component de datos (P1)

`filterData` ocupa ~190 líneas (`src/App.js:21-209`) y hace:

- agrupación de ingresos/gastos por año/mes,
- cálculo de totales con reglas propias,
- procesamiento de exchanges,
- agrupación de plantas,
- **deep clone de todas las tarjetas con `JSON.parse(JSON.stringify())`** (`src/App.js:175`),
- normalización defensiva de pagos legacy.

Se ejecuta ante **cualquier** cambio de la base (un hábito, una foto, un movimiento) y crea un objeto nuevo, por lo que todos los consumidores se re-renderizan.

**Propuesta:** extraer a `src/domain/` funciones puras y testeadas:

```
src/domain/
  finances/aggregate.js     # buildFinances(expenses, incomes)
  finances/metrics.js       # totales ARS/USD, visibilidad, refunds
  creditCards/normalize.js  # pagos legacy, sin deep clone
  plants/group.js
```

`App.js` solo debería orquestar auth + suscripciones + loading.

#### A2 — Páginas monolíticas (P1/P2)

| Archivo | Líneas | Riesgo |
|---|---:|---|
| `src/pages/plants/Plant.jsx` | 1.128 | Toda la pantalla mobile, carrusel, popover y cálculo de etapas |
| `src/components/plants/PlantEvolutionChart.jsx` | 997 | Chart + DOM + anotaciones |
| `src/pages/basics/Login.jsx` | 942 | Login/registro/reset en un archivo |
| `src/pages/plants/NuevaSolucion.jsx` | 915 | Wizard completo + cálculo de dosis |
| `src/components/plants/PlantDesktop.jsx` | 909 | Dashboard desktop completo |
| `src/pages/finances/NewTransaction.jsx` | 875 | Wizard + persistencia |
| `src/pages/plants/LogPlantaWizard.jsx` | 832 | Wizard + persistencia |
| `src/pages/basics/Perfil.jsx` | 826 | Pantalla legacy con cálculos duplicados |

No es urgente partirlas todas, pero **`Plant.jsx` y `NewTransaction.jsx` son las de mayor retorno**: concentran bugs y son difíciles de testear.

#### A3 — Estado derivado duplicado (P1)

- `Habits.jsx` guarda `habits`, `completedHabits` y `habitEvents` en estado y los sincroniza con efectos (`src/pages/habits/Habits.jsx:32-94`). Cada cambio de datos dispara 2–3 renders extra.
- `HabitDetail.jsx` copia `habit`, `completionHistory` y `stats` a estado dentro de un `useEffect` (`src/components/habits/HabitDetail.jsx:41-75`).
- `Perfil.jsx` recalcula finanzas con reglas propias (`src/pages/basics/Perfil.jsx:46-146`).

**Propuesta:** derivar con `useMemo` desde `userData` (como ya hacen `Home` y `Jardin`) y eliminar los estados espejo. Es la diferencia entre una página que renderiza una vez y otra que renderiza tres.

#### A4 — Reglas de negocio y helpers duplicados (P2)

| Duplicado | Copias |
|---|---|
| `toDate` / `fromDate` (DD/MM/YYYY ↔ Date) | `NewTransaction`, `TarjetasPaymentWizard`, `Exchange`, `DepositFundWizard`, `WithdrawFundWizard` |
| `formatDate` (DD/MM/YYYY) | `NewPhoto`, `CambiarEtapa`, `ArchivarPlanta`, `NuevaPoda`, `NuevoInsecticida`, `NewPlant`, `NuevoTransplante`, `Perfil` |
| `formatARS` / `formatUSD` | `NewTransaction`, `Exchange`, `exchangesHelpers`, `SavingsDesktop` |
| `parseDateStr` | `NewTransaction`, `NuevaSolucion` |
| `getCategoryIcon` | `src/utils.js:92` y `src/components/finances/financesHelpers.jsx:26` (implementaciones distintas) |
| `convertToDetailedDate` | `src/utils.js:171` y `src/components/plants/plantsHelpers.jsx:121` |

Además, `src/utils.js` **importa iconos de MUI y devuelve JSX** (`src/utils.js:1-10, 92-121`), por lo que no es un módulo puro y arrastra React/MUI a cualquier consumidor. Conviene separar:

```
src/utils/date.js      # parseDate, toISODate, addMonths, formatDisplayDate
src/utils/money.js     # formatAmount, formatARS/USD, parseAmount
src/utils/images.js    # compressPhoto, blobToDataUrl
src/components/finances/categoryIcons.jsx
```

#### A5 — Documentación desactualizada y peligrosa para las reglas (P1)

`CLAUDE.md:88` documenta la base como:

```
users/{uid}/finances/...
```

Pero el código real escribe en:

```
/{uid}/expenses
/{uid}/incomes
/{uid}/creditCards
/{uid}/savings
/{uid}/savingsFunds
/{uid}/plants
/{uid}/habits
/{uid}/exchanges
/{uid}/config
```

`src/services/database.js:14-18` devuelve `${uid}/${path}`, sin el prefijo `users/`. Si alguien escribe las reglas siguiendo el doc, **protege un árbol que no existe** y deja el real sin cubrir. También `CLAUDE.md` describe `users/{uid}/summaries/` para Storage, que sí es correcto, pero los paths de Storage son inconsistentes (ver §8).

**Acción:** actualizar el doc con el mapa real y agregar un `DATA_MODEL.md` corto que sea la fuente de verdad.

#### A6 — Código muerto (P2)

Hay ~2.000 líneas en componentes que ya no se importan:

`TransactionsTabs.jsx` (763), `PlantEventDialog.jsx` (435), `PlantHero.jsx` (230), `PlantStageCards.jsx` (229), `PlantMeasurementsChart.jsx` (104), `PlantTimelineInline.jsx` (93), `MonthGrid.jsx`, `AditiveAccordion.jsx`, `ActionsTabsList.jsx`, `CardHeaderFinances.jsx`, `ModuleCard.jsx`, `Amex/Mastercard/VisaIcon.jsx`, más `src/logo.svg` y `src/App.css` (importado pero sin uso real).

También hay exports sin call sites: `removePlant`, `removeExpense`, `updateExpense`, `removeIncome`, `updateIncome`, `updateReminder`, `setTheme`, `setPrivacyConfig`, `getStoredFcmToken`, `onForegroundMessage`, `applyCarMaintenancePending`, `setCarMaintenance*`, `formatMinutesToHours`, `getPreviousMonday`.

Caso aparte: `Jardin.jsx:73` lee `userData.plants.archived`, pero `filterData` no incluye ese nodo y ningún servicio escribe ahí. Es código legacy que puede confundir (parece soportado y no lo está).

No afectan el bundle si no se importan, pero confunden y envejecen. Borrarlos es un quick win.

#### A7 — Sin Error Boundary ni observabilidad (P1)

No hay `ErrorBoundary`. Un error de render (por ejemplo, una fecha con formato inesperado) desmonta toda la app y deja pantalla en blanco. Tampoco hay reporte de errores (Sentry o similar).

**Propuesta:** boundary por ruta con botón “Volver al inicio” y, opcionalmente, un reporter liviano. Dado que es una app personal, un boundary + logs locales ya cambia la experiencia.

#### A8 — CRA está en fin de vida (P2)

`react-scripts@5.0.1` está sin mantenimiento; arrastra la mayoría de las 89 vulnerabilidades de `npm audit` y hace difícil el code splitting fino. No es urgente, pero el mediano plazo razonable es **Vite** (build más rápido, chunks nativos, menos tooling). Si se migra, hacerlo después de estabilizar la capa de datos.

---

## 5. Capa de datos (RTDB): el núcleo de la auditoría

### 5.1 Cómo funciona hoy

`subscribeToUserData` (`src/services/database.js:68-73`) abre un `value` listener en `/{uid}`. El callback recibe el árbol entero, `App.filterData` lo recorre y `setUserData` reemplaza el objeto global.

Implicancias reales (sin exagerar):

- **Carga inicial, reload y reconexión**: se descarga el árbol completo del usuario (finanzas + historial de plantas + hábitos + historiales de ahorro).
- **Cada evento**: el SDK entrega el snapshot completo al callback; `filterData` vuelve a recorrer **todos** los movimientos y clona **todas** las tarjetas, aunque el cambio haya sido un hábito.
- **Cada evento**: `setUserData` crea un objeto nuevo y re-renderiza los 45 componentes que hacen `useStore()` sin selector, más los charts montados.
- **Sin aislamiento de fallas**: si una parte del árbol tiene un formato raro, falla el modelo completo.
- **Sin paginación**: no hay forma de cargar solo el año actual o solo las plantas activas; el modelo no lo permite.

No es que cada escritura descargue todo por red (el SDK manda deltas), pero **sí procesa y renderiza todo**. El costo crece con el historial, no con el cambio.

### 5.2 Impacto esperado al crecer

Ejemplo conservador: un árbol de 3 MB, 50 escrituras/día y 5 aperturas/día.

- 5 aperturas × 3 MB × 30 = **450 MB/mes** solo de carga inicial.
- 50 eventos × parseo de 3 MB = **150 MB/mes de CPU/JSON** en el cliente.
- En mobile, un parseo de 3 MB + re-render de charts puede ser un jank visible de 100–300 ms por interacción.

No es un problema de cuota todavía; es un problema de **latencia percibida y de techo de crecimiento**.

### 5.3 Modelo de datos: duplicaciones que hay que declarar

| Dato | Dónde vive | Duplicado en |
|---|---|---|
| Compra con tarjeta | `creditCards/transactions/{cardId}` | `expenses` (con `excludeFromTotal: true`) |
| Pago de tarjeta | `creditCardPayments/{YYYY-MM}` | `creditCards/{id}/payments/{YYYY-MM}` + `expenses` por cuota |
| Saldo de ahorro | `savings/amountARS` / `amountUSD` | Suma implícita de `amount*History` |
| Saldo de fondo | `savingsFunds/{id}/balance` | Suma implícita de `savingsFunds/{id}/history` |
| Pago pendiente | `expenses` con `pendingImpact` | `creditCardPayments` / `cards/*/payments` |

La denormalización es razonable para RTDB (evita queries), pero **hay que definir la fuente de verdad** y qué campos son derivados. Hoy no está escrito en ningún lado, y por eso aparecen divergencias.

**Recomendación:** documentar en `DATA_MODEL.md`:
- fuente de verdad por entidad,
- campos derivados y quién los escribe,
- invariantes (ej. `savings.amountARS === suma histórica`),
- job/migración de reconciliación si alguna vez se rompe.

### 5.4 Fechas: DD/MM/YYYY no se puede consultar (P1 estructural)

La mayoría de las fechas se guardan como `DD/MM/YYYY` (`getDate()` en `src/utils.js:157`). Las tarjetas usan ISO en `dates`, pero los movimientos no.

Consecuencias:

- No se puede hacer `orderByChild('date')` + `startAt/endAt` por año/mes: el orden lexicográfico de `DD/MM/YYYY` es por día.
- No se puede paginar historial por fecha.
- Cada vista parsea strings con criterios distintos (`parseDate` tolerante, `split('/')` rígido, `new Date(dateStr)` UTC).
- Un dato con otro formato puede tirar `App.filterData`: `transaction.date.split('/')` (`src/App.js:35`) asume tres partes; si llega `2026-10-27`, `month`/`year` son `undefined` y el `push` sobre `months[undefined].data` lanza.

**Propuesta por fases:**

1. Agregar `dateISO` (o `dateKey`) en cada escritura nueva, sin romper lo existente.
2. Migración única de datos viejos (script) y backfill.
3. Usar `orderByChild('dateISO')` para cargar por año/mes cuando haga falta (requiere `.indexOn: ["dateISO"]` en las reglas).
4. Recién entonces, cambiar la UI a ISO interno y formatear al mostrar.

Mientras tanto, **usar `parseDate()` en todos lados** y descartar datos inválidos con log, nunca asumir `split('/')`.

### 5.5 Optimización de lecturas: plan incremental

#### Fase 1 — Suscripciones por dominio (bajo riesgo, alto impacto)

Mantener el shape de `userData` para no tocar 45 componentes, pero alimentarlo por slices:

```
expenses, incomes, creditCards, savings, savingsFunds,
plants/active, plants/history, habits, exchanges, config
```

Cada listener actualiza solo su parte:

```js
// database.js
export const subscribeToUserPath = (path, callback, onError) => {
  const ref = database.ref(`${requireUid()}/${path}`);
  const handler = (snapshot) => callback(snapshot.val());
  ref.on('value', handler, onError);
  return () => ref.off('value', handler);
};

// App.js
setUserData(prev => ({ ...prev, finances: buildFinances(nextExpenses, prev.incomes) }));
```

Ventajas:
- Un cambio de hábito no reconstruye finanzas ni plantas.
- Se pueden estabilizar referencias (`prev.plants === next.plants`) y evitar renders.
- `filterData` se parte en funciones puras por dominio y se testea.

Es un refactor acotado a `App.js` + `database.js` + store; los componentes siguen igual.

#### Fase 2 — Carga por ruta / dominio (medio)

Solo suscribir lo que la pantalla necesita:

- Home: `expenses`, `incomes`, `creditCards`, `savings`, `config`.
- Finanzas/Tarjetas: lo anterior + `creditCardPayments`.
- Plantas: `plants/active`, `ambientes`, `aditives`, `plan` (historial al abrir Archivo).
- Hábitos: `habits`.
- Ahorros: `savings`, `savingsFunds`.

Implementado como hooks de dominio (`useFinances`, `usePlants`, etc.), que era el siguiente paso que ya figura en `CLAUDE.md:851`. El store cachea y mantiene el listener mientras la sesión viva; al volver a una pantalla no se re-descarga.

#### Fase 3 — Historial bajo demanda y paginación (mayor)

- `plants/history` solo al entrar a la pestaña Archivo.
- Movimientos por año (`dateISO` + `orderByChild` + `limitToLast`).
- `creditCards/transactions` por tarjeta y período, no todo el historial.
- Opcional: contadores/agregados materializados por mes si el volumen lo justifica.

#### Fase 4 — Limpieza de `filterData`

- Sacar `JSON.parse(JSON.stringify(data.creditCards))` (`src/App.js:175`): normalizar pagos legacy en un selector o en una migración, no clonar todo por evento.
- No mutar el snapshot con `transaction._key`; mapear a `{ id, ...tx }`.
- Mover `normalizeHarvestedAmbientes` (`src/App.js:261-264`) a una migración de una sola vez o a un `useRef` que corra una vez por sesión y solo si `plants` cambió. Hoy escanea todas las plantas en cada evento.
- Incluir `displayName`/`photoURL` si se van a seguir leyendo desde `userData` (`src/App.js:198-208` no los devuelve; `Perfil` los usa como fallback).

### 5.6 Optimización de escrituras: tabla de flujos

| Flujo | Escrituras hoy | Problema | Propuesta |
|---|---|---|---|
| Gasto/ingreso efectivo | `addExpense`/`addIncome` **sin await** + `updateSavingsWithHistory` | 2 ops, no atómicas; éxito antes de confirmar | 1 `bulkUpdate` con key generada + `await` |
| Gasto tarjeta en N cuotas | `2 × N` writes **sin await** (`NewTransaction.jsx:358-372`) | Hasta 24 round-trips y 24 eventos del listener global; fallo parcial; redondeo y fechas | 1 `bulkUpdate` con 2N keys; ajustar última cuota; clamp de fecha |
| Exchange | 1 `addExchange` + 2 `updateSavingsWithHistory`, **ninguna await** (`Exchange.jsx:161-176`) | Puede guardar exchange sin mover saldos | 1 `bulkUpdate` con exchange + ARS + USD + historiales |
| Pago de tarjeta | 1 `bulkUpdate` (`TarjetasPaymentWizard.jsx:202`) | ✅ atómico | Mantener; corregir pago parcial (§6) |
| Cuota pendiente | savings update + expense update (`finances.js:24-40`) | Si falla el segundo, el pending sigue y se puede cobrar dos veces | 1 `bulkUpdate` |
| Archivar planta | `write(history)` + `remove(active)` (`plants.js:78-79`) | Si falla el remove, duplica la planta | `bulkUpdate({ history, active: null })` |
| Volumen de maceta | `transaction()` sobre **toda la planta** (`plants.js:63-69`) | Sube/baja todo el historial por un campo | `update('.../potVolume', volume)` |
| Solución/poda/insecticida/trasplante multi-planta | N escrituras (secuenciales en `NuevaSolucion.jsx:391` y `LogPlantaWizard.jsx:317-330`; en paralelo con `Promise.all` en poda/insecticida/trasplante; trasplante además suma 2N por el volumen) | N round-trips y aplicación parcial | `bulkUpdate` con una key por planta y volumen |
| Fotos | 2 uploads + N activity writes (`photoUploadQueue.js:75-87`) | Muchas escrituras por lote | 1 `bulkUpdate` para todas las actividades del shot |
| Backup | `read('')` + upload (`Configuracion.jsx:191`) | Relee todo el árbol aunque ya está en memoria | Exportar desde el store o reutilizar snapshot; retención |

> Regla general: **toda mutación que toque más de un path debe ser un `bulkUpdate` y debe esperarse**. RTDB lo garantiza atómico del lado del servidor.

### 5.7 Atomicidad, saldos y concurrencia

`updateSavingsWithHistory` calcula el nuevo saldo con `currentBalance` que pasa el componente (`savings.js:23-38`). Eso evita una lectura, pero el saldo es el del render, no el del servidor:

- Si hay otra pestaña/dispositivo, o una escritura previa que aún no llegó, el nuevo total parte de un valor viejo.
- `transferToFund` (`savings.js:52-76`) y `buildPaymentUpdates` (`creditCardsHelpers.js:498`) tienen el mismo supuesto.
- `applyCarMaintenancePending` (`savings.js:87-94`) transacciona el nodo `savings` completo (con historiales), no solo los dos campos que necesita.

Para una app personal el riesgo es bajo, pero es exactamente el tipo de bug que aparece “una vez cada tanto” y es difícil de explicar. Opciones:

1. **Corto plazo:** usar `transaction()` sobre `savings/amountARS` (o el nodo `savings` si se necesita el historial en la misma operación) y luego escribir el historial. Al menos el saldo es correcto.
2. **Mediano plazo:** mover la mutación a una Cloud Function idempotente (recibe `delta` y `requestId`, actualiza saldo + historial).
3. **Largo plazo:** historial como fuente de verdad y saldo derivado/reconciliado.

### 5.8 Borrados: huérfanos y pérdida de datos

| Acción | Qué borra hoy | Qué deja atrás | Riesgo |
|---|---|---|---|
| Eliminar tarjeta (`CreditCardDetail.jsx:92`) | `creditCards/{id}` | `creditCards/transactions/{id}`, gastos/pagos asociados, PDFs en Storage | Datos huérfanos que se siguen descargando; historial inconsistente |
| Eliminar fondo (`Savings.jsx:44`) | `savingsFunds/{id}` | El saldo del fondo **no vuelve a savings**; historial del fondo se pierde | **Pérdida de dinero visible** |
| Eliminar hábito (`habits.js:7`) | `habits/{id}` | Entradas en `habits/completed/{date}/{habitId}` | Datos huérfanos; conteos y backups crecen |
| Reemplazar foto de perfil / PDF / backup | Escribe el nuevo | Archivos viejos en Storage | Cuota de Storage crece sin límite |

**Propuesta:**
- Fondo con saldo > 0: bloquear el borrado o devolver el saldo a savings en un `bulkUpdate`.
- Tarjeta: decidir política (archivar vs borrar) y limpiar `transactions` + `expenses` asociados o moverlos a un nodo histórico.
- Hábito: borrar en cascada sus completions o dejar un tombstone.
- Storage: lifecycle rule para backups y limpieza de PDFs/fotos reemplazadas.

Casos menores del mismo patrón: eliminar un ambiente deja `plants.active[*].ambienteId` apuntando a un ID inexistente (la UI lo muestra como “Sin ambiente”, pero el dato queda sucio), y eliminar un nutriente deja referencias en `plants/plan`. No rompen la app; conviene limpiarlas o documentarlas.

### 5.9 Errores, loading y offline

`subscribeToUserData` no pasa callback de error a `ref.on('value', handler)` (`database.js:72`). Si las reglas niegan la lectura o falla la red de forma definitiva, `isLoading` queda en `true` para siempre y el usuario ve el splash sin explicación.

**Propuesta:** `ref.on('value', handler, onError)`, estado `dataError` en el store y pantalla de error con reintento/logout.

Además, varios flujos hacen `catch {}` o `catch (err) {}` y muestran éxito igual:

- `DepositFundWizard.jsx:83`, `WithdrawFundWizard.jsx:84`, `CreateFundWizard.jsx:51`, `EditarFondo.jsx:60`.
- `FinancesTransactionsList.jsx:70-72` y `PendingPaymentsPanel.jsx:39-41` (pago de cuota).
- `App.js:263` (normalización) y `App.js:227` (dólar).

En dinero, **nunca** conviene silenciar: mostrar error y no marcar la operación como exitosa.

Relacionado: `App.js:224-227` pide la cotización del blue una sola vez por login y, si falla, deja `dollarRate` en `null` (las vistas usan `rate || 1`). Un error de red silencioso hace que las conversiones USD se muestren a 1:1. Conviene cachear la última cotización, indicar “cotización no disponible” y/o permitir cargarla a mano.

---

## 6. Correctitud funcional detectada

Estos son bugs concretos, independientes de la arquitectura.

### 6.1 Las transacciones en USD no entran en los totales principales (P1)

En `NewTransaction`, para USD:

```js
const amountInARS = currency === 'ARS' ? parsedAmount : 0; // USD → 0
const amountInUSD = currency === 'USD' ? parsedAmount : parsedAmount / rate;
```

Se guarda `amount: 0` y `amountUSD: X`. Todos los totales principales suman **solo `amount`**:

- `Home.jsx:28-37` (gastos/ingresos del mes),
- `Home.jsx:83-104` (categorías),
- `Finances.jsx:24-41` (total y categorías),
- `financesMetrics.js:11-74`,
- `Perfil.jsx:46-146`.

Resultado: un gasto o ingreso en USD **desaparece de los KPIs y del gráfico de categorías**. La lista lo muestra y `App.js` calcula un `months.totalUSD` correcto, pero las páginas no lo usan para el total principal.

Las variantes de cálculo ya divergen entre sí:

| Vista | Futuros | Refunds | Ocultos | USD |
|---|---|---|---|---|
| `App.filterData` | Incluye | Resta | Incluye salvo `excludeFromTotal` | Solo en `totalUSD` |
| `Home` | Excluye | Resta | Excluye | **No** |
| `Finanzas` (`calcMonthlyData`) | Excluye | Resta | Excluye | **No** |
| `Perfil` | Incluye | **No resta** | Excluye | **No** |

**Propuesta:** definir una política única:
- total ARS = `amount + amountUSD * valorUSD` para transacciones USD (o excluir USD explícitamente y mostrar un KPI aparte), y
- total USD = suma de `amountUSD` (no `total / cotización actual`).

Implementarlo en un selector de dominio y reemplazar las 4–5 copias.

### 6.2 Pago parcial de tarjeta marca la tarjeta como pagada (P1)

`TarjetasPaymentWizard` permite editar el monto a pagar (`selectedAmount`, `TarjetasPaymentWizard.jsx:94-96`) pero `buildPaymentUpdates` registra en cada tarjeta **el total completo del período**:

```js
updates[`creditCards/${card.id}/payments/${paymentMonthKey}`] = {
  amount: cardAmount, // total de la tarjeta, no lo pagado
  ...
};
```

Home y Tarjetas consideran pagada la tarjeta con `!!card.payments?.[monthKey]`. Si el usuario paga menos que el total, la app muestra la tarjeta como pagada y descuenta solo lo pagado de ahorros.

Además, `creditCardPayments/{YYYY-MM}` es un único registro por mes: un segundo pago parcial **pisa** el anterior.

**Propuesta (elegir una):**
- **Simple:** deshabilitar la edición del monto (pagar siempre el total) y mostrar por qué.
- **Correcta:** guardar `paidAmount` por tarjeta, permitir pagos parciales acumulativos y calcular `paid` comparando `paidAmount >= total`; usar una key por pago (`creditCardPayments/{YYYY-MM}/{paymentId}`) en vez de un registro único.

### 6.3 Cuotas: desborde de fecha y redondeo (P1)

En `NewTransaction.jsx:356-361`:

```js
const d = new Date(baseDate);
d.setMonth(baseDate.getMonth() + i);
```

Si la compra es el 31 de enero, la cuota 2 cae el **3 de marzo** (JavaScript desborda febrero). Es un bug clásico de fin de mes.

Además, cada cuota se redondea por separado (`354-355`) sin ajustar la última; la suma puede diferir centavos del total.

**Propuesta:**

```js
const addMonthsClamped = (date, i) => {
  const target = new Date(date.getFullYear(), date.getMonth() + i, 1);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  return new Date(target.getFullYear(), target.getMonth(), Math.min(date.getDate(), lastDay));
};
```

Y calcular la última cuota como `total - sumaDeLasAnteriores`.

### 6.4 Devoluciones incompletas (P2)

`ProcesarDevolucion` solo opera en ARS y sobre `expenses`:

- `originalAmount = tx.amount` → para una transacción USD es 0, así que no se puede devolver.
- No toca `creditCards/transactions`, por lo que una compra con tarjeta devuelta sigue sumando en el período de la tarjeta.
- Solo guarda un `refundAmount`; una segunda devolución parcial pisa la anterior.

**Propuesta:** soportar moneda y tarjeta, o restringir la UI explícitamente a “devolución de gasto en efectivo ARS”. Documentar la limitación.

### 6.5 Hábitos: fechas UTC y rachas (P1)

`habits/completed` usa claves `YYYY-MM-DD` locales, pero `HabitDetail` las parsea con `new Date('YYYY-MM-DD')`, que JavaScript interpreta como **UTC**:

```js
const completionDate = new Date(sortedHistory[i].date); // 00:00 UTC
const today = new Date(); today.setHours(0,0,0,0);       // 00:00 local
```

En Argentina (UTC−3), `completionDate` cae el día anterior a las 21:00, así que **nunca** coincide con `today`/`yesterday`: la racha actual da 0. `formatFullDate` también muestra el día anterior.

Además, `longestStreak` se inicializa con `habitData.streak || 0` y nunca se recalcula; `habit.streak` solo se inicializa en 0 y no se actualiza. Por eso Perfil muestra rachas en 0 (`Perfil.jsx:181-189`).

**Propuesta:** parsear fechas de día con componentes locales (reutilizar `parseDate` de `utils.js`) y calcular ambas rachas en un helper puro testeado. Persistir la racha solo si se necesita para otras pantallas; si no, derivarla.

### 6.6 Eliminar un fondo con saldo borra el dinero (P1)

`removeFund` (`savings.js:47`) borra el nodo, pero el saldo del fondo había salido de `savings` al depositar. Al eliminarlo:

- el dinero no vuelve a `savings`,
- el historial del fondo se pierde,
- el total de fondos baja sin contrapartida.

**Propuesta:** si `balance > 0`, ofrecer “retirar todo y eliminar” (transferencia atómica a savings) o bloquear la acción. Nunca borrar saldo sin preguntar.

### 6.7 Un dato con fecha inválida puede tirar la app (P1)

`App.filterData` asume `DD/MM/YYYY` (`src/App.js:35`, `App.js:133`). Un registro con ISO o con separadores distintos hace `month/year = undefined` y rompe el arranque completo. Lo mismo aplica a exchanges.

**Propuesta:** validar con `parseDate` y saltar/loguear el registro inválido; agregar test con fechas ISO, vacías y basura.

---

## 7. Performance de render y bundle

### 7.1 Bundle: 1.06 MB gzip en un solo archivo

El build genera:

- `main.*.js`: 3.9 MB raw / **1.06 MB gzip**,
- un chunk de 4.4 KB,
- **cero chunks por ruta**.

Todo se carga junto: las 105 rutas, ApexCharts, Framer Motion, MUI, SweetAlert2, DatePickers y Firebase compat. En un móvil de gama media, eso es parseo y ejecución antes de poder interactuar. El propio build lo marca:

> “The bundle size is significantly larger than recommended.”

**Propuesta:**

1. **Route-level lazy loading** con `React.lazy` + `Suspense` en `AppRoutes`. Es la mejora de mayor retorno y no requiere reescribir páginas.
2. Mantener `Login` y `Home` eager si se quiere evitar flash; el resto lazy.
3. Incluso con Home eager, los charts están below the fold: lazy-load `HomeCharts` (y con ellos ApexCharts) para sacarlos del critical path.
4. Separar `sweetalert2` (solo `Plant.jsx`) y los charts por página.
5. Medir con `source-map-explorer` o `webpack-bundle-analyzer` después del cambio.
6. Largo plazo: Vite + Firebase modular (hoy `firebase/compat` impide tree-shaking).

Objetivo razonable: **< 600–700 KB gzip** iniciales, con charts y wizards en chunks aparte. Medir antes/después; MUI y Framer Motion marcan el piso.

### 7.2 Source maps en producción (P2 — corregido en Fase 0)

El build sigue generando `main.*.js.map` de **12 MB**, pero `firebase.json` ya excluye `**/*.map`, así que no se despliega. Si se quiere evitar también el archivo local, usar `GENERATE_SOURCEMAP=false` en el build de producción.

### 7.3 Render: carruseles que montan 3 pantallas completas

- `Finances.jsx:228-237`, `CreditCards.jsx:251`, `Exchanges.jsx:242` y `Plant.jsx:1024-1071` montan **tres paneles** (anterior/actual/siguiente) para el carrusel.
- En `Plant`, cada panel es un `MobilePlantPanel` completo con `PlantEvolutionChart` (`PlantEvolutionChart.jsx:992`): en mobile hay **3 charts de Apex vivos a la vez**.

No es solo memoria: cualquier actualización del store re-renderiza los tres. En un wizard abierto encima, la pantalla de fondo sigue montada y se re-renderiza con cada escritura.

**Propuesta:** para los paneles vecinos, renderizar una versión liviana (skeleton/hero sin chart ni timeline) y montar el chart solo en el panel central. El swipe sigue funcionando y baja el costo drásticamente.

### 7.4 Opciones de charts recreadas en cada render (P2)

`HomeCharts.jsx:29-85`, `FinancesCharts.jsx:51`, `CreditCardPaymentsChart.jsx:57` y `FundEvolutionChart.jsx:22` construyen `options` en el cuerpo del componente. ApexCharts compara opciones y redibuja; en un re-render global eso se nota.

**Propuesta:** `useMemo` para `options` y `series`, con `theme`/`isMobile`/datos como dependencias. `PlantEvolutionChart` ya lo hace bien; replicar.

### 7.5 Store sin selectores ni memo (P2)

- 45 `useStore()` sin selector (línea base): cualquier cambio de `userData`, `dollarRate` o `isLoading` re-renderiza a todos. En Fase 0, 43 pasaron a selectores; `App` conserva el hook completo porque necesita todo el estado.
- 0 `React.memo` en 162 componentes.

**Propuesta:** hooks de dominio con selectores:

```js
export const useFinances = () => useStore(s => s.userData.finances);
export const useSavings  = () => useStore(s => s.userData.savings);
```

Después de partir las suscripciones por slice, las referencias se mantienen estables y `React.memo` empieza a servir. Sin lo primero, memoizar no ayuda porque `userData` cambia entero.

### 7.6 Lo que ya está bien

- `Home.jsx:132-191` calcula todo el dashboard en un solo `useMemo`; es el patrón a seguir.
- `useDeferredAfterPaint` para charts de fondos.
- Compresión y thumbnails de imágenes.
- Cola de fotos fuera del ciclo de render.

---

## 8. Seguridad y operación

> Esta sección se complementa con la revisión de seguridad dedicada. Los puntos marcados “no verificable” dependen de configuración que no está en el repo.

### 8.1 Reglas de RTDB y Storage (P0 operativo — creadas en Fase 0, pendiente deploy)

Antes de Fase 0 no existían `database.rules.json` ni `storage.rules` en el repositorio, y `firebase.json` no tenía secciones `database` ni `storage`. Eso impedía revisar si cada usuario solo accedía a `/{uid}` y hacía que un `firebase deploy` no desplegara reglas.

**Estado actual:** los tres archivos existen (`database.rules.json`, `storage.rules`, `firebase.json`) y las reglas cubren:

- RTDB: `auth != null && auth.uid == $uid` para `/{uid}/...` y `notifications/{uid}/...`.
- Storage: `profileImages/{uid}/...`, `users/{uid}/plants/...`, `users/{uid}/summaries/...` y `backups/{uid}/...`.
- Validación de tipo/tamaño en Storage (imágenes y PDF ≤ 10 MB, JSON de backup ≤ 50 MB).
- Denegación explícita de cualquier path fuera de los anteriores.

**Pendiente crítico:** desplegarlas (`firebase deploy --only database,storage`) y probarlas con el emulador antes de confiar en ellas. No se desplegaron en esta sesión porque el entorno no tiene Firebase CLI ni Java. Si las reglas actuales en consola eran abiertas, el deploy las reemplaza; si el árbol real no es `/{uid}`, hay que ajustarlas antes.

**Ojo con el path:** `CLAUDE.md` dice `users/{uid}/finances`, pero RTDB usa `/{uid}/expenses`. Las reglas cubren el path real.

### 8.2 Paths de Storage inconsistentes (P2)

| Tipo | Path |
|---|---|
| Foto de perfil | `profileImages/{uid}/...` |
| Fotos de plantas | `users/{uid}/plants/{plantId}/images/...` |
| Resúmenes PDF | `users/{uid}/summaries/...` |
| Backups | `backups/{uid}/...` |

Las reglas tienen que cubrir tres raíces distintas; es fácil olvidar una. Unificar en `users/{uid}/profile`, `users/{uid}/plants`, `users/{uid}/statements`, `users/{uid}/backups` simplifica reglas y lifecycle.

### 8.3 Backups: datos sensibles sin retención ni restore (P1)

`createBackup` (`Configuracion.jsx:189-217`) lee **todo el árbol** con `getUserBackup`, lo serializa y lo sube a `backups/{uid}/backup_*.json`, todos los días si el auto-backup está activo.

Problemas:
- Crecimiento indefinido de Storage (no hay lifecycle).
- No hay UI para listar/restaurar backups; solo se descarga el manual.
- El JSON contiene todas las finanzas, plantas y hábitos. Las reglas de Storage son la única protección.
- `uploadBackup` ya setea `contentType: application/json` y `cacheControl: no-store` (Fase 0).

**Propuesta:** retención (últimos N o 30 días) vía lifecycle de GCS o una Function; definir si el backup es “export manual” o “restore real” y completar el flujo.

### 8.4 Source maps y headers (P2 — corregido en Fase 0)

- `firebase.json` ya excluye `**/*.map` de Hosting.
- Se agregaron headers: cache inmutable para `static/**`, no-cache para `index.html` y el service worker, más `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options` y HSTS.
- CSP es más delicada por Apex (estilos inline), Firebase y `dolarapi`; se puede evaluar después.

### 8.5 Dependencias (P1/P2)

`npm audit` reporta 84 vulnerabilidades (3 críticas, 42 altas) después de los upgrades de Fase 0 y el override de `websocket-driver@0.7.5`. La mayoría vienen de `react-scripts`/webpack/jest (tooling de build, no runtime), pero hay que separar:

- **Runtime relevante:** `react-router-dom` ya está en `6.30.6` (corrige los CVEs de open redirect/XSS de 6.22.3).
- **Firebase** ya está en `10.14.1` (misma major); `websocket-driver` está forzado a `0.7.5` vía `overrides`.
- **Tooling:** la solución de fondo es migrar de CRA a Vite; mientras tanto, no exponer `webpack-dev-server` fuera de localhost.
- **Functions:** 0 vulnerabilidades. Bien.

Actualizaciones seguras pendientes dentro de major: `@mui/material@5.18`, `@mui/icons-material@5.18`, `@mui/x-date-pickers@7.29`, `sweetalert2@11.26`. No saltar a MUI 9/React 19/Firebase 13 sin una migración planificada.

### 8.6 Functions: lo bueno y lo mejorable

Bien:
- `analyzeVoice` exige auth, restringe a `LIFETRACK_UID`, valida tamaño (5 MB), MIME y limita instancias (`analyzeVoice.js:49-98`).
- `GROQ_KEY` es secret, no env var.
- `checkReminders` lee solo `notifications/`, no el árbol de usuario; `lastSent` tampoco dispara el listener raíz (`functions/index.js:1-16`).
- `sendTestNotification` solo usa el token del usuario autenticado.

Mejorable:
- `sendTestNotification` podría restringirse al owner UID como `analyzeVoice` (hoy cualquier usuario autenticado puede enviarse un push a sí mismo; impacto bajo).
- `checkReminders` no elimina tokens inválidos (`messaging/registration-token-not-registered`); se reintenta todos los días.
- `checkReminders` recorre todos los usuarios en cada slot; con un solo usuario está bien, pero no escala a multi-usuario.
- No hay App Check; para una app personal es opcional, pero protege Functions/RTDB de abuso si la config se filtra.
- `sendTestNotification` usa `clickAction: '/gastos'` (legacy); funciona por redirect, pero conviene la ruta canónica.

### 8.7 Secretos y configuración

- La config de Firebase en `src/firebase.js` y `public/firebase-messaging-sw.js` es **pública por diseño**; no es un secreto. Lo que protege los datos son las reglas.
- `functions/.env` está ignorado y no versionado; bien.
- No hay claves privadas ni service accounts en el repo.
- La VAPID key es pública por diseño.

### 8.8 Checklist de seguridad para cerrar esta fase

- [x] Crear y versionar `database.rules.json` y `storage.rules`.
- [x] Agregar `database` y `storage` a `firebase.json`.
- [ ] **Desplegar** las reglas y probarlas con el emulador (usuario A no lee/escribe el nodo de B).
- [ ] Revisar si el registro público sigue siendo necesario; si no, deshabilitarlo.
- [x] Excluir `*.map` de Hosting.
- [x] Actualizar `react-router-dom@6.30.6` y `firebase@10.14.1`.
- [x] Agregar headers de cache/seguridad en Hosting.
- [ ] Definir retención de backups y PDFs/fotos reemplazadas.
- [ ] Evaluar App Check si la app se comparte con más usuarios.

### 8.9 Riesgo de sesión compartida en la cola de fotos (P2)

`photoUploadQueue` vive en memoria y no se limpia al cerrar sesión. Si una persona cierra sesión con fotos pendientes y otra inicia sesión en el mismo navegador, los uploads podrían ejecutarse con el uid nuevo y escribir actividades en IDs de plantas del usuario anterior. Es un caso borde (app personal), pero se resuelve fácil: `clearQueue()` en logout y validar `getCurrentUser().uid` al iniciar cada batch.

---

## 9. Testing, lint y CI

### 9.1 Cobertura actual

10 suites / 92 tests, todos verdes (8 tests nuevos de cuotas en Fase 0). Cubren muy bien:

- helpers de plantas (etapas, cosecha, RDWC, fotos),
- `buildPaymentUpdates` y pagos,
- `addMonthsClamped` / `splitInstallments` (fin de mes y redondeo),
- rutas y navegación,
- `MonthNav`, `WizardShell`, `AnimatedValue`,
- mediciones.

**No hay tests de:**

- `App.filterData` / agregados de finanzas,
- `NewTransaction` (cuotas, USD, redondeo, fechas),
- `Exchange` / transferencias de ahorro,
- `updateSavingsWithHistory` / `transferToFund`,
- reglas de visibilidad (`hiddenFromList`, `excludeFromTotal`, `pendingImpact`),
- hábitos (fechas/rachas),
- servicios de Storage y cola de fotos.

### 9.2 Estrategia recomendada

1. Extraer agregados a `src/domain/` y testearlos con datos sintéticos (ARS, USD, refunds, futuros, ocultos).
2. Tests de “composición de updates”: que `buildGastoUpdates`, `buildExchangeUpdates`, `buildRefundUpdates` devuelvan **un** objeto con todas las keys esperadas. Es el patrón que ya funcionó con `buildPaymentUpdates`.
3. Tests de fechas: 31 de enero, 29 de febrero, cambio de año, ISO vs DD/MM/YYYY, zona horaria.
4. Tests de reglas con emulador: usuario A no lee B.
5. Un smoke E2E (Playwright) de los 5 flujos de dinero.

### 9.3 Lint y CI

- ESLint: 3 problemas después de Fase 0. Queda 1 warning de dependencia de `useMemo` en `PlantTimelineInline.jsx:48` (archivo WIP) y 2 errores de regla testing-library en `WizardShell.keyboard.test.jsx:39,61` (test, no app). Los imports muertos desaparecieron al borrar los componentes dead.
- No hay script `lint` en `package.json` ni workflow de CI (no existe `.github/`).
- **Quick win:** `npm run lint`, `npm test -- --watchAll=false`, `npm run build` en CI, y un job de `npm audit` solo para runtime.

---

## 10. Roadmap priorizado

### Fase 0 — Quick wins (1–2 días)

> Estado: implementada el 2026-10-27 salvo el deploy de reglas y los tests de emulador (ver §12).

| Acción | Archivos | Impacto |
|---|---|---|
| Versionar y desplegar reglas RTDB/Storage + tests de emulador | `firebase.json`, `*.rules.json` | P0 seguridad |
| Excluir `*.map` del deploy | `firebase.json` | Peso + exposición |
| Headers de cache/seguridad | `firebase.json` | Performance + hardening |
| Upgrade `react-router-dom@6.30.6`, `firebase@10.14.1` | `package.json` | CVEs runtime |
| Memoizar `options` de charts | `HomeCharts`, `FinancesCharts`, `CreditCardPaymentsChart`, `FundEvolutionChart` | Menos redraw |
| `useStore` con selectores en páginas top | 45 call sites | Menos renders |
| Corregir fechas de cuotas y redondeo | `NewTransaction.jsx` | Bug visible |
| Bloquear/devolver saldo al borrar fondo | `Savings.jsx`, `savings.js` | Pérdida de dinero |
| Borrar código muerto listado en §A6 | varios | Mantenibilidad |

### Fase 1 — Consistencia de datos (1–2 semanas)

| Acción | Detalle |
|---|---|
| Atomicizar flujos de dinero | `NewTransaction`, `Exchange`, `impactPendingExpense`, `archivePlant`, multi-planta |
| Corregir pago parcial de tarjeta | `buildPaymentUpdates` + UI de pago |
| Selector único de totales (ARS/USD/refunds/futuros) | `src/domain/finances` + reemplazo en Home/Finanzas/Perfil |
| Corregir hábitos (fecha local + rachas) | `HabitDetail`, `habitsHelpers` |
| Cascadas de borrado | tarjeta, hábito, fondo; Storage lifecycle |
| `subscribeToUserData` con `onError` + Error Boundary | `database.js`, `App.js` |
| Tests de agregados y composición de updates | domain + services |

### Fase 2 — Escala y performance (2–4 semanas)

| Acción | Detalle |
|---|---|
| Suscripciones por slice | `App.js` + `database.js` + store; mantener shape |
| Hooks de dominio | `useFinances`, `usePlants`, `useHabits`, `useSavings` |
| Carga por ruta | Home no descarga plantas/hábitos; Plantas no descarga finanzas |
| Lazy routes + charts | `React.lazy`, `Suspense`; objetivo < 700 KB gzip |
| Paneles vecinos livianos | Finanzas y Plant carrusel |
| `dateISO` + migración + queries por año | modelo de fechas |
| Historial de plantas bajo demanda | pestaña Archivo |

### Fase 3 — Plataforma (1–2 meses)

| Acción | Detalle |
|---|---|
| Migrar CRA → Vite | build, chunks, deps, tests |
| Firebase modular | reemplazar `firebase/compat` |
| CI + E2E | lint/test/build + Playwright |
| Observabilidad | error reporting + métricas de tamaño de árbol |
| Revisar modelo de backups | restore real o export manual con retención |

---

## 11. Anexos

### 11.1 Mapa real de datos (RTDB)

```
/{uid}/
  expenses/{id}                 # gastos, incluidos espejo de tarjeta y pagos
  incomes/{id}
  creditCards/
    {cardId}/                   # metadata, dates, payments, statements
    transactions/{cardId}/{id}  # compras de tarjeta (espejo en expenses)
  creditCardPayments/{YYYY-MM}  # pago global del mes (registro único)
  savings/
    amountARS, amountUSD
    amountARSHistory/{id}, amountUSDHistory/{id}
    carMaintenance, carMaintenancePending, carMaintenancePercentage
  savingsFunds/{id}/            # balance, target, history
  plants/
    active/{id}/                # logs, images, irrigations, prunings...
    history/{id}/               # archivo
    ambientes/{id}
    aditives/{fertilizantes|insecticidas}/{id}
    plan/{etapa}/{semana}
  habits/
    {habitId}/
    completed/{YYYY-MM-DD}/{habitId}
  exchanges/{id}
  config/                       # theme, privacy, birthday, backup...
  displayName
```

Fuera del árbol: `notifications/{uid}/` (FCM token + reminders).

### 11.2 Cómo medir el problema

- En dev, loguear `JSON.stringify(data).length` y `performance.now()` alrededor de `filterData`.
- Chrome DevTools → Performance con “6x CPU slowdown” en mobile.
- Firebase Console → Realtime Database → Usage (download/load).
- Lighthouse mobile sobre el build de producción.
- `source-map-explorer build/static/js/main.*.js` para el bundle.
- Tests de reglas con `@firebase/rules-unit-testing`.

### 11.3 Evidencia principal

| Tema | Archivos |
|---|---|
| Listener global | `src/services/database.js:68-73`, `src/App.js:230-235` |
| `filterData` | `src/App.js:21-209` |
| Deep clone | `src/App.js:175` |
| Fechas rígidas | `src/App.js:35`, `src/App.js:133` |
| Escrituras no atómicas | `src/pages/finances/NewTransaction.jsx:338-386`, `Exchange.jsx:147-188`, `src/services/finances.js:16-41` |
| Pago parcial | `src/components/finances/TarjetasPaymentWizard.jsx:94-103,157-204`, `creditCardsHelpers.js:445-457` |
| Cuotas | `src/pages/finances/NewTransaction.jsx:352-372` |
| Borrados | `src/pages/finances/CreditCardDetail.jsx:89-95`, `src/pages/savings/Savings.jsx:41-45`, `src/services/habits.js:7` |
| Archivar / volumen | `src/services/plants.js:62-81` |
| Hábitos | `src/components/habits/HabitDetail.jsx:52-124` |
| USD en totales | `src/pages/finances/NewTransaction.jsx:286-287`, `src/pages/basics/Home.jsx:28-37`, `src/pages/finances/Finances.jsx:24-41` |
| Bundle/rutas | `src/navigation/routes.js:1-47`, `src/navigation/AppRoutes.jsx`, `build/static/js/*` |
| Rules/deploy | `firebase.json`, `database.rules.json`, `storage.rules` |
| Backup | `src/pages/basics/Configuracion.jsx:189-217`, `src/services/storage.js:54-60` |


## 12. Estado de implementación — Fase 0 (2026-10-27)

Implementado en esta pasada:

- **Reglas versionadas:** `database.rules.json` y `storage.rules`, más las secciones `database` y `storage` en `firebase.json`. Las reglas de RTDB aíslan `/{uid}` y `notifications/{uid}`; las de Storage cubren `profileImages/{uid}`, `users/{uid}/plants/...`, `users/{uid}/summaries/...` y `backups/{uid}` con validación de tipo/tamaño.
- **Deploy más liviano:** `**/*.map` excluido de Hosting.
- **Headers:** cache inmutable para `static/**`, no-cache para `index.html` y el service worker; `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options` y HSTS.
- **Upgrades seguros:** `react-router-dom@6.30.6` y `firebase@10.14.1`. `npm audit` bajó de 89 a 85 vulnerabilidades (4 críticas, 42 altas; la mayoría tooling de CRA).
- **Charts:** opciones y series memoizadas en `HomeCharts`, `FinancesCharts`, `CreditCardPaymentsChart`, `FundEvolutionChart` y `ExchangesDesktop`.
- **Store:** 43 componentes pasaron de `useStore()` sin selector a selectores por campo (`userData`, `dollarRate`, `setUserData`).
- **Cuotas:** fechas con `addMonthsClamped` (sin desborde de fin de mes) y montos con `splitInstallments` (la última cuota absorbe el redondeo). 8 tests nuevos.
- **Fondos:** eliminar un fondo con saldo ahora se bloquea con un mensaje; primero hay que retirar el saldo.
- **Limpieza:** se eliminaron 9 componentes muertos (~2.000 líneas). ESLint pasó de 8 a 3 problemas (los 3 restantes son 1 warning en un archivo WIP y 2 reglas de testing-library en un test).
- **Backups:** `uploadBackup` setea `contentType: application/json` y `cacheControl: no-store`, alineado con las reglas de Storage.

Pendiente inmediato:

- **No desplegué las reglas.** Antes de `firebase deploy --only database,storage`, revisar que el árbol real sea `/{uid}` y probar con el emulador. No hay Firebase CLI ni Java en este entorno, así que los tests de reglas quedaron pendientes.
- Validar manualmente login, subida de foto/PDF/backup y notificaciones después del deploy.
- `PlantTimelineInline.jsx` sigue con un warning de dependencia de `useMemo` (archivo WIP).
- Los dos errores de `testing-library/no-node-access` en `WizardShell.keyboard.test.jsx` son del test, no de la app.

Métricas después de Fase 0:

| Métrica | Antes | Después |
|---|---|---|
| Tests | 84 | **92** |
| ESLint | 8 | **3** |
| Vulnerabilidades | 89 (5 críticas) | **85 (4 críticas)** |
| Bundle gzip | 1.06 MB | 1.06 MB (+1 B) |
| Source maps desplegados | Sí | **No** |
| Reglas versionadas | No | **Sí** |

> El bundle no baja todavía porque el code splitting por ruta es Fase 2. Los memo/selectores reducen re-renders, no el peso inicial.

---

---

## 13. Estado de implementación — Fase 1 (2026-10-27)

Implementado en esta pasada:

- **Escrituras atómicas de dinero:**
  - `addCashTransaction`: gasto/ingreso + saldo + historial en un solo `bulkUpdate`.
  - `addCardPurchase`: compra en N cuotas + gastos espejo en un solo `bulkUpdate` (antes 2N escrituras).
  - `addExchangeWithSavings`: exchange + saldo ARS + saldo USD + historiales en un solo `bulkUpdate`.
  - `impactPendingExpense`: descuento de ahorros + flags del gasto en un solo `bulkUpdate`.
  - `archivePlant`: histórico + borrado del activo en un solo `bulkUpdate`.
- **Escrituras multi-planta atómicas:** solución, poda, insecticida, trasplante, logs de medición, suplementos y fotos comparten un único update por lote.
- **Totales únicos:** `src/domain/finances/aggregate.js` centraliza visibilidad (ocultos/futuros/excluidos), refunds y conversión USD. Home, Finanzas, métricas y Perfil lo consumen.
- **Hábitos:** `parseHabitDateKey` evita el corrimiento UTC; `computeHabitStreaks` calcula racha actual y más larga. `HabitDetail` y `Perfil` dejaron de depender del campo `habit.streak` (que nunca se actualizaba).
- **Borrados:** eliminar tarjeta borra también `creditCards/transactions/{id}`; eliminar hábito borra sus completions.
- **Resiliencia:** `subscribeToUserData` acepta `onError`; App muestra una pantalla de error con reintento/logout; `ErrorBoundary` global en `index.js`.
- **Fechas de entrada:** `App.filterData` usa `parseDate` y descarta registros con fechas inválidas en vez de tirar la app. Se eliminó el deep clone de tarjetas en cada snapshot.
- **Pago parcial de tarjeta:** por ahora se bloquea con un mensaje explícito; el modelo actual no soporta pagos parciales acumulativos. Queda como deuda funcional.
- **Tests:** se agregaron tests de constructores de updates, agregados de finanzas y rachas de hábitos.

Métricas después de Fase 1:

| Métrica | Antes Fase 1 | Después |
|---|---|---|
| Tests | 92 | **123** (incluye 3 de `isSafeInternalPath`) |
| Suites | 10 | **14** |
| ESLint | 3 | **3** |
| Bundle gzip | 1.06 MB | 1.07 MB (+47 B) |
| Build | OK | **OK** |

Limitaciones conscientes:

- El listener sigue siendo global (`/ {uid}`) y `App.filterData` procesa todo: eso es Fase 2.
- El pago parcial de tarjeta está bloqueado, no implementado.
- `App.filterData` todavía calcula `months.total` sumando solo `amount`; ya no lo consumen las vistas principales, pero conviene borrar ese cálculo muerto en la limpieza.
- `setPlantPotVolume` y `addPlantActivity` quedaron sin call sites tras atomizar trasplantes/logs; candidatos a borrar.
- La retención de backups/PDFs/fotos y el deploy de reglas siguen pendientes.

---

## 14. Auditoría de seguridad complementaria (2026-10-27)

Se hizo una segunda pasada enfocada en seguridad. Hallazgos principales y estado:

### Confirmado

- **Producción no está en modo test público:** RTDB sin auth devuelve 401 y Storage 403. No se pudo probar aislamiento entre dos usuarios sin crear cuentas, pero las reglas locales sí comparan `auth.uid`.
- **No hay XSS directo:** no se encontraron `dangerouslySetInnerHTML`, `innerHTML`, `eval`, `new Function` ni `document.write`. SweetAlert2 se usa con opciones estáticas.
- **`analyzeVoice` está bien:** auth, owner UID, límite de 5 MB, MIME allowlist, secreto de Groq y `maxInstances: 2`.
- **Functions:** 0 vulnerabilidades; no hay secretos de servidor en el repo.

### P0/P1 que siguen abiertos

1. **Reglas sin commitear/desplegar.** `database.rules.json` y `storage.rules` existen localmente pero están `??`; producción puede estar atrás. Además, el `firebase.json` nuevo (maps/headers) tampoco está desplegado.
2. **Registro abierto.** Si la app es single-owner, cualquier cuenta nueva puede consumir cuotas de RTDB/Storage aunque no acceda al árbol del dueño. Definir single-owner vs multi-tenant, y agregar App Check/MFA.
3. **Backups sin retención.** El JSON completo se sube a `backups/{uid}` sin lifecycle ni restore; los download URLs son bearer tokens.
4. **Validación de archivos solo cliente.** Las reglas ahora limitan tamaño y tipo raster/PDF, pero no validan magic bytes. Un PDF/objeto manipulado puede abrirse desde la app.
5. **Notificaciones:** la Function y el SW ya validan que `clickAction` sea un path interno, pero `notifications` no tiene `.validate` de cantidad/forma y `sendTestNotification` sigue desplegada sin caller.
6. **Objetos huérfanos:** borrar tarjeta no borra PDFs; cambiar foto de perfil/planta no borra la anterior; no hay lifecycle.
7. **Dependencias runtime:** queda `@firebase/firestore`/`undici` alto en Firebase 10.14.1 y `@grpc/grpc-js`; actualizar a Firebase 13 requiere migración. `react-router-dom@6.30.6` sigue moderado; el fix está en v7.18.4. Críticas restantes: tooling (form-data, proxy-addr, shell-quote).
8. **Source maps/headers en producción:** el repo ya los corrige, pero hasta deployar siguen públicos.

### Quick wins aplicados en esta pasada

- `websocket-driver` forzado a `0.7.5` con `overrides` (crítica runtime de `@firebase/database`).
- `notifications.js` exige que el `uid` recibido sea el usuario autenticado.
- `functions/checkReminders` y `firebase-messaging-sw.js` validan `redirectTo`/`clickAction` como path interno.
- `statementUtils` solo abre URLs `https` de Firebase Storage/Google Storage.
- `Layout` y `EditarTarjeta` usan `isSafeInternalPath` (rechaza `//evil.com`).
- `.gitignore` ignora `.env` y `.env.*` (mantiene `.env.example`).
- Storage: allowlist raster (`jpeg|png|webp`, sin SVG), sanitización de `plantId`/`cardId`/filename y límite de longitud.
- `firebase-messaging-sw.js` actualizado a Firebase 10.14.1 (antes 10.10.0).
- `getReminders` ahora tiene `.catch` y no deja la pantalla en un estado raro.

### Estado de métricas

| Métrica | Valor |
|---|---|
| `npm audit` frontend | **84** (3 críticas, 42 altas, 24 moderadas, 15 bajas) |
| `npm audit` functions | **0** |
| Tests | **138** en 16 suites |
| ESLint | 0 problemas |
| Bundle principal gzip | **460.94 kB** (Fase 2) |

**Conclusión:** no hay una vulnerabilidad cross-user explotable con las reglas locales, ni XSS directo. El riesgo principal es operativo: **commitear/desplegar reglas y hardening**, definir el modelo de auth y cerrar retención/validación de archivos.

---

## 15. Estado de implementación — Fase 2 (2026-10-27)

Implementado en esta pasada:

- **Carga por ruta:** App solo espera las slices de Home (`expenses`, `incomes`, `creditCards`, `savings`, `config`). Plantas, hábitos, exchanges, fondos y pagos se cargan bajo demanda con `SliceGate` + `userDataSubscriptions`; la navegación queda en transición y mantiene la pantalla anterior hasta que el dato está listo.
- **Historial de plantas lazy:** `plants/active`, `plants/history`, `plants/ambientes`, `plants/aditives` y `plants/plan` son slices separadas. El histórico se pide recién al abrir Archivo o el detalle de una planta archivada.
- **Carrusel de plantas:** los paneles vecinos ya no montan `PlantEvolutionChart`; usan un placeholder de la misma altura. En mobile queda un solo ApexCharts vivo en vez de tres.
- **Carruseles de Finanzas/Tarjetas/Exchanges:** los paneles vecinos usan `content-visibility: auto` con altura intrínseca reservada, así el navegador evita layout/paint de lo que está fuera de pantalla. Plant además evita montar ApexCharts en vecinos.
- **Swipe sin flash:** al terminar el gesto, el carrusel ya no salta al centro antes de que React commitee el mes/planta nuevo. El salto se hace en un `useLayoutEffect` después del commit, antes del paint, así no se ve el mes de origen durante un frame. También se bloquea el swipe hacia meses futuros cuando `MonthNav` está deshabilitado.
- **`dateISO`:** los nuevos movimientos, compras de tarjeta, pagos de resumen y exchanges guardan `dateISO`. Se agregó el backfill automático e idempotente (`dateISOMigration`, con marcador `config/migrations/dateISO`), `.indexOn: ["dateISO"]` en las reglas y helpers `subscribeToUserCollectionByYear`/`subscribeToUserQuery`. La agrupación ya prefiere `dateISO` cuando existe.
- **Finanzas por año:** después de la migración, App carga solo el año actual, el anterior y el siguiente mediante queries por `dateISO`. `useFinanceYears` pide años adicionales al navegar y prefetchea los vecinos. Las cuentas sin migrar siguen usando el modo full hasta completar el backfill.
- **Exchanges por año:** mismo esquema (`exchangeYears` + `useExchangeYears`), con modo full hasta que la cuenta está migrada. La pantalla pide el año seleccionado y prefetchea los vecinos.
- **Suscripciones por dominio:** `App.js` ya no escucha `/{uid}` completo. Cada slice se actualiza de forma independiente.
- **Modelo extraído y testeado:** `src/domain/userData.js` contiene `buildFinances`, `buildExchanges`, `buildPlants`, `buildCreditCards`, `buildUserData` y `emptyUserData`. Se eliminó `filterData` de `App.js` (~200 líneas).
- **Selectores por slice:** `useUserDataSlices(...)` usa `useShallow` para que un cambio de plantas no re-renderice Finanzas, y viceversa. Las pantallas principales (Home, Finanzas, Tarjetas, Plantas, Jardín, Hábitos, Ahorros y sus wizards) ya lo usan.
- **Code splitting por ruta sin flash:** las 46 páginas de `routes.js` se cargan con `React.lazy` + `Suspense`, pero `BrowserRouter` usa `v7_startTransition`: al navegar, React mantiene la pantalla anterior hasta que el chunk nuevo está listo en vez de mostrar el fallback. Además, los links precargan el chunk en hover/focus/touch y `Layout` precarga las pantallas de navegación principal en tiempo ocioso.
- **HomeCharts diferido:** `HomeCharts`/ApexCharts se piden recién cuando el bloque de gráficos está por entrar en viewport.
- **Bundle principal:** **1.07 MB → 460.94 kB gzip** (−57%). Los charts/vendor quedan en un chunk de 340 kB que se carga recién al entrar en viewport o a una pantalla con gráficos.
- **Tests:** 138 tests en 16 suites, incluyendo agregados de `userData`, mutations y migración `dateISO`.

Pendiente de Fase 2 (siguiente iteración):

- Los carruseles de Finanzas/Tarjetas/Exchanges usan `content-visibility` para no hacer layout/paint de vecinos, pero React todavía los renderiza; podar su contenido pesado queda como optimización opcional.
- `Configuracion` conserva el selector completo de `userData`; `Perfil` ya usa slices (settings/profile).

Métricas después de Fase 2:

| Métrica | Antes | Después |
|---|---|---|
| Bundle principal gzip | 1.07 MB | **460.94 kB** |
| Tests | 123 | **138** |
| Suites | 14 | **16** |
| ESLint | 3 | **0** |
| Build | OK | **OK** |

> El bundle inicial de Home ya no descarga ApexCharts hasta que el bloque de gráficos entra en viewport (o está a 200 px). En desktop puede cargar casi de inmediato porque los charts están visibles; en mobile espera al scroll.
