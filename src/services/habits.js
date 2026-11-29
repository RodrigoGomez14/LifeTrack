import * as db from './database';

export const addHabit = (data) => db.push('habits', data);

export const updateHabit = (habitId, data) => db.update(`habits/${habitId}`, data);

// Borra el hábito y todas sus completions en una sola operación. Antes quedaban
// entradas huérfanas en habits/completed/{fecha}/{habitId}.
export const removeHabit = async (habitId) => {
  const completed = await db.read('habits/completed');
  const updates = { [`habits/${habitId}`]: null };

  Object.keys(completed || {}).forEach((dateKey) => {
    if (completed[dateKey]?.[habitId]) {
      updates[`habits/completed/${dateKey}/${habitId}`] = null;
    }
  });

  await db.bulkUpdate(updates);
};

// Marca o desmarca un hábito como completado en una fecha dada.
// `shouldBeCompleted` es el estado destino (no el actual) — el componente decide.
export const toggleHabitCompletion = (habitId, dateStr, shouldBeCompleted) => {
  const path = `habits/completed/${dateStr}/${habitId}`;
  if (shouldBeCompleted) {
    return db.write(path, {
      completedAt: new Date().toISOString(),
      habitId,
    });
  }
  return db.remove(path);
};
