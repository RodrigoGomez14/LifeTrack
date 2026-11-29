import { useCallback, useEffect, useRef, useState } from 'react';
import { analyzeVoice } from '../services/voice';

const MAX_SECONDS = 60;

const MIME_CANDIDATES = [
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/mp4',
  'audio/ogg',
];

const getSupportedMime = () => {
  if (typeof window === 'undefined' || typeof window.MediaRecorder === 'undefined') {
    return '';
  }
  return MIME_CANDIDATES.find((type) => window.MediaRecorder.isTypeSupported?.(type)) || '';
};

const blobToBase64 = (blob) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => {
    const result = String(reader.result || '');
    const base64 = result.includes(',') ? result.split(',')[1] : '';
    if (base64) resolve(base64);
    else reject(new Error('No pude leer el audio.'));
  };
  reader.onerror = () => reject(new Error('No pude leer el audio.'));
  reader.readAsDataURL(blob);
});

const getErrorMessage = (error) => {
  if (error?.code === 'functions/unauthenticated') return 'Iniciá sesión para usar el dictado.';
  if (error?.code === 'functions/permission-denied') return 'No autorizado para usar el dictado.';
  if (error?.code === 'functions/failed-precondition') return error.message || 'Falta configurar el dictado.';
  if (error?.code?.startsWith?.('functions/')) return error.message || 'No pude procesar el audio.';
  if (error?.name === 'NotAllowedError') return 'Permiso de micrófono denegado. Habilitalo en los ajustes del navegador.';
  if (error?.name === 'NotFoundError') return 'No encontré un micrófono.';
  if (error?.name === 'NotReadableError') return 'El micrófono está siendo usado por otra app.';
  if (error?.message === 'UNSUPPORTED') return 'Este navegador no permite grabar audio.';
  return 'No pude interpretar el audio. Probá de nuevo o cargalo manualmente.';
};

/**
 * Grabación de un audio corto + llamada al callable `analyzeVoice`.
 *
 * `onResult` recibe el movimiento estructurado. `onError` recibe un mensaje
 * listo para mostrar. El hook no sabe nada del wizard: solo graba, transcribe
 * y devuelve datos.
 *
 * Guarda también el último audio y su `blob:` URL para poder escucharlo y
 * reintentar la interpretación sin volver a grabar.
 */
