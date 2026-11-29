import { useState } from 'react';
import type { CSSProperties } from 'react';
import GlassCard from './components/GlassCard';
import type { GlassLayer, GlassLayers } from './components/GlassCard';
import { supportsUrlBackdropFilter } from './components/GlassCard/lens';
import MusicPlayer from './components/MusicPlayer/MusicPlayer';
import styles from './App.module.css';

const LAYER_META: Array<{
  key: GlassLayer;
  index: string;
  title: string;
  hint: string;
}> = [
  {
    key: 'shadow',
    index: '01',
    title: 'Sombra',
    hint: 'Contacto y elevación',
  },
  {
    key: 'blur',
    index: '02',
    title: 'Blur',
    hint: 'blur(2px) · saturate(1.8)',
  },
  {
    key: 'lens',
    index: '03',
    title: 'Lente',
    hint: 'Refracción · aberración cromática',
  },
  {
    key: 'tint',
    index: '04',
    title: 'Tinte',
    hint: 'Velo blanco translúcido',
  },
  {
    key: 'rim',
    index: '05',
    title: 'Rim light',
    hint: 'Insets + brillo radial',
  },
  {
    key: 'ink',
    index: '06',
    title: 'Tinta',
    hint: 'Texto en multiply',
  },
];

const ALL_OFF: GlassLayers = {
  shadow: false,
  blur: false,
  lens: false,
  tint: false,
  rim: false,
  ink: false,
};

function MoonIcon() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11Z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function SunIcon() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <circle
        cx="12"
        cy="12"
        r="4.2"
        stroke="currentColor"
        strokeWidth="1.7"
      />
      <path
        d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M18.7 5.3l-1.4 1.4M6.7 17.3l-1.4 1.4"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </svg>
  );
}

