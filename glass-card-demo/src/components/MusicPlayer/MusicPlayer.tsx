import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import styles from './MusicPlayer.module.css';

interface Track {
  title: string;
  artist: string;
  album: string;
  duration: number;
  hue: number;
}

const TRACKS: Track[] = [
  {
    title: 'Midnight Glass',
    artist: 'Aurora Bloom',
    album: 'Prism Sessions',
    duration: 238,
    hue: 330,
  },
  {
    title: 'Soft Refraction',
    artist: 'Neon Orchard',
    album: 'Caustics',
    duration: 201,
    hue: 192,
  },
  {
    title: 'Rim Light',
    artist: 'Mono Lake',
    album: 'Afterglow',
    duration: 187,
    hue: 34,
  },
];

const formatTime = (seconds: number) => {
  const minutes = Math.floor(seconds / 60);
  const rest = Math.floor(seconds % 60);
  return `${minutes}:${String(rest).padStart(2, '0')}`;
};

function PlayIcon() {
  return (
    <svg
      className={styles.playGlyph}
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M8.2 5.4c0-1 1.1-1.6 2-1.1l9.2 5.9c.8.5.8 1.7 0 2.2L10.2 18c-.9.6-2 0-2-1.1V5.4Z" />
    </svg>
  );
}

function PauseIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <rect x="6.5" y="5" width="3.8" height="14" rx="1.4" />
      <rect x="13.7" y="5" width="3.8" height="14" rx="1.4" />
    </svg>
  );
}

function PreviousIcon() {
  return (
    <svg width="19" height="19" viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M7 5v14"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M19 6.6v10.8c0 .9-1 1.4-1.7.8l-6.9-5.4a1 1 0 0 1 0-1.6l6.9-5.4c.7-.6 1.7-.1 1.7.8Z"
        fill="currentColor"
      />
    </svg>
  );
}

function NextIcon() {
  return (
    <svg width="19" height="19" viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M17 5v14"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M5 6.6v10.8c0 .9 1 1.4 1.7.8l6.9-5.4a1 1 0 0 0 0-1.6L6.7 5.8C6 5.2 5 5.7 5 6.6Z"
        fill="currentColor"
      />
    </svg>
  );
}

function HeartIcon({ filled }: { filled: boolean }) {
  return (
    <svg
      width="17"
      height="17"
      viewBox="0 0 24 24"
      fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 20.3 4.6 13a4.6 4.6 0 0 1 6.5-6.5l.9.9.9-.9A4.6 4.6 0 0 1 19.4 13L12 20.3Z" />
    </svg>
  );
}

export default function MusicPlayer() {
  const [trackIndex, setTrackIndex] = useState(0);
  const [elapsed, setElapsed] = useState(84);
  const [playing, setPlaying] = useState(false);
  const [liked, setLiked] = useState(false);

  const track = TRACKS[trackIndex];
  const progress = Math.min(100, (elapsed / track.duration) * 100);

  useEffect(() => {
    if (!playing) {
      return undefined;
    }

    const timer = window.setInterval(() => {
      setElapsed((current) => Math.min(current + 1, track.duration));
    }, 1000);

    return () => window.clearInterval(timer);
  }, [playing, track.duration]);

  // Al llegar al final, el reproductor pasa solo al siguiente tema.
  useEffect(() => {
    if (elapsed < track.duration) {
      return;
    }

    setTrackIndex((index) => (index + 1) % TRACKS.length);
    setElapsed(0);
  }, [elapsed, track.duration]);

  const changeTrack = (direction: number) => {
    setTrackIndex(
      (index) => (index + direction + TRACKS.length) % TRACKS.length,
    );
    setElapsed(0);
  };

  const handlePrevious = () => {
    if (elapsed > 3) {
      setElapsed(0);
      return;
    }
    changeTrack(-1);
  };

  const coverStyle = {
    '--cover-hue': String(track.hue),
  } as CSSProperties;

  const rangeStyle = {
    '--progress': `${progress}%`,
  } as CSSProperties;

  return (
    <article className={styles.player}>
      <div className={styles.topRow}>
        <div
          className={styles.cover}
          style={coverStyle}
          aria-hidden="true"
        >
          <span className={styles.coverGlow} />
          <span
            className={styles.coverDisc}
            data-spinning={playing || undefined}
          />
          <span className={styles.coverNote}>♪</span>
        </div>

        <div className={styles.meta}>
          <p className={`${styles.kicker} ${styles.inkSecondary}`}>
            Now playing
          </p>
          <h2 className={`${styles.title} ${styles.inkPrimary}`}>
            {track.title}
          </h2>
          <p className={`${styles.artist} ${styles.inkSecondary}`}>
            {track.artist} · {track.album}
          </p>
        </div>

        <button
          type="button"
          className={styles.likeButton}
          aria-label={
            liked ? 'Quitar de favoritos' : 'Agregar a favoritos'
          }
          aria-pressed={liked}
          data-liked={liked || undefined}
          onClick={() => setLiked((value) => !value)}
        >
          <HeartIcon filled={liked} />
        </button>
      </div>

      <div className={styles.progressRow}>
        <span className={`${styles.time} ${styles.inkSecondary}`}>
          {formatTime(elapsed)}
        </span>
        <input
          className={styles.range}
          type="range"
          min={0}
          max={track.duration}
          value={elapsed}
          onChange={(event) => setElapsed(Number(event.target.value))}
          aria-label={`Progreso de ${track.title}`}
          style={rangeStyle}
        />
        <span className={`${styles.time} ${styles.inkSecondary}`}>
          {formatTime(track.duration)}
        </span>
      </div>

      <div className={styles.controls}>
        <button
          type="button"
          className={styles.iconButton}
          aria-label="Tema anterior"
          onClick={handlePrevious}
        >
          <PreviousIcon />
        </button>

        <button
          type="button"
          className={styles.playButton}
          aria-label={playing ? 'Pausar' : 'Reproducir'}
          aria-pressed={playing}
          onClick={() => setPlaying((value) => !value)}
        >
          {playing ? <PauseIcon /> : <PlayIcon />}
        </button>

        <button
          type="button"
          className={styles.iconButton}
          aria-label="Tema siguiente"
          onClick={() => changeTrack(1)}
        >
          <NextIcon />
        </button>
      </div>

      <div className={styles.footerRow}>
        <span className={`${styles.quality} ${styles.inkSecondary}`}>
          <span className={styles.qualityDot} />
          Lossless · 24-bit
        </span>
        <span className={`${styles.quality} ${styles.inkSecondary}`}>
          {playing ? 'Streaming' : 'Paused'}
        </span>
      </div>
    </article>
  );
}
