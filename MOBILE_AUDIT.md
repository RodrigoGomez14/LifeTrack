# Auditoría mobile — LifeTrack

> Fecha: 2026-10-26
> Alcance: todas las pantallas canónicas de `src/navigation/routes.js` (mobile < 900px).
> Objetivo: que mobile deje de ser "lo que queda del desktop" y pase a tener un
> design system propio, con la misma calidad percibida que los dashboards desktop.

---

## 1. Diagnóstico general

El desktop evolucionó a dashboards específicos (`FinancesDesktop`, `CreditCardsDesktop`,
`SavingsDesktop`, `PlantDesktop`, `ConfiguracionDesktop`, etc.). Mobile, en cambio,
quedó como el **fallback** de componentes pensados para desktop:

- Se reutilizan grids de 3 columnas, tipografías de 8–10 px, charts de 350 px y
  paddings de desktop en viewports de 320–390 px.
- Sólo hay **un breakpoint estructural** (`md`), pero no hay **tokens ni componentes
  mobile**. Cada pantalla improvisa sus tamaños.
- Varias pantallas móviles no tienen la identidad visual que sí tiene desktop
  (ej. el detalle de planta perdió hero, foto y etapa).
- Hay problemas de **tacto** (targets < 44 px), **legibilidad** (texto < 11 px),
  **densidad** (3 columnas fijas) y **descubrimiento** (acciones al final del scroll).

La buena noticia: la base es sólida (navegación única, shell con safe areas,
wizards mobile-first, `PageContainer`, `WizardShell`, `MonthNav`). No hace falta
reescribir la app; hace falta una capa mobile y una pasada pantalla por pantalla.

---

## 2. Principios del design system mobile

1. **Mobile no es desktop comprimido.** Una columna, jerarquía vertical, acciones
   al alcance del pulgar.
2. **Targets de 44 × 44 px** como mínimo para todo lo tocable.
3. **Nada de texto funcional por debajo de 11 px**; labels secundarios 11–12 px,
   cuerpo 14–16 px, títulos 18–24 px, cifras 28–34 px.
4. **Superficies, no cajas.** Cards de 16–20 px de radio, borde `divider`, sin
   sombras duras; el contraste se construye con capas y acentos.
5. **Una acción primaria por pantalla**, visible sin scroll (FAB, sticky bar o
   card destacada). Las acciones destructivas viven en menús.
6. **Listas nativas**: fila de 56–64 px, avatar/icono 40–44 px, título, metadata,
   valor y chevron. Sin `hover` como único affordance.
7. **Datos en formato "stat tile"**, no tablas. Máximo 2 columnas en mobile; si
   hay más datos, scroll horizontal o jerarquía.
8. **Charts con altura mobile** (200–260 px) y leyendas legibles; el detalle se
   consulta tocando, no leyendo un eje de 8 px.
9. **Full-bleed para navegación de período/semana**; contenido con gutter de 16 px.
10. **Estados vacíos con acción**: icono, título, explicación y botón.

---

## 3. Hallazgos transversales

### P0 — Bloqueantes de uso

| # | Hallazgo | Dónde | Impacto |
|---|---|---|---|
| 1 | Targets de 28–32 px | `WeekStrip` (círculo 28), checkbox de `HabitsDayCard` (`IconButton size=small`), `PlantCard`, `PlantRow` | Errores de toque, especialmente hábitos y navegación por día |
| 2 | Texto de 8–10 px | `WeekStrip` (días), quick actions de planta, chips de dosis, labels de `KpiTile` | Ilegible a distancia normal y con sol |
| 3 | Detalle de planta sin identidad mobile | `Plant.jsx` (rama mobile) | No se ve foto, etapa, ambiente ni genética; el usuario no sabe qué planta está mirando |
| 4 | Tarjeta de crédito sin nombre ni últimos 4 | `TarjetaVisualCard` | Con dos Visa iguales no se puede distinguir cuál es cuál |
| 5 | Charts de 350 px fijos | `PlantEvolutionChart`, `HomeCharts` | 1,5 pantallas de scroll por gráfico; empuja acciones y datos |

