# GlassCard · Liquid Glass

Demo aislada en **React + TypeScript + CSS Modules** con una tarjeta de vidrio
líquido de **seis capas independientes**, un reproductor de música de ejemplo y
un inspector para prender/apagar cada capa y ajustar el tinte.

```
glass-card-demo/
├── src/
│   ├── App.tsx                 # Página demo + inspector
│   ├── App.module.css          # Fondo, layout y controles
│   ├── components/
│   │   ├── GlassCard/
│   │   │   ├── GlassCard.tsx   # Componente y filtro SVG
│   │   │   ├── GlassCard.module.css
│   │   │   ├── lens.ts         # Canvas → mapa de desplazamiento
│   │   │   └── index.ts
│   │   └── MusicPlayer/        # Reproductor de ejemplo
│   └── index.css
└── ...
```

## Correr la demo

```bash
cd glass-card-demo
npm install
npm run dev
```

Abrí `http://127.0.0.1:5173`.

Build de producción:

```bash
npm run build
npm run preview
```

## Las seis capas

| # | Capa | Implementación |
|---|------|----------------|
| 1 | **Sombra** | `box-shadow: 0 0 0 .5px rgb(0 0 0/.06), 0 6px 24px rgb(0 0 0/.08)` |
| 2 | **Blur** | `backdrop-filter: blur(2px) saturate(1.8) brightness(1.06)` |
| 3 | **Lente** | `url(#lens)` + mapa canvas de desplazamiento y aberración cromática |
| 4 | **Tinte** | `background: rgb(255 255 255 / var(--lg-tint))`, 6%–22% |
| 5 | **Rim light** | insets de 1.5px + `radial-gradient(at 0 0, ...)` |
| 6 | **Tinta** | texto `rgb(0 0 0/.86)` / secundario `rgb(60 60 67/.7)` con `mix-blend-mode: multiply` |

Cada capa se puede apagar con la prop `layers`:

```tsx
<GlassCard
  tint={0.12}
  theme="light"
  radius={32}
  layers={{
    shadow: true,
    blur: true,
    lens: true,
    tint: true,
    rim: true,
    ink: true,
  }}
>
  ...
</GlassCard>
```

Las capas 1 y 5 comparten `box-shadow`, pero se controlan por separado con
custom properties (`--lg-shadow` y `--lg-rim-shadow`). Si una está apagada, la
otra sigue funcionando.

### Props principales

| Prop | Tipo | Default | Descripción |
|------|------|---------|-------------|
| `tint` | `number` | `0.12` | Opacidad del tinte, clampeada a `0.06`–`0.22` |
| `layers` | `Partial<GlassLayers>` | todas `true` | Prende/apaga cada capa |
| `theme` | `'light' \| 'dark'` | `'light'` | Variante de tinta y superficies |
| `radius` | `number` | `28` | Radio de la tarjeta en px |
| `lensRim` | `number` | `44` | Ancho del rim de la lente en px |
| `className` / `style` | — | — | Se mergean con los del componente |

También acepta cualquier prop de `HTMLAttributes<HTMLDivElement>`.

## Cómo funciona la lente

1. `lens.ts` mide la tarjeta y crea un canvas del tamaño del borde (hasta 2×
   DPR, con un techo de 1400px de lado).
2. Para cada píxel calcula la distancia al borde del rectángulo redondeado y su
   normal interior.
3. Genera un desplazamiento:
   - **Rim:** `1.1 * rim * (1 - d/rim)^2.6` si `d < rim`.
   - **Magnificación:** 5% del vector hacia el centro.
4. Codifica el vector en los canales **R/G** (`128 = 0`) y lo exporta como PNG
   en dataURL.
5. El SVG del componente lo inyecta con `feImage` y lo aplica tres veces con
   `feDisplacementMap`:
   - R: escala × 1.15
   - G: escala × 1
   - B: escala × 0.85
6. Aísla cada canal con `feColorMatrix` y los recombina con dos `feBlend` en
   modo `screen`. Esa diferencia de escalas produce la aberración cromática del
   canto.
7. `ResizeObserver` vuelve a medir y regenerar el mapa cuando cambia el tamaño.

El mapa se genera en un `requestAnimationFrame`, no en cada frame de scroll.

## Fallback de la capa 3

`supportsUrlBackdropFilter()` combina:

- `CSS.supports('backdrop-filter', 'url(#x)')`
- exclusión explícita de WebKit/iOS y Firefox, que aceptan la sintaxis pero no
  renderizan filtros SVG referenciados sobre el backdrop.

Si no hay soporte:

- no se crea el canvas,
- no se agrega `url(#lens)` al `backdrop-filter`,
- la capa 2 (blur) y el resto siguen funcionando normalmente.

En la demo el switch de la lente aparece deshabilitado con la leyenda
`Solo Chromium`.

## Dark mode

La variante oscura cambia las custom properties de tinta, track y acento:

- texto principal `rgb(255 255 255/.92)`,
- texto secundario `rgb(235 235 245/.68)`,
- `mix-blend-mode: screen` para la tinta clara,
- velo oscuro dentro del tinte para que el vidrio no quede lechoso.

```tsx
<GlassCard theme="dark">...</GlassCard>
```

## Notas y limitaciones

- **La lente es cara**: tres `feDisplacementMap` sobre el backdrop se notan en
  GPUs integradas. Usala en superficies chicas (una tarjeta, una barra) y no en
  páginas enteras.
- **Blur de 2px**: es el valor del diseño original. Si se busca el efecto más
  “frosted” de la referencia de YouTube, conviene subirlo a 12–24px, pero eso
  ya es una decisión de producto.
- **`backdrop-filter` + `mask-image` en iOS**: combinación conocida por hacer
  desaparecer la capa al scrollear. En `BottomNav` de LifeTrack ya está evitada
  a propósito. Para el rediseño tipo píldora flotante conviene no usar máscara
  en la misma capa que el blur.
- **No está integrado en el router de LifeTrack**: la demo vive aislada porque
  la app principal es CRA + JavaScript. Para portarlo:
  - Opción A: agregar TypeScript al CRA y copiar `GlassCard.tsx` + `lens.ts`.
  - Opción B: pasar el componente a `.jsx` (quitar tipos) y conservar el
    `.module.css`.
- El id del filtro SVG se genera con `useId()` y se sanitiza, así se pueden
  montar varias tarjetas en la misma página sin colisiones.
