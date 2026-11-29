# Dictado de movimientos por voz — puesta en marcha

Función: `analyzeVoice` (Cloud Functions v2, callable, región `us-central1`).
Proyecto: `lifetrack-fbd7b`.

> Si no tenés el CLI global, usá `npx firebase-tools` en lugar de `firebase`.

## 1. API key de Groq

```bash
firebase use lifetrack-fbd7b
firebase functions:secrets:set GROQ_KEY --project lifetrack-fbd7b
```

`GROQ_KEY` se saca de `console.groq.com/keys`.

## 2. UID del dueño

Firebase Console → **Authentication** → **Users** → copiar el **UID**.

```bash
cp functions/.env.example functions/.env
```

Completar `functions/.env`:

```env
LIFETRACK_UID=xxxxxxxxxxxxxxxxxxxx
```

Solo ese usuario puede llamar a `analyzeVoice`. Si el UID no coincide, la
función devuelve `permission-denied`.

> Cambiar `functions/.env` requiere volver a deployar.

## 3. Deploy

```bash
firebase deploy --only functions:analyzeVoice --project lifetrack-fbd7b
```

La primera vez puede pedir habilitar APIs y dar acceso al secreto. Aceptar.

## 4. Probar

1. Abrir la app y entrar a Gasto o Ingreso.
2. En el paso 1, tocar el micrófono que está al lado del monto (cuando el monto es 0).
3. Hablar y tocar el botón de stop.
4. Esperar “Interpretando audio…”.
5. El wizard salta al paso de revisión con el monto, la categoría, la descripción y la fecha.
6. Confirmar con el botón de siempre.

El audio no se guarda. La transcripción queda en `originalText` del movimiento.

## 5. Verificar

```bash
firebase functions:log --only analyzeVoice --project lifetrack-fbd7b
```

Errores esperables:

- `failed-precondition`: falta `LIFETRACK_UID` en `.env` (o no se redeployó).
- `permission-denied`: el usuario logueado no es el dueño configurado.
- `unavailable`: falló Groq/Whisper.
- `invalid-argument`: el audio no era un movimiento o el formato/ tamaño no es válido.

## Notas

- El micrófono requiere HTTPS. Firebase Hosting lo cumple.
- En iOS, probar con la app agregada a la pantalla de inicio y con Safari.
- La función no lee ni escribe Realtime Database. El guardado lo hace el wizard
  con `addExpense` / `addIncome` + `updateSavingsWithHistory`.
- La región del cliente está en `src/services/voice.js`. Si cambiás la región de
  la función, actualizala ahí.
- El límite es 60 segundos y 5 MB por audio.