### P1 — Calidad percibida

| # | Hallazgo | Dónde |
|---|---|---|
| 6 | Gutters inconsistentes: algunas listas no tienen padding lateral y dependen de `mx/px` en cada card | `CreditCards` (sin gutter), `FinancesMonthSummary`, `Exchanges` |
| 7 | Grids fijos de 3 columnas con importes largos | `Savings` (3 KPIs), `FinancesMonthSummary`, `Exchanges` |
| 8 | Acciones rápidas en 4 columnas con `noWrap` | `Plant.jsx`, `QuickActions` |
| 9 | Cards con `onClick` sin rol/foco/teclado | `PlantCard`, `PlantRow`, `QuickActions`, tiles de `FundHistory` |
| 10 | Acciones primarias sólo al final del scroll | Plantas (nueva planta), Nutrientes, Hábitos |
| 11 | Empty states duplicados e inconsistentes | Plantas, Nutrientes, Hábitos, Ahorros, Exchange, Ayuda |
| 12 | `SectionCard` con header `primary.dark` pesado | Configuración mobile |
| 13 | `Perfil` no usa el design system actual y duplica Configuración | `/ajustes/perfil` |
| 14 | Carrouseles de mes sin indicador de posición | Finanzas, Tarjetas, Exchange |
| 15 | `MonthNav` reserva espacio para un "Hoy" deshabilitado en el mes actual | Todas las pantallas con período |

### P2 — Proceso

| # | Hallazgo | Impacto |
|---|---|---|
| 16 | No hay QA visual automatizado a 390/768/900 px | Las regresiones mobile se detectan tarde |
| 17 | No hay tests de componentes mobile | Cambios de layout sin red de seguridad |
| 18 | `useMediaQuery` suelto en componentes en vez de tokens compartidos | Inconsistencia de breakpoints |
| 19 | Medidas mágicas (8 px, 0.55rem, 350) repetidas | Difícil de mantener |

---

## 4. Pantalla por pantalla

> Esta tabla es el **diagnóstico inicial**. El estado de implementación está al final del documento.

Leyenda: **P0** rompe el uso · **P1** se ve mal / incómodo · **P2** detalle.

