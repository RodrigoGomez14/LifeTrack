import React, { useEffect, useRef, useState } from 'react';
import { Box, Typography, Button, IconButton, CircularProgress, alpha } from '@mui/material';
import PhotoCameraIcon from '@mui/icons-material/PhotoCamera';
import FlipCameraAndroidIcon from '@mui/icons-material/FlipCameraAndroid';
import { useIsDesktop } from '../../hooks/useIsDesktop';

/**
 * Cámara in-app (getUserMedia). Funciona en desktop y mobile, a diferencia del
 * atributo `capture` del input, que los navegadores de escritorio ignoran.
 * Requiere contexto seguro: HTTPS o localhost.
 *
 * Devuelve la captura como File WebP; el resto del pipeline (resize + thumbnail)
 * lo sigue haciendo `compressPhoto`, así que acá no se comprime de más.
 */
const PlantPhotoCamera = ({ color = '#FF9800', busy = false, active = true, onCapture, onBack }) => {
  const isDesktop = useIsDesktop();
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const shutterRef = useRef(null);

  const [status, setStatus] = useState('starting'); // starting | ready | error
  const [facing, setFacing] = useState('environment');

  // Al quedar lista (o al volver a mostrarse tras capturar), el foco va al
  // disparador: Enter (y Espacio) sacan la foto sin tener que tabular. Es un
  // <button> nativo, así que el navegador lo activa solo y WizardShell no lo
  // intercepta.
  useEffect(() => {
    if (status === 'ready' && !busy && active) shutterRef.current?.focus();
  }, [status, busy, active]);

  useEffect(() => {
    let cancelled = false;

    const start = async () => {
      setStatus('starting');
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('getUserMedia no disponible');
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: facing, width: { ideal: 1920 }, height: { ideal: 1440 } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        setStatus('ready');
      } catch {
        if (!cancelled) setStatus('error');
      }
    };

    start();

    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    };
  }, [facing]);

  const handleCapture = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d').drawImage(video, 0, 0);

    canvas.toBlob((blob) => {
      if (!blob) return;
      onCapture(new File([blob], 'camara.webp', { type: 'image/webp' }));
    }, 'image/webp', 0.9);
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      <Box sx={{ display: 'flex', justifyContent: 'center' }}>
        <Box
          sx={{
            position: 'relative',
            borderRadius: 3,
            overflow: 'hidden',
            bgcolor: '#000',
            maxWidth: '100%',
            // Mientras carga no hay tamaño intrínseco: reservamos un marco
            // provisorio. Cuando el stream está listo, la caja se ajusta al
            // video y desaparecen las barras negras.
            ...(status === 'ready'
              ? {}
              : { width: '100%', aspectRatio: '4 / 3', maxHeight: isDesktop ? '42vh' : '52vh' }),
          }}
        >
          <Box
            component="video"
            ref={videoRef}
            autoPlay
            playsInline
            muted
            sx={{
              display: 'block',
              width: 'auto',
              height: 'auto',
              maxWidth: '100%',
              maxHeight: isDesktop ? '42vh' : '52vh',
            }}
          />

          {status !== 'ready' && (
            <Box sx={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', p: 3, textAlign: 'center' }}>
              {status === 'starting' ? (
                <CircularProgress size={28} sx={{ color: '#fff' }} />
              ) : (
                <Typography variant="body2" sx={{ color: '#fff', lineHeight: 1.5 }}>
                  No pudimos abrir la cámara.
                  <br />
                  Revisá los permisos del navegador para este sitio.
                </Typography>
              )}
            </Box>
          )}
        </Box>
      </Box>

      {/* Grid 1fr auto 1fr: las columnas laterales miden igual, así el
          disparador queda centrado aunque "Volver" sea más ancho que el flip. */}
      <Box sx={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', alignItems: 'center' }}>
        <Button onClick={onBack} sx={{ justifySelf: 'start', textTransform: 'none', color: 'text.secondary', fontWeight: 500, minWidth: 88 }}>
          Volver
        </Button>

        <IconButton
          ref={shutterRef}
          aria-label="Sacar foto"
          onClick={handleCapture}
          disabled={status !== 'ready' || busy}
          sx={{
            width: 60,
            height: 60,
            bgcolor: color,
            color: '#fff',
            border: `3px solid ${alpha('#fff', 0.85)}`,
            boxShadow: `0 0 0 1px ${alpha(color, 0.5)}`,
            '&:hover': { bgcolor: '#f57c00' },
            '&.Mui-disabled': { bgcolor: alpha(color, 0.35), color: alpha('#fff', 0.6), borderColor: 'transparent' },
            '&:focus-visible': { outline: `3px solid ${alpha(color, 0.7)}`, outlineOffset: 3 },
          }}
        >
          <PhotoCameraIcon />
        </IconButton>

        {isDesktop ? (
          <Box />
        ) : (
          <IconButton
            aria-label="Cambiar de cámara"
            onClick={() => setFacing((prev) => (prev === 'environment' ? 'user' : 'environment'))}
            sx={{ justifySelf: 'end', color: 'text.secondary', width: 40, height: 40 }}
          >
            <FlipCameraAndroidIcon />
          </IconButton>
        )}
      </Box>
    </Box>
  );
};

export default PlantPhotoCamera;
