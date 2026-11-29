import React, { useId } from 'react';
import { Box } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { motion, useReducedMotion } from 'framer-motion';

const WORDMARK_LETTERS = 'LifeTrack'.split('');
const TRACK_COLOR_INDEX = 4; // "Life" blanco · "Track" teal

/**
 * Emblema de marca: logo oficial en un tile de vidrio, anillo punteado,
 * arco de carga, punto orbitando y ondas tipo sonar.
 *
 * Se usa en el splash y en las pantallas de auth para que la marca se sienta
 * continua en toda la experiencia.
 */
export const BrandMark = ({ size = 118, sx }) => {
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const logoSrc = `${process.env.PUBLIC_URL}${theme.palette.mode === 'light' ? '/lifetrack_logo.svg' : '/lifetrack_logo_dark.svg'}`;
  const gradientId = `brand-arc-${useId().replace(/:/g, '')}`;
  const outer = size + 48;
  const center = outer / 2;
  const radius = center - 2;
  const circumference = 2 * Math.PI * radius;
  const arcLength = circumference * 0.19;

  return (
    <Box
      sx={{
        position: 'relative',
        width: outer,
        height: outer,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
        ...sx,
      }}
    >
      {/* Halo que respira */}
      <Box
        component={motion.div}
        aria-hidden
        animate={reduceMotion ? undefined : { opacity: [0.35, 0.7, 0.35], scale: [0.96, 1.06, 0.96] }}
        transition={reduceMotion ? undefined : { duration: 4.2, repeat: Infinity, ease: 'easeInOut' }}
        sx={{
          position: 'absolute',
          inset: '12%',
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(38, 166, 154, 0.4) 0%, transparent 68%)',
        }}
      />

      {/* Ondas tipo sonar */}
      {!reduceMotion && [0, 1].map((index) => (
        <Box
          key={`sonar-${index}`}
          component={motion.div}
          aria-hidden
          animate={{ scale: [0.86, 1.45], opacity: [0.32, 0] }}
          transition={{ duration: 3.4, repeat: Infinity, delay: index * 1.7, ease: 'easeOut' }}
          sx={{
            position: 'absolute',
            inset: '10%',
            borderRadius: '50%',
            border: '1px solid rgba(128, 203, 196, 0.55)',
            pointerEvents: 'none',
          }}
        />
      ))}

      <Box
        aria-hidden
        component="svg"
        viewBox={`0 0 ${outer} ${outer}`}
        sx={{ position: 'absolute', inset: 0, width: '100%', height: '100%', overflow: 'visible' }}
      >
        <defs>
          <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={theme.palette.secondary.light} />
            <stop offset="100%" stopColor={theme.palette.primary.light} />
          </linearGradient>
        </defs>

        {/* Pista punteada */}
        <Box
          component={motion.g}
          animate={reduceMotion ? undefined : { rotate: 360 }}
          transition={reduceMotion ? undefined : { duration: 34, repeat: Infinity, ease: 'linear' }}
          style={{ transformOrigin: `${center}px ${center}px` }}
        >
          <circle
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke="rgba(255, 255, 255, 0.22)"
            strokeWidth="1"
            strokeDasharray="1 7"
            strokeLinecap="round"
          />
        </Box>

        {/* Arco girando */}
        <Box
          component={motion.g}
          animate={reduceMotion ? undefined : { rotate: 360 }}
          transition={reduceMotion ? undefined : { duration: 1.9, repeat: Infinity, ease: 'linear' }}
          style={{ transformOrigin: `${center}px ${center}px` }}
        >
          <circle
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke={`url(#${gradientId})`}
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeDasharray={`${arcLength} ${circumference}`}
          />
        </Box>
      </Box>

      {/* Punto orbitando */}
      <Box
        component={motion.div}
        aria-hidden
        animate={reduceMotion ? undefined : { rotate: 360 }}
        transition={reduceMotion ? undefined : { duration: 7, repeat: Infinity, ease: 'linear' }}
        sx={{ position: 'absolute', inset: 0 }}
      >
        <Box
          sx={{
            position: 'absolute',
            top: 0,
            left: '50%',
            width: 7,
            height: 7,
            marginLeft: '-3.5px',
            marginTop: '-3.5px',
            borderRadius: '50%',
            bgcolor: theme.palette.secondary.light,
            boxShadow: '0 0 12px rgba(128, 203, 196, 0.9)',
          }}
        />
      </Box>

      {/* Tile de vidrio con el logo */}
      <Box
        component={motion.div}
        initial={reduceMotion ? false : { opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
        sx={{
          position: 'relative',
          width: size,
          height: size,
          borderRadius: `${Math.round(size * 0.3)}px`,
          overflow: 'hidden',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          bgcolor: 'rgba(255, 255, 255, 0.05)',
          border: '1px solid rgba(255, 255, 255, 0.12)',
          backdropFilter: 'blur(10px)',
          boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.1), 0 20px 50px rgba(0, 0, 0, 0.45)',
        }}
      >
        <Box
          aria-hidden
          sx={{
            position: 'absolute',
            inset: '16%',
            borderRadius: '50%',
            background: 'radial-gradient(circle, rgba(38, 166, 154, 0.3) 0%, transparent 70%)',
            pointerEvents: 'none',
          }}
        />

        <Box
          component={motion.img}
          src={logoSrc}
          alt=""
          draggable={false}
          initial={reduceMotion ? false : { opacity: 0, scale: 0.92 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5, delay: 0.15, ease: 'easeOut' }}
          sx={{
            width: '82%',
            height: 'auto',
            display: 'block',
            position: 'relative',
            filter: 'drop-shadow(0 4px 16px rgba(38, 166, 154, 0.45))',
          }}
        />

        {/* Destello diagonal */}
        {!reduceMotion && (
          <Box
            component={motion.div}
            aria-hidden
            animate={{ x: ['-180%', '180%'] }}
            transition={{
              duration: 1.5,
              delay: 1,
              repeat: Infinity,
              repeatDelay: 3.4,
              ease: 'easeInOut',
            }}
            sx={{
              position: 'absolute',
              top: '-20%',
              bottom: '-20%',
              width: '40%',
              background: 'linear-gradient(100deg, transparent 0%, rgba(255, 255, 255, 0.32) 50%, transparent 100%)',
              transform: 'skewX(-18deg)',
              pointerEvents: 'none',
            }}
          />
        )}
      </Box>
    </Box>
  );
};