| Pantalla | Ruta | Estado mobile | Problemas principales | Prioridad |
|---|---|---|---|---|
| Home | `/` | Aceptable | KPIs 2×2 correctos pero labels 10 px; QuickActions 3 columnas con labels 0.7rem; charts 260/190 sin altura mobile; no hay hero de balance | P1 |
| Gastos | `/finanzas/gastos` | Regular | Gutter consistente; resumen con 3 métricas apretadas; buscador y filas; targets de "Pagar" chicos | P1 |
| Ingresos | `/finanzas/ingresos` | Regular | Ídem Gastos | P1 |
| Procesar devolución | `/finanzas/devoluciones` | Wizard mobile-first | Revisar targets del footer y numpad (bueno en general) | P2 |
| Nuevo movimiento | `/finanzas/movimientos/nuevo` | Wizard mobile-first | Monto 2.5rem, pasos densos; revisar teclado/scroll | P2 |
| Tarjetas | `/finanzas/tarjetas` | Regular | Card visual sin nombre/últimos 4; total del período grande; carrusel; botones 0.8rem | P0/P1 |
| Detalle tarjeta | `/finanzas/tarjetas/:id` | Regular | Header de resumen y transacciones con estilos desktop; falta jerarquía de período | P1 |
| Pagar tarjeta | `/finanzas/tarjetas/pagar` | Wizard | OK, revisar selección múltiple y targets | P2 |
| Nueva tarjeta | `/finanzas/tarjetas/nueva` | Wizard | OK | P2 |
| Editar tarjeta | `/finanzas/tarjetas/:id/editar` | Regular | `maxWidth 480` con `pt 2` sin gutter consistente | P2 |
| Subir resumen | `/finanzas/tarjetas/:id/resumen` | Wizard | OK | P2 |
| Exchange | `/finanzas/exchanges` | Regular | 3 métricas fijas; empty state grande; gutter dependía de `mx/px` | P1 |
| Nuevo exchange | `/finanzas/exchanges/nuevo` | Wizard | OK | P2 |
| Ahorros | `/ahorros` | Regular | 3 KPIs en 3 columnas (importes se cortan); FundCard con dos botones y menú; targets de acciones | P1 |
| Historial fondo | `/ahorros/:id` | Regular | Header + 2 stats + 2 tiles + chart 220 + lista; tiles de acción sin rol/foco; "+" grande como icono | P1 |
| Crear/Agregar/Retirar/Editar fondo | `/ahorros/...` | Wizard | OK | P2 |
| Hábitos | `/habitos` | Aceptable | Tabs 40 px; summary 2×2 con nombres truncados; checkbox de hábito ~32 px; WeekStrip 28 px | P0/P1 |
| Nuevo hábito | `/habitos/nuevo` | Wizard | OK | P2 |
| Detalle hábito | `/habitos/:id` | Aceptable | Revisar grid 2×2 de stats y CTAs | P2 |
| Plantas (Jardín) | `/plantas` | **Malo** | Cards de 120 px con texto 10–12 px; búsqueda + tabs en dos filas; headers de ambiente crípticos; "Nueva planta" sólo al final; sin resumen de cultivo | **P0** |
| Detalle planta | `/plantas/:id` | **Malo** | Sin hero/foto/etapa; acciones en 4 columnas con labels truncados; etapa como fila de "DÍAS"; mediciones 2×2; chart 350 px; Popover de acciones tipo desktop | **P0** |
| Nueva planta | `/plantas/nueva` | Wizard | OK, revisar pasos con muchos inputs | P2 |
| Foto/Log/Solución/Suplemento/Insecticida/Poda/Transplante | `/plantas/...` | Wizard mobile-first | Algunos grids de 3 columnas para cantidades; revisar targets | P2 |
| Cambiar etapa / peso / archivar / ambiente | `/plantas/:id/...` | Wizard | OK | P2 |
| Ambientes | `/plantas/ambientes` | Regular | Header de card saturado (avatar + título + switch RDWC + menú); PlantCard chico; empty state | P1 |
| Nutrientes | `/plantas/nutrientes` | Regular | Card mobile sin acción (sólo drag); chips de dosis 0.55rem; tabs 40 px | P1 |
| Configuración | `/ajustes` | Aceptable | `SectionCard` con header pesado; chips 0.6rem; avatar 72; switch y select | P1 |
| Mi Perfil | `/ajustes/perfil` | **Malo** | Pantalla legacy: avatar 140, `Paper elevation`, Grid desktop, duplica Configuración | P1 |
| Ayuda | `/ajustes/ayuda` | Aceptable | Filas legibles; targets de acordeón correctos | P2 |
| Nueva notificación | `/ajustes/notificaciones/nueva` | Wizard | OK | P2 |
| Login / registro | `/` (sin sesión) | Bien | Ya es mobile-first; no requiere cambios | — |

---

## 5. Plan de implementación

### Fase 0 — Fundación mobile (este cambio)
- Tokens mobile en `layoutTokens.js` (tap target, gutters, radios, gaps).
- Primitivas nuevas en `design-system`: `SectionLabel`, `EmptyState`,
  `PressableRow`, `StatTile`, `ActionTile`.
- Endurecer primitivas existentes: `PageContainer`, `SegmentedTabs`,
  `DashedAddCard`, `KpiTile`, `GhostStatCard`, `SectionCard`, `ChartCard`.
- CSS global: tap highlight, text-size-adjust, inputs 16 px en iOS, scrollbars.
- Charts: altura mobile y leyendas legibles.

