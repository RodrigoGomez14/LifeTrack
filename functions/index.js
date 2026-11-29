const { onSchedule } = require('firebase-functions/v2/scheduler');
const { onCall, HttpsError } = require('firebase-functions/v2/https');
const admin = require('firebase-admin');

admin.initializeApp();

// 4 franjas horarias fijas. Solo se ejecuta 4 veces al dia.
// Lee UNICAMENTE el nodo notifications/ (NO users/).
// NO escribe en el arbol del usuario — solo en notifications/ para evitar
// re-descargas del listener raiz del cliente.
const SLOTS = {
  9:  'morning',
  12: 'midday',
  18: 'evening',
  22: 'night',
};

exports.checkReminders = onSchedule({
  schedule: '0 9,12,18,22 * * *',
  timeZone: 'America/Argentina/Buenos_Aires',
}, async (event) => {
    const art = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/Argentina/Buenos_Aires' }));
    const todayDay = art.getDay();
    const currentSlot = SLOTS[art.getHours()];
    if (!currentSlot) return null;

    const dd = String(art.getDate()).padStart(2, '0');
    const MM = String(art.getMonth() + 1).padStart(2, '0');
    const yyyy = art.getFullYear();
    const todayIso = `${yyyy}-${MM}-${dd}`;

    const db = admin.database();

    // Solo lee el nodo notifications/ — NO la DB entera
    const snap = await db.ref('notifications').once('value');
    const all = snap.val();
    if (!all) return null;

    let sentCount = 0;

    for (const uid in all) {
      const userNotifs = all[uid];
      const fcmToken = userNotifs?.fcmToken;
      if (!fcmToken || typeof fcmToken !== 'string') continue;

      const list = userNotifs?.reminders;
      if (!list || typeof list !== 'object') continue;

      for (const notifId in list) {
        const n = list[notifId];
        if (!n || !n.days || !n.slot || !n.title) continue;
        if (!Array.isArray(n.days) || !n.days.includes(todayDay)) continue;
        if (n.slot !== currentSlot) continue;
        if (n.lastSent === todayIso) continue;

        try {
          // Solo paths internos: un redirectTo externo terminaría abriendo
          // phishing desde la notificación.
          const clickAction = typeof n.redirectTo === 'string'
            && n.redirectTo.startsWith('/')
            && !n.redirectTo.startsWith('//')
            ? n.redirectTo
            : '/finanzas/gastos';
          const title = String(n.title).slice(0, 100);
          const body = String(n.body || '').slice(0, 200);

          await admin.messaging().send({
            token: fcmToken,
            notification: { title, body },
            data: { title, body, clickAction },
            android: { priority: 'high' },
            apns: { payload: { aps: { contentAvailable: true } } },
          });

          // Escribe lastSent en notifications/ — NO en el arbol del usuario.
          // Esto NO dispara el listener raiz del cliente.
          await db.ref(`notifications/${uid}/reminders/${notifId}/lastSent`).set(todayIso);
          sentCount++;
        } catch (e) {
          console.error(`Error enviando notificacion ${notifId} al usuario ${uid}: ${e.message}`);
        }
      }
    }

    if (sentCount > 0) {
      console.log(`Slot ${currentSlot} — notificaciones enviadas: ${sentCount}`);
    }
    return null;
  });

exports.sendTestNotification = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'Debes iniciar sesion.');
  }

  const db = admin.database();
  const snap = await db.ref(`notifications/${request.auth.uid}/fcmToken`).once('value');
  const token = snap.val();

  if (!token) {
    throw new HttpsError('not-found', 'No hay token de notificacion registrado.');
  }

  await admin.messaging().send({
    token,
    notification: {
      title: 'Prueba de notificacion',
      body: 'Si ves esto, las notificaciones funcionan correctamente.',
    },
    data: {
      title: 'Prueba de notificacion',
      body: 'Si ves esto, las notificaciones funcionan correctamente.',
      clickAction: '/finanzas/gastos',
    },
  });

  return { success: true };
});

// Dictado de movimientos por voz: callable que transcribe y extrae los datos.
// El wizard de la app lo revisa y lo guarda con los servicios existentes.
exports.analyzeVoice = require('./analyzeVoice').analyzeVoice;