/**
 * Wordmark "LifeTrack" en dos tonos (Life blanco / Track teal).
 * `animate` reproduce la entrada letra por letra (splash y welcome).
 */
export const BrandWordmark = ({ fontSize = '2.6rem', animate = true, sx }) => {
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const shouldAnimate = animate && !reduceMotion;

  return (
    <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'baseline', ...sx }}>
      {WORDMARK_LETTERS.map((letter, index) => {
        const isAccent = index >= TRACK_COLOR_INDEX;
        return (
          <Box
            component={motion.span}
            key={`${letter}-${index}`}
            initial={shouldAnimate ? { opacity: 0, y: 18, filter: 'blur(8px)' } : false}
            animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            transition={{ delay: 0.35 + index * 0.045, duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
            sx={{
              display: 'inline-block',
              fontSize,
              fontWeight: 800,
              letterSpacing: '-0.055em',
              lineHeight: 1.05,
              color: isAccent ? theme.palette.secondary.light : '#ffffff',
              textShadow: isAccent
                ? '0 10px 34px rgba(38, 166, 154, 0.45)'
                : '0 10px 38px rgba(63, 81, 181, 0.45)',
            }}
          >
            {letter === ' ' ? '\u00A0' : letter}
          </Box>
        );
      })}
    </Box>
  );
};

export default BrandMark;