export const useVoiceRecorder = ({ onResult, onError, categories }) => {
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [audioUrl, setAudioUrl] = useState(null);

  const recorderRef = useRef(null);
  const streamRef = useRef(null);
  const chunksRef = useRef([]);
  const timerRef = useRef(null);
  const recordingRef = useRef(false);
  const startingRef = useRef(false);
  const discardRef = useRef(false);
  const mountedRef = useRef(true);
  const blobRef = useRef(null);
  const audioUrlRef = useRef(null);
  const onResultRef = useRef(onResult);
  const onErrorRef = useRef(onError);
  const categoriesRef = useRef(categories);

  onResultRef.current = onResult;
  onErrorRef.current = onError;
  categoriesRef.current = categories;

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const cleanupStream = useCallback(() => {
    streamRef.current?.getTracks?.().forEach((track) => track.stop());
    streamRef.current = null;
  }, []);

  const clearAudio = useCallback(() => {
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
    blobRef.current = null;
    setAudioUrl(null);
  }, []);

  const reset = useCallback(() => {
    clearTimer();
    recordingRef.current = false;
    discardRef.current = false;
    startingRef.current = false;
    recorderRef.current = null;
    chunksRef.current = [];
    if (!mountedRef.current) return;
    setIsRecording(false);
    setIsProcessing(false);
    setSeconds(0);
  }, [clearTimer]);

  const runAnalysis = useCallback(async (blob) => {
    if (!blob) return;

    setIsProcessing(true);
    onErrorRef.current?.('');

    try {
      const audioBase64 = await blobToBase64(blob);
      const result = await analyzeVoice({
        audioBase64,
        mimeType: blob.type,
        categories: categoriesRef.current,
      });
      if (mountedRef.current) {
        onResultRef.current?.(result);
      }
    } catch (error) {
      if (mountedRef.current) {
        onErrorRef.current?.(getErrorMessage(error));
      }
    } finally {
      if (mountedRef.current) {
        setIsProcessing(false);
        setIsRecording(false);
        setSeconds(0);
      }
    }
  }, []);

  const stop = useCallback(() => {
    if (!recordingRef.current) return;
    recordingRef.current = false;
    clearTimer();
    setIsRecording(false);

    const recorder = recorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      setIsProcessing(true);
      try {
        recorder.stop();
      } catch (_) {
        cleanupStream();
        reset();
      }
    } else {
      cleanupStream();
      reset();
    }
  }, [clearTimer, cleanupStream, reset]);

  const start = useCallback(async () => {
    if (startingRef.current || recordingRef.current || isProcessing) return;

    startingRef.current = true;
    clearAudio();
    onErrorRef.current?.('');
    cleanupStream();

    try {
      if (!navigator.mediaDevices?.getUserMedia || typeof window.MediaRecorder === 'undefined') {
        throw new Error('UNSUPPORTED');
      }

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });

      if (!mountedRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        startingRef.current = false;
        return;
      }

      streamRef.current = stream;

      const mimeType = getSupportedMime();
      const recorder = mimeType
        ? new window.MediaRecorder(stream, { mimeType })
        : new window.MediaRecorder(stream);

      recorderRef.current = recorder;
      chunksRef.current = [];
      discardRef.current = false;

      recorder.ondataavailable = (event) => {
        if (event.data?.size) chunksRef.current.push(event.data);
      };

      recorder.onstop = async () => {
        cleanupStream();
        if (!mountedRef.current) return;

        if (discardRef.current) {
          reset();
          return;
        }

        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || mimeType || 'audio/webm',
        });
        chunksRef.current = [];

        if (!blob.size) {
          onErrorRef.current?.('No se grabó audio. Probá de nuevo.');
          reset();
          return;
        }

        if (audioUrlRef.current) {
          URL.revokeObjectURL(audioUrlRef.current);
        }
        const nextUrl = URL.createObjectURL(blob);
        audioUrlRef.current = nextUrl;
        blobRef.current = blob;
        setAudioUrl(nextUrl);

        runAnalysis(blob);
      };

      recorder.start();
      recordingRef.current = true;
      startingRef.current = false;
      setIsRecording(true);
      setIsProcessing(false);
      setSeconds(0);

      const startedAt = Date.now();
      timerRef.current = setInterval(() => {
        const elapsed = Math.floor((Date.now() - startedAt) / 1000);
        if (mountedRef.current) setSeconds(elapsed);
        if (elapsed >= MAX_SECONDS) stop();
      }, 500);
    } catch (error) {
      cleanupStream();
      startingRef.current = false;
      if (mountedRef.current) {
        onErrorRef.current?.(getErrorMessage(error));
        reset();
      }
    }
  }, [clearAudio, cleanupStream, isProcessing, reset, runAnalysis, stop]);

  const toggle = useCallback(() => {
    if (isProcessing) return;
    if (recordingRef.current) stop();
    else start();
  }, [isProcessing, start, stop]);

  const retry = useCallback(() => {
    if (isProcessing || recordingRef.current) return;
    const blob = blobRef.current;
    if (blob) runAnalysis(blob);
  }, [isProcessing, runAnalysis]);

  useEffect(() => {
    mountedRef.current = true;
    discardRef.current = false;

    return () => {
      mountedRef.current = false;
      clearTimer();
      discardRef.current = true;

      const recorder = recorderRef.current;
      if (recorder && recorder.state !== 'inactive') {
        try {
          recorder.stop();
        } catch (_) {
          // El cleanup no debe romper el desmontaje.
        }
      }
      cleanupStream();

      if (audioUrlRef.current) {
        URL.revokeObjectURL(audioUrlRef.current);
        audioUrlRef.current = null;
      }
    };
  }, [clearTimer, cleanupStream]);

  return { isRecording, isProcessing, seconds, audioUrl, toggle, retry };
};