export default function App() {
  const [lensAvailable] = useState(() => supportsUrlBackdropFilter());
  const [dark, setDark] = useState(false);
  const [tint, setTint] = useState(0.12);
  const [layers, setLayers] = useState<GlassLayers>(() => ({
    shadow: true,
    blur: true,
    lens: lensAvailable,
    tint: true,
    rim: true,
    ink: true,
  }));

  const toggleLayer = (key: GlassLayer) => {
    if (key === 'lens' && !lensAvailable) {
      return;
    }
    setLayers((current) => ({ ...current, [key]: !current[key] }));
  };

  const enableAll = () => {
    setLayers({
      shadow: true,
      blur: true,
      lens: lensAvailable,
      tint: true,
      rim: true,
      ink: true,
    });
  };

  const disableAll = () => {
    setLayers(ALL_OFF);
  };

  const activeCount = LAYER_META.reduce(
    (count, layer) => count + (layers[layer.key] ? 1 : 0),
    0,
  );

  const tintPercent = Math.round(tint * 100);
  const tintFill = ((tintPercent - 6) / 16) * 100;

  return (
    <div className={`${styles.page} ${dark ? styles.dark : ''}`}>
      <div className={styles.backdrop} aria-hidden="true">
        <span className={`${styles.blob} ${styles.blobOne}`} />
        <span className={`${styles.blob} ${styles.blobTwo}`} />
        <span className={`${styles.blob} ${styles.blobThree}`} />
        <span className={`${styles.blob} ${styles.blobFour}`} />
        <span className={styles.grid} />
        <span className={styles.ghostWord}>GLASS</span>
      </div>

      <header className={styles.header}>
        <div className={styles.brand}>
          <span className={styles.brandMark} aria-hidden="true" />
          <span>Glass Lab</span>
        </div>

        <button
          type="button"
          className={styles.themeToggle}
          onClick={() => setDark((value) => !value)}
          aria-pressed={dark}
        >
          {dark ? <SunIcon /> : <MoonIcon />}
          <span>{dark ? 'Light' : 'Dark'}</span>
        </button>
      </header>

      <main className={styles.layout}>
        <section className={styles.intro}>
          <p className={styles.eyebrow}>
            <span className={styles.eyebrowDot} />
            React · TypeScript · CSS Modules
          </p>

          <h1 className={styles.title}>
            Liquid
            <span>Glass</span>
          </h1>

          <p className={styles.lede}>
            Una tarjeta de vidrio con seis capas independientes. Prendé y apagá
            cada una desde el inspector para ver qué aporta al efecto.
          </p>

          <dl className={styles.stats}>
            <div>
              <dt>Capas</dt>
              <dd>06</dd>
            </div>
            <div>
              <dt>Rim</dt>
              <dd>44px</dd>
            </div>
            <div>
              <dt>Falloff</dt>
              <dd>2.6</dd>
            </div>
          </dl>
        </section>

        <section className={styles.stage}>
          <div className={styles.cardWrap}>
            <GlassCard
              className={styles.playerCard}
              tint={tint}
              layers={layers}
              theme={dark ? 'dark' : 'light'}
              radius={32}
            >
              <MusicPlayer />
            </GlassCard>
          </div>

          <p className={styles.stageHint}>
            {layers.lens && lensAvailable
              ? 'Lente activa: el mapa se regenera con ResizeObserver.'
              : 'Lente inactiva: blur, tinte y rim siguen funcionando.'}
          </p>
        </section>

        <aside className={styles.panel} aria-label="Inspector de capas">
          <div className={styles.panelHead}>
            <div>
              <p className={styles.panelEyebrow}>Inspector</p>
              <h2 className={styles.panelTitle}>Capas</h2>
            </div>
            <span className={styles.badge}>{activeCount}/6</span>
          </div>

          <div className={styles.layerList}>
            {LAYER_META.map(({ key, index, title, hint }) => {
              const disabled = key === 'lens' && !lensAvailable;

              return (
                <div
                  key={key}
                  className={styles.layerRow}
                  data-disabled={disabled || undefined}
                >
                  <span className={styles.layerIndex}>{index}</span>
                  <span className={styles.layerCopy}>
                    <span className={styles.layerTitle}>{title}</span>
                    <span className={styles.layerHint}>
                      {disabled ? 'Solo Chromium' : hint}
                    </span>
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={layers[key]}
                    aria-label={`Capa ${title}`}
                    className={styles.switch}
                    data-on={layers[key] || undefined}
                    disabled={disabled}
                    onClick={() => toggleLayer(key)}
                  >
                    <span className={styles.switchKnob} />
                  </button>
                </div>
              );
            })}
          </div>

          <div className={styles.sliderHead}>
            <label className={styles.sliderLabel} htmlFor="tint-slider">
              Tinte
            </label>
            <span className={styles.sliderValue}>{tintPercent}%</span>
          </div>

          <input
            id="tint-slider"
            className={styles.slider}
            type="range"
            min={6}
            max={22}
            step={1}
            value={tintPercent}
            onChange={(event) =>
              setTint(Number(event.target.value) / 100)
            }
            style={{ '--fill': `${tintFill}%` } as CSSProperties}
          />

          <div className={styles.sliderScale}>
            <span>6%</span>
            <span>22%</span>
          </div>

          <div className={styles.panelActions}>
            <button
              type="button"
              className={styles.ghostButton}
              onClick={enableAll}
            >
              Todo
            </button>
            <button
              type="button"
              className={styles.ghostButton}
              onClick={disableAll}
            >
              Nada
            </button>
          </div>

          <p className={styles.support}>
            <span
              className={lensAvailable ? styles.dotOn : styles.dotOff}
              aria-hidden="true"
            />
            {lensAvailable
              ? 'La capa 3 usa feDisplacementMap en tiempo real.'
              : 'La capa 3 se omite: este navegador no aplica url() en backdrop-filter.'}
          </p>
        </aside>
      </main>

      <footer className={styles.footer}>
        <span>GlassCard · demo aislada</span>
        <span>
          {lensAvailable
            ? 'url(#lens) disponible'
            : 'url(#lens) no disponible: fallback activo'}
        </span>
      </footer>
    </div>
  );
}