### Fase 1 — Plantas (prioridad del usuario)
- `/plantas`: búsqueda compacta, segmented tabs con conteos, grupos de ambiente
  con acento, grid 2 columnas con tiles cuadrados y texto centrado, filas para
  cosechadas/archivo. Alta únicamente en el `DashedAddCard` final (y en el
  empty state).
- `/plantas/:id`: hero mobile con foto/nombre/etapa/ambiente, progreso de etapas,
  acciones 2×2 grandes, week strip con targets de 44 px, mediciones y pesajes
  como stat tiles, actividad timeline, chart 250 px.
- Ambientes: header de card reordenado y PlantCard nuevo.
- Nutrientes: card con acción visible y dosis legibles.

### Fase 2 — Home + Finanzas
- Home: hero de saludo, KPIs compactos, QuickActions 3×, charts mobile.
- Gastos/Ingresos: gutters, resumen, filas, búsqueda y empty states.
- Tarjetas: identificación de tarjeta, totales y acciones.
- Exchange y Ahorros: grids y jerarquía.
- Historial de fondo: tiles de acción accesibles.

### Fase 3 — Hábitos + Configuración
- Hábitos: targets de día/checkbox, summary cards y listas.
- Configuración: `SectionCard` moderna, chips y filas.
- Perfil: alinear con el design system o retirar la duplicación.

### Fase 4 — Wizards y QA
- Auditar los 28 wizards a 390 px, targets, scroll y safe areas.
- QA visual 320/390/768/899/1280.
- Tests de helpers nuevos y build limpio.

---

## 6. Criterios de aceptación mobile

- Ningún target interactivo < 44 × 44 px.
- Ningún texto funcional < 11 px.
- Ningún scroll horizontal accidental a 320 px.
- Una acción primaria visible sin scroll en cada pantalla raíz.
- Charts ≤ 260 px de alto en mobile.
- Gutter único de 16 px; full-bleed sólo para navegación de período/semana.
- Estados vacíos con acción.
- `npm run build` sin warnings y suite de tests verde.


---

## 7. Estado de implementación (2026-10-26)

Implementado en esta pasada:

- **Fundación mobile**: tokens, primitivas, CSS global, `MonthNav`, `AppBar`,
  `BottomNav`, `WeekStrip` y charts responsive.
- **Plantas**: jardín con tiles cuadrados (chip/nombre/días centrados), detalle con hero date-aware (color/icono de la etapa seleccionada), chips Ambiente/RDWC, acciones 2×2 sólidas y mediciones centradas,
  ambientes y nutrientes.
- **Home, Gastos/Ingresos, Tarjetas, Exchange, Ahorros, Historial de fondo,
  Hábitos y Configuración**: pasada mobile con las primitivas nuevas.
- **Desktop preservado**: QuickActions, `DashedAddCard` y los `*Desktop`
  mantienen su variante.

QA visual realizado con datos mock en un iframe de 390 × 844 y 320 × 700:

- `scrollWidth === viewport` en todas las pantallas auditadas (sin overflow
  horizontal accidental).
- 0 targets interactivos < 44 px en las pantallas auditadas (los chips densos
  de wizards tienen su propia revisión pendiente).
- 0 texto funcional < 11 px (se excluye el splash de carga).
- Revisión visual de: Jardin, detalle de planta (en cultivo y cosechada),
  Ambientes, Nutrientes, Home, Gastos, Tarjetas, Exchange, Ahorros,
  Historial de fondo, Hábitos, Configuración y Perfil.

Pendiente:

- Repetir la matriz con **datos reales** (el mock no cubre fechas/estados
  raros, por ejemplo tarjetas con cierre configurado o plantas sin etapa).
- QA de los **28 wizards** a 320 px (siguen siendo mobile-first, pero sus
  grids internos no se auditaron uno por uno).
- Tests automatizados de layout mobile (hoy hay tests de componentes y una
  auditoría manual reproducible).
- `Perfil` (`/ajustes/perfil`) sigue siendo una pantalla legacy sin entrada en
  el Drawer; candidata a retirarse cuando se consolide Configuración.
