import {
  buildDoseAdjustment,
  buildStageChange,
  compareEventsByDateTime,
  formatDayLabel,
  getAmbientPlants,
  getArchivedPlantDay,
  getInitialPlantSelection,
  getInitialPhotoSelection,
  getNextPlantInGroup,
  getNextStageLastDay,
  getPhotoOrderEntries,
  getPhotoOrderPlants,
  getPhotoOrderPositions,
  getPhotoOrderSize,
  getPlantIdsWithAnyPhotoToday,
  getPlantTimeline,
  getDayPhotoSlots,
  getPreviousStageLastDay,
  getProfilePhotoDate,
  groupPlantsByAmbiente,
  getNextStage,
  getPhotoShotsForPlants,
  getPhotoShotsForStage,
  getProfilePhotoShotKey,
  getStageActionLabel,
  getStageCounterDays,
  getStageDayInfo,
  getStageProgress,
  getStageRanges,
  getStageWeekInfo,
  getStageWeekForDay,
  getFoliarDueForDay,
  getFoliarAppliedLabel,
  getFoliarNutrientsForWeek,
  getFoliarReminderLabel,
  getHarvestWeightAction,
  getEstimatedDryWeight,
  getDryingSummary,
  getWeighInDateKey,
  isDryingFinished,
  getPlannedDose,
  isArchiveStageAction,
  isFoliarAppliedInWeek,
  isProfilePhotoImage,
  mapStageDayToPlant,
  parseTimeToMinutes,
  getRdwcGroups,
  getRdwcSolutionVolume,
  isGrowingPlant,
  isHarvestedPlant,
  isRdwcAmbiente,
  sortNutrientsByOrder,
  usesRdwcSatellites,
} from './plantsHelpers';

const ambientes = {
  rdwc3: { number: '3', rdwc: true },
  rdwc4: { number: '4', rdwc: true, centralVolume: 20 },
  normal2: { number: '2' },
};

const activePlants = [
  { id: 'p1', name: 'AK-47 1', ambienteId: 'rdwc3', etapa: 'Vegetativo', potVolume: 10 },
  { id: 'p2', name: 'AK-47 2', ambienteId: 'rdwc3', etapa: 'Vegetativo', potVolume: 10 },
  { id: 'p3', name: 'AK-47 3', ambienteId: 'rdwc3', etapa: 'Secado', potVolume: 10 },
  { id: 'p4', name: 'OG 1', ambienteId: 'normal2', etapa: 'Floracion', potVolume: 10 },
  { id: 'p5', name: 'OG 2', ambienteId: 'rdwc4', etapa: 'Curado', potVolume: 3 },
  { id: 'p6', name: 'OG 3', ambienteId: 'rdwc4', etapa: 'Vegetativo', potVolume: 3 },
  { id: 'p7', name: 'Suelta', etapa: 'Vegetativo', potVolume: 10 },
];

describe('estado de cosecha', () => {
  it('considera cosechadas las etapas de secado, curado y enfrascado', () => {
    expect(isHarvestedPlant({ etapa: 'Secado' })).toBe(true);
    expect(isHarvestedPlant({ etapa: 'Curado' })).toBe(true);
    expect(isHarvestedPlant({ etapa: 'Enfrascado' })).toBe(true);
    expect(isHarvestedPlant({ etapa: 'Floracion' })).toBe(false);
    expect(isHarvestedPlant(null)).toBe(false);
  });

  it('isGrowingPlant es el complemento de isHarvestedPlant', () => {
    expect(isGrowingPlant({ etapa: 'Vegetativo' })).toBe(true);
    expect(isGrowingPlant({ etapa: 'Curado' })).toBe(false);
    expect(isGrowingPlant(null)).toBe(false);
  });

  it('el paso de Lavado de Raices a Secado marca el inicio de la cosecha', () => {
    expect(getNextStage('Lavado de Raices')).toEqual({
      newStage: 'Secado',
      dateField: 'inicioSecado',
    });
  });

  it('Secado sigue a Curado y Curado es terminal', () => {
    expect(getNextStage('Secado')).toEqual({
      newStage: 'Curado',
      dateField: 'inicioCurado',
    });
    expect(getNextStage('Curado')).toBeNull();
  });

  it('al pasar a Secado saca la planta del ambiente', () => {
    expect(
      buildStageChange('Lavado de Raices', getNextStage('Lavado de Raices'), '10/10/2026')
    ).toEqual({
      etapa: 'Secado',
      inicioSecado: '10/10/2026',
      ambienteId: null,
    });
  });

  it('al pasar a Curado mantiene la planta fuera del ambiente y setea finalSecado', () => {
    expect(buildStageChange('Secado', getNextStage('Secado'), '20/10/2026')).toEqual({
      etapa: 'Curado',
      inicioCurado: '20/10/2026',
      finalSecado: '20/10/2026',
      ambienteId: null,
    });
  });

  it('en etapas de cultivo no toca el ambiente', () => {
    expect(buildStageChange('Vegetativo', getNextStage('Vegetativo'), '01/10/2026')).toEqual({
      etapa: 'Floracion',
      inicioFloracion: '01/10/2026',
    });
  });

  it('guarda la hora del cambio de etapa en un campo paralelo', () => {
    expect(
      buildStageChange('Vegetativo', getNextStage('Vegetativo'), '01/10/2026', '14:30')
    ).toEqual({
      etapa: 'Floracion',
      inicioFloracion: '01/10/2026',
      inicioFloracionTime: '14:30',
    });
  });

  it('guarda la hora de cosecha al pasar a Secado', () => {
    expect(
      buildStageChange('Lavado de Raices', getNextStage('Lavado de Raices'), '10/10/2026', '20:15')
    ).toEqual({
      etapa: 'Secado',
      inicioSecado: '10/10/2026',
      inicioSecadoTime: '20:15',
      ambienteId: null,
    });
  });

  it('sin siguiente etapa no arma update', () => {
    expect(buildStageChange('Curado', null, '01/10/2026')).toBeNull();
  });
});

describe('acción de pesaje después de cosechar', () => {
  it('durante el secado pide el peso húmedo todos los días', () => {
    expect(getHarvestWeightAction({ etapa: 'Secado' })).toMatchObject({
      tipo: 'humedo',
      label: 'Peso húmedo',
      sub: 'Pesaje diario',
      disabled: false,
    });
  });

  it('si ya hay un pesaje hoy, el botón queda deshabilitado por ese día', () => {
    const plant = {
      etapa: 'Secado',
      inicioSecado: '19/11/2026',
      pesajes: {
        '2026-11-20': { date: '20/11/2026', pesoHumedo: 120 },
      },
    };
    expect(getHarvestWeightAction(plant, new Date(2026, 10, 20, 12))).toMatchObject({
      tipo: 'humedo',
      sub: 'Hoy registrado',
      disabled: true,
    });
    expect(getHarvestWeightAction(plant, new Date(2026, 10, 21, 12))).toMatchObject({
      tipo: 'humedo',
      sub: 'Pesaje diario',
      disabled: false,
    });
  });

  it('recién con el secado terminado pide el peso seco', () => {
    expect(getHarvestWeightAction({
      etapa: 'Curado',
      inicioSecado: '01/11/2026',
      inicioCurado: '20/11/2026',
      finalSecado: '20/11/2026',
      pesoHumedo: 120,
      pesajes: { '2026-11-10': { date: '10/11/2026', pesoHumedo: 120 } },
    })).toMatchObject({
      tipo: 'seco',
      label: 'Peso seco',
      sub: 'Pesaje final',
      disabled: false,
    });
  });

  it('con el peso seco cargado queda deshabilitada y sigue visible', () => {
    expect(
      getHarvestWeightAction({
        etapa: 'Curado',
        finalSecado: '20/11/2026',
        pesoHumedo: 120,
        pesoSeco: 32,
      })
    ).toMatchObject({
      tipo: 'seco',
      label: 'Peso seco',
      disabled: true,
    });
  });

  it('no aplica a plantas en cultivo ni archivadas', () => {
    expect(getHarvestWeightAction({ etapa: 'Floracion' })).toBeNull();
    expect(getHarvestWeightAction({ etapa: 'Secado', isArchived: true })).toBeNull();
  });
});

describe('pesajes diarios y barra de secado', () => {
  const plant = {
    etapa: 'Secado',
    inicioSecado: '10/11/2026',
    pesoHumedo: 100,
    pesajes: {
      '2026-11-11': { date: '11/11/2026', pesoHumedo: 100 },
      '2026-11-14': { date: '14/11/2026', pesoHumedo: 70 },
      '2026-11-18': { date: '18/11/2026', pesoHumedo: 40 },
    },
  };

  it('estima el peso seco como el 22% del peso húmedo', () => {
    expect(getEstimatedDryWeight(100)).toBe(22);
    expect(getEstimatedDryWeight(86)).toBe(19);
    expect(getEstimatedDryWeight(null)).toBeNull();
  });

  it('usa el peso seco estimado guardado en el primer pesaje', () => {
    const summary = getDryingSummary({ ...plant, pesoSecoEstimado: 25 });
    expect(summary.estimatedDry).toBe(25);
    expect(Math.round(summary.percentage)).toBe(80);
  });

  it('usa la fecha como key estable de un único pesaje por día', () => {
    expect(getWeighInDateKey(new Date(2026, 10, 20, 15, 30))).toBe('2026-11-20');
    expect(getWeighInDateKey('20/11/2026')).toBe('2026-11-20');
  });

  it('calcula el avance por pérdida de agua hasta el peso seco estimado', () => {
    const summary = getDryingSummary(plant);
    expect(summary.startWeight).toBe(100);
    expect(summary.latestWeight).toBe(40);
    expect(summary.estimatedDry).toBe(22);
    expect(Math.round(summary.percentage)).toBe(77);
    expect(summary.markers).toHaveLength(3);
    expect(summary.markers[0].percent).toBe(0);
  });

  it('marca el secado como terminado al pasar a curado', () => {
    expect(isDryingFinished(plant)).toBe(false);
    expect(isDryingFinished({ ...plant, etapa: 'Curado', finalSecado: '20/11/2026' })).toBe(true);
    expect(isDryingFinished({ etapa: 'Enfrascado' })).toBe(true);
  });

  it('con peso seco real la barra llega al 100%', () => {
    const summary = getDryingSummary({ ...plant, pesoSeco: 21 });
    expect(summary.actualDry).toBe(21);
    expect(summary.percentage).toBe(100);
  });

  it('sin pesajes diarios conserva el peso húmedo legacy como único punto', () => {
    const summary = getDryingSummary({ etapa: 'Secado', pesoHumedo: 80 });
    expect(summary.markers).toHaveLength(1);
    expect(summary.markers[0]).toMatchObject({ pesoHumedo: 80, legacy: true });
  });

  it('filtra puntos y avance según el día seleccionado', () => {
    const day12 = getDryingSummary(plant, new Date(2026, 10, 12));
    expect(day12.markers).toHaveLength(1);
    expect(day12.percentage).toBe(0);

    const day14 = getDryingSummary(plant, new Date(2026, 10, 14));
    expect(day14.markers).toHaveLength(2);
    expect(day14.latestWeight).toBe(70);
    expect(Math.round(day14.percentage)).toBe(38);

    const day20 = getDryingSummary(plant, new Date(2026, 10, 20));
    expect(day20.markers).toHaveLength(3);
    expect(Math.round(day20.percentage)).toBe(77);
  });

  it('muestra el primer pesaje desde el día de cosecha, aunque se haya cargado después', () => {
    const lateFirst = {
      etapa: 'Secado',
      inicioSecado: '10/11/2026',
      pesoHumedo: 100,
      pesajes: {
        '2026-11-11': { date: '11/11/2026', pesoHumedo: 100 },
        '2026-11-12': { date: '12/11/2026', pesoHumedo: 60 },
      },
    };

    const beforeHarvest = getDryingSummary(lateFirst, new Date(2026, 10, 9));
    expect(beforeHarvest.markers).toHaveLength(0);
    expect(beforeHarvest.startWeight).toBeNull();

    const harvestDay = getDryingSummary(lateFirst, new Date(2026, 10, 10));
    expect(harvestDay.markers).toHaveLength(1);
    expect(harvestDay.percentage).toBe(0);

    const nextDay = getDryingSummary(lateFirst, new Date(2026, 10, 12));
    expect(nextDay.markers).toHaveLength(2);
    expect(nextDay.markers[1].pesoHumedo).toBe(60);
    expect(Math.round(nextDay.percentage)).toBe(51);
  });

  it('ignora pesajes previos a la cosecha y arranca en 0 el día de cosecha', () => {
    const withEarly = {
      etapa: 'Secado',
      inicioSecado: '19/11/2026',
      pesoHumedo: 86,
      pesajes: {
        '2026-11-16': { date: '16/11/2026', pesoHumedo: 70 },
        '2026-11-19': { date: '19/11/2026', pesoHumedo: 86 },
        '2026-11-20': { date: '20/11/2026', pesoHumedo: 60 },
      },
    };

    const harvestDay = getDryingSummary(withEarly, new Date(2026, 10, 19));
    expect(harvestDay.markers).toHaveLength(1);
    expect(harvestDay.markers[0].pesoHumedo).toBe(86);
    expect(harvestDay.percentage).toBe(0);

    const nextDay = getDryingSummary(withEarly, new Date(2026, 10, 20));
    expect(nextDay.markers).toHaveLength(2);
    expect(Math.round(nextDay.percentage)).toBe(39);
  });

  it('devuelve la medición vigente salvo en el primero y el último día', () => {
    expect(getDryingSummary(plant, new Date(2026, 10, 10)).dailyWeight).toBeNull();
    expect(getDryingSummary(plant, new Date(2026, 10, 11)).dailyWeight).toBe(100);
    expect(getDryingSummary(plant, new Date(2026, 10, 12)).dailyWeight).toBe(100);
    expect(getDryingSummary(plant, new Date(2026, 10, 14)).dailyWeight).toBe(70);
    expect(getDryingSummary(plant, new Date(2026, 10, 18)).dailyWeight).toBe(40);

    const closed = { ...plant, pesoSeco: 21, pesoSecoFecha: '20/11/2026' };
    expect(getDryingSummary(closed, new Date(2026, 10, 18)).dailyWeight).toBe(40);
    expect(getDryingSummary(closed, new Date(2026, 10, 20)).dailyWeight).toBeNull();
  });

  it('no muestra el cierre seco antes de su fecha', () => {
    const closed = { ...plant, pesoSeco: 21, pesoSecoFecha: '20/11/2026' };
    expect(getDryingSummary(closed, new Date(2026, 10, 18)).actualDry).toBeNull();
    expect(getDryingSummary(closed, new Date(2026, 10, 18)).percentage).not.toBe(100);
    expect(getDryingSummary(closed, new Date(2026, 10, 20)).actualDry).toBe(21);
    expect(getDryingSummary(closed, new Date(2026, 10, 20)).percentage).toBe(100);
  });

  it('suma los pesajes diarios y el cierre seco a la timeline', () => {
    const timeline = getPlantTimeline({
      ...plant,
      pesoSeco: 21,
      pesoSecoFecha: '20/11/2026',
      pesoSecoTime: '19:00',
    });
    expect(timeline.filter((e) => e.type === 'weighIn' && e.label === 'Peso húmedo')).toHaveLength(3);
    expect(timeline.find((e) => e.label === 'Peso seco')).toMatchObject({
      data: { peso: 21, time: '19:00' },
    });
  });
});

describe('tomas de fotos según la etapa', () => {
  it('en germinación pide solo raíces', () => {
    expect(getPhotoShotsForStage('Germinacion').map((shot) => shot.key)).toEqual(['raices']);
  });

  it('en vegetativo pide lejano y raíces', () => {
    expect(getPhotoShotsForStage('Vegetativo').map((shot) => shot.key)).toEqual(['lejano', 'raices']);
  });

  it('pide las tres tomas desde floración en adelante', () => {
    ['Floracion', 'Lavado de Raices', 'Secado', 'Curado', 'Enfrascado'].forEach((stage) => {
      expect(getPhotoShotsForStage(stage).map((shot) => shot.key)).toEqual([
        'lejano',
        'cercano',
        'raices',
      ]);
    });
  });

  it('sin etapa conocida conserva las tres tomas', () => {
    expect(getPhotoShotsForStage(undefined)).toHaveLength(3);
    expect(getPhotoShotsForStage('Etapa rara')).toHaveLength(3);
  });

  it('en una carga compartida usa el set más completo de las plantas elegidas', () => {
    expect(
      getPhotoShotsForPlants([{ etapa: 'Germinacion' }, { etapa: 'Germinacion' }]).map((shot) => shot.key)
    ).toEqual(['raices']);
    expect(
      getPhotoShotsForPlants([{ etapa: 'Germinacion' }, { etapa: 'Vegetativo' }]).map((shot) => shot.key)
    ).toEqual(['lejano', 'raices']);
    expect(
      getPhotoShotsForPlants([{ etapa: 'Vegetativo' }, { etapa: 'Floracion' }]).map((shot) => shot.key)
    ).toEqual(['lejano', 'cercano', 'raices']);
  });
});

describe('foto de perfil según la etapa', () => {
  it('en floración usa la toma cercana', () => {
    const plant = { etapa: 'Floracion' };
    expect(getProfilePhotoShotKey(plant)).toBe('cercano');
    expect(isProfilePhotoImage(plant, { shotType: 'Cercano' })).toBe(true);
    expect(isProfilePhotoImage(plant, { shotType: 'Lejano' })).toBe(false);
  });

  it('fuera de floración usa la toma lejana', () => {
    ['Germinacion', 'Vegetativo', 'Lavado de Raices', 'Secado', 'Curado', 'Enfrascado'].forEach((etapa) => {
      const plant = { etapa };
      expect(getProfilePhotoShotKey(plant)).toBe('lejano');
      expect(isProfilePhotoImage(plant, { shotType: 'Lejano' })).toBe(true);
      expect(isProfilePhotoImage(plant, { shotType: 'Cercano' })).toBe(false);
    });
  });

  it('no depende de mayúsculas en el label guardado', () => {
    expect(isProfilePhotoImage({ etapa: 'Vegetativo' }, { shotType: 'lejano' })).toBe(true);
    expect(isProfilePhotoImage({ etapa: 'Floracion' }, { shotType: 'cercano' })).toBe(true);
  });

  it('sin etapa conocida cae en lejano', () => {
    expect(getProfilePhotoShotKey(undefined)).toBe('lejano');
  });
});

describe('fecha de la foto de perfil', () => {
  const images = {
    'img-1': { date: '02/11/2026', url: 'https://cdn/1.jpg' },
    'img-2': { date: '26/10/2026', url: 'https://cdn/2.jpg' },
  };

  it('usa la key de la imagen que está como perfil', () => {
    expect(getProfilePhotoDate({
      profilePhotoKey: 'img-1',
      profilePhotoUrl: 'https://cdn/1.jpg',
      images,
    })).toBe('02/11/2026');
  });

  it('si falta la key busca por URL (datos viejos)', () => {
    expect(getProfilePhotoDate({
      profilePhotoUrl: 'https://cdn/2.jpg',
      images,
    })).toBe('26/10/2026');
  });

  it('devuelve vacío si no hay foto o no hay coincidencia', () => {
    expect(getProfilePhotoDate(null)).toBe('');
    expect(getProfilePhotoDate({ profilePhotoKey: 'missing', images })).toBe('');
  });
});

describe('slots de fotos por día', () => {
  it('ordena Lejano/Cercano/Raíces y completa huecos con fotos viejas', () => {
    const images = {
      a: { date: '1/5/2026', shotType: 'Raíces', url: 'raices' },
      b: { date: '01/05/2026', shotType: 'Lejano', url: 'lejano' },
      c: { date: '01/05/2026', url: 'vieja' },
      d: { date: '02/05/2026', shotType: 'Cercano', url: 'cercano' },
    };

    expect(getDayPhotoSlots(images, '1/5/2026').map((photo) => photo?.url))
      .toEqual(['lejano', 'vieja', 'raices']);
    expect(getDayPhotoSlots(images, '02/05/2026').map((photo) => photo?.url ?? null))
      .toEqual([null, 'cercano', null]);
  });
});

describe('etiqueta de la acción de etapa', () => {
  it('nombra cada acción según la etapa actual', () => {
    expect(getStageActionLabel('Germinacion')).toBe('Iniciar vegetativo');
    expect(getStageActionLabel('Vegetativo')).toBe('Iniciar floracion');
    expect(getStageActionLabel('Floracion')).toBe('Iniciar Lavado');
    expect(getStageActionLabel('Lavado de Raices')).toBe('Cosechar');
    expect(getStageActionLabel('Secado')).toBe('Iniciar curado');
    expect(getStageActionLabel('Curado')).toBe('Enviar al archivo');
    expect(getStageActionLabel('Enfrascado')).toBe('Enviar al archivo');
  });

  it('solo Curado/Enfrascado archivan en vez de avanzar', () => {
    expect(isArchiveStageAction('Curado')).toBe(true);
    expect(isArchiveStageAction('Enfrascado')).toBe(true);
    expect(isArchiveStageAction('Lavado de Raices')).toBe(false);
    expect(isArchiveStageAction('Secado')).toBe(false);
    expect(isArchiveStageAction(null)).toBe(false);
  });
});

describe('progreso de una etapa', () => {
  // 10/10/2026: "hoy" de referencia para las etapas que siguen en curso.
  const now = new Date(2026, 9, 10);

  it('calcula el porcentaje sobre la duración total cuando la etapa terminó', () => {
    const progress = (day) => (
      getStageProgress('01/10/2026', '11/10/2026', new Date(2026, 9, day), now).percentage
    );
    expect(progress(1)).toBe(10);
    expect(progress(6)).toBe(60);
    expect(progress(10)).toBe(100);
    expect(progress(15)).toBe(100);
  });

  it('usa hoy como el 100% de la etapa en curso y no supera la barra en el futuro', () => {
    const progress = (day) => (
      getStageProgress('01/10/2026', null, new Date(2026, 9, day), now).percentage
    );
    expect(progress(1)).toBe(10);
    expect(progress(6)).toBe(60);
    expect(progress(10)).toBe(100);
    expect(progress(25)).toBe(100);
  });

  it('devuelve 0 antes de que empiece la etapa', () => {
    expect(getStageProgress('01/10/2026', '11/10/2026', new Date(2026, 8, 30), now)).toEqual({
      percentage: 0,
      dayNumber: 0,
      totalDays: null,
      started: false,
    });
  });

  it('con includeEndDay el día de cosecha completa el Lavado', () => {
    const progress = (day) => getStageProgress(
      '15/11/2026',
      '19/11/2026',
      new Date(2026, 10, day),
      now,
      { includeEndDay: true }
    ).percentage;

    expect(progress(18)).toBe(80);
    expect(progress(19)).toBe(100);
  });

  it('con startOffsetDays Secado empieza al día siguiente de la cosecha', () => {
    const progress = (month, day, ref) => getStageProgress(
      '19/11/2026',
      null,
      new Date(2026, month, day),
      ref,
      { startOffsetDays: 1 }
    );

    expect(progress(10, 19, now).started).toBe(false);
    expect(progress(10, 20, new Date(2026, 10, 21)).dayNumber).toBe(1);
  });
});

describe('contador de días de la etapa en la barra de vida', () => {
  const plant = {
    inicioFloracion: '01/10/2026',
    inicioLavado: '29/10/2026',
  };

  it('la Floración sigue sumando días durante el Lavado de Raíces', () => {
    const days = (day) => getStageCounterDays(
      plant,
      'Floracion',
      plant.inicioFloracion,
      plant.inicioLavado,
      new Date(2026, 9, day)
    );

    expect(days(28)).toBe(28);
    expect(days(29)).toBe(29);
    expect(days(31)).toBe(31);
  });

  it('al cosechar, el contador de Floración incluye el día de cosecha y queda en el total', () => {
    const harvested = { ...plant, inicioSecado: '10/11/2026' };
    const days = (month, day) => getStageCounterDays(
      harvested,
      'Floracion',
      harvested.inicioFloracion,
      harvested.inicioLavado,
      new Date(2026, month, day)
    );

    // Del 01/10 al 10/11 inclusive: 31 días de octubre + 10 de noviembre.
    expect(days(10, 9)).toBe(40);
    expect(days(10, 10)).toBe(41);
    expect(days(10, 20)).toBe(41);
  });

  it('no cambia el conteo del resto de las etapas', () => {
    expect(getStageCounterDays(plant, 'Vegetativo', '01/09/2026', '01/10/2026', new Date(2026, 9, 5))).toBe(30);
    expect(getStageCounterDays(plant, 'Lavado de Raices', '29/10/2026', '10/11/2026', new Date(2026, 10, 5))).toBe(8);
  });

  it('el Lavado incluye el día de cosecha y Secado arranca al día siguiente', () => {
    const harvested = { ...plant, inicioSecado: '10/11/2026' };
    const lavado = (day) => getStageCounterDays(
      harvested,
      'Lavado de Raices',
      harvested.inicioLavado,
      harvested.inicioSecado,
      new Date(2026, 10, day)
    );
    const secado = (day) => getStageCounterDays(
      harvested,
      'Secado',
      harvested.inicioSecado,
      null,
      new Date(2026, 10, day)
    );

    expect(lavado(9)).toBe(12);
    expect(lavado(10)).toBe(13);
    expect(secado(10)).toBeNull();
    expect(secado(11)).toBe(1);
    expect(secado(12)).toBe(2);
  });

  it('devuelve null antes de que empiece la etapa', () => {
    expect(getStageCounterDays(plant, 'Floracion', plant.inicioFloracion, plant.inicioLavado, new Date(2026, 8, 30))).toBeNull();
  });
});

describe('etapa y día en el visor de fotos', () => {
  const plant = {
    inicioFloracion: '09/10/2026',
    inicioLavado: '15/11/2026',
    inicioSecado: '25/11/2026',
  };

  it('en Lavado de Raíces agrega los días y semanas de flora', () => {
    const info = getStageDayInfo(plant, '19/11/2026');

    expect(info.stage).toBe('Lavado de Raices');
    expect(info.days).toBe(5);
    expect(info.flowering).toEqual({ stage: 'Floracion', days: 42, weeks: 6 });
    expect(info.detail).toBe('Día 42 (S6) · 5d · Lavado');
  });

  it('actualiza ambos contadores al navegar día a día', () => {
    expect(getStageDayInfo(plant, '14/11/2026').detail)
      .toBe('Día 37 (S6) · Floracion');
    expect(getStageDayInfo(plant, '20/11/2026').detail)
      .toBe('Día 43 (S7) · 6d · Lavado');
  });

  it('el día de cosecha sigue contando como Lavado y Floración', () => {
    const info = getStageDayInfo(plant, '25/11/2026');

    expect(info.stage).toBe('Lavado de Raices');
    expect(info.days).toBe(11);
    expect(info.flowering).toEqual({ stage: 'Floracion', days: 48, weeks: 7 });
    expect(info.detail).toBe('Día 48 (S7) · 11d · Lavado');
  });

  it('deja de mostrar flora al día siguiente de la cosecha', () => {
    const info = getStageDayInfo(plant, '26/11/2026');

    expect(info.stage).toBe('Secado');
    expect(info.flowering).toBeNull();
    expect(info.detail).toBe('Día 1 · Secado');
  });

  it('la comparación usa el contador de flora de la planta destino', () => {
    const target = {
      inicioFloracion: '01/10/2026',
      inicioLavado: '10/11/2026',
    };

    const mapping = mapStageDayToPlant(plant, '19/11/2026', target);

    expect(mapping.dateKey).toBe('14/11/2026');
    expect(mapping.detail).toBe('Día 45 (S7) · 5d · Lavado');
    expect(mapping.flowering).toEqual({ stage: 'Floracion', days: 45, weeks: 7 });
  });
});

describe('día de apertura de una planta archivada', () => {
  it('abre en el día de cosecha, que es el último día de Lavado', () => {
    const date = getArchivedPlantDay({
      isArchived: true,
      inicioLavado: '15/11/2026',
      inicioSecado: '19/11/2026',
    });

    expect([date.getFullYear(), date.getMonth() + 1, date.getDate()]).toEqual([2026, 11, 19]);
  });
});

describe('rangos de etapa', () => {
  const plant = {
    birthDate: '11/08/2025',
    inicioVegetativo: '18/08/2025',
    inicioFloracion: '09/10/2025',
    inicioLavado: '15/11/2025',
    inicioSecado: '19/11/2025',
  };
  const utcParts = (ts) => {
    const date = new Date(ts);
    return [date.getUTCDate(), date.getUTCMonth() + 1, date.getUTCFullYear()];
  };

  it('el día de cosecha queda dentro de Lavado y Secado arranca al día siguiente', () => {
    const ranges = getStageRanges(plant);
    const lavado = ranges.find((range) => range.stage === 'Lavado de Raices');
    const secado = ranges.find((range) => range.stage === 'Secado');

    expect(utcParts(lavado.end)).toEqual([20, 11, 2025]);
    expect(utcParts(secado.start)).toEqual([20, 11, 2025]);
  });
});

describe('salto al último día de la etapa anterior', () => {
  const plant = {
    birthDate: '11/08/2026',
    inicioVegetativo: '18/08/2026',
    inicioFloracion: '09/10/2026',
    inicioLavado: '25/10/2026',
    inicioSecado: '10/11/2026',
    inicioCurado: '20/11/2026',
  };
  const dateParts = (date) => [date.getFullYear(), date.getMonth() + 1, date.getDate()];

  it('desde Vegetativo va al último día de Germinación', () => {
    expect(dateParts(getPreviousStageLastDay(plant, new Date(2026, 8, 1)))).toEqual([2026, 8, 17]);
  });

  it('desde Floración va al último día de Vegetativo', () => {
    expect(dateParts(getPreviousStageLastDay(plant, new Date(2026, 9, 21)))).toEqual([2026, 10, 8]);
  });

  it('desde Lavado va al último día de Floración', () => {
    expect(dateParts(getPreviousStageLastDay(plant, new Date(2026, 9, 30)))).toEqual([2026, 10, 24]);
  });

  it('desde Secado va al último día de Lavado', () => {
    expect(dateParts(getPreviousStageLastDay(plant, new Date(2026, 10, 15)))).toEqual([2026, 11, 10]);
  });

  it('desde Curado va al último día de Secado', () => {
    expect(dateParts(getPreviousStageLastDay(plant, new Date(2026, 10, 25)))).toEqual([2026, 11, 19]);
  });

  it('no mueve si está en la primera etapa o antes de nacer', () => {
    expect(getPreviousStageLastDay(plant, new Date(2026, 7, 12))).toBeNull();
    expect(getPreviousStageLastDay(plant, new Date(2026, 7, 1))).toBeNull();
    expect(getPreviousStageLastDay(null, new Date(2026, 7, 12))).toBeNull();
  });
});

describe('salto al último día de la etapa siguiente', () => {
  const plant = {
    birthDate: '11/08/2026',
    inicioVegetativo: '18/08/2026',
    inicioFloracion: '09/10/2026',
    inicioLavado: '25/10/2026',
    inicioSecado: '10/11/2026',
    inicioCurado: '20/11/2026',
  };
  // La etapa en curso (Curado) termina hoy: 1/12/2026.
  const now = new Date(2026, 11, 1);
  const dateParts = (date) => [date.getFullYear(), date.getMonth() + 1, date.getDate()];

  it('desde Germinación va al último día de Germinación', () => {
    expect(dateParts(getNextStageLastDay(plant, new Date(2026, 7, 12), now))).toEqual([2026, 8, 17]);
  });

  it('desde Vegetativo va al último día de Vegetativo', () => {
    expect(dateParts(getNextStageLastDay(plant, new Date(2026, 8, 1), now))).toEqual([2026, 10, 8]);
  });

  it('desde un día de inicio salta al último día de esa etapa', () => {
    expect(dateParts(getNextStageLastDay(plant, new Date(2026, 9, 9), now))).toEqual([2026, 10, 24]);
  });

  it('desde Secado va al último día de Secado', () => {
    expect(dateParts(getNextStageLastDay(plant, new Date(2026, 10, 15), now))).toEqual([2026, 11, 19]);
  });

  it('en la etapa actual usa hoy como último día', () => {
    expect(dateParts(getNextStageLastDay(plant, new Date(2026, 10, 25), now))).toEqual([2026, 12, 1]);
  });

  it('antes del nacimiento va al último día de Germinación', () => {
    expect(dateParts(getNextStageLastDay(plant, new Date(2026, 7, 1), now))).toEqual([2026, 8, 17]);
  });

  it('no mueve si ya está en el último día de la etapa actual o no hay datos', () => {
    expect(getNextStageLastDay(plant, now, now)).toBeNull();
    expect(getNextStageLastDay(null, new Date(2026, 10, 25), now)).toBeNull();
  });

  it('en una planta archivada no agrega hoy como fin de etapa', () => {
    const archived = { ...plant, isArchived: true };
    expect(dateParts(getNextStageLastDay(archived, new Date(2026, 10, 15), now))).toEqual([2026, 11, 19]);
    expect(getNextStageLastDay(archived, new Date(2026, 10, 25), now)).toBeNull();
  });
});

describe('RDWC', () => {
  it('detecta solo los ambientes con la bandera activa', () => {
    expect(isRdwcAmbiente(ambientes, 'rdwc3')).toBe(true);
    expect(isRdwcAmbiente(ambientes, 'normal2')).toBe(false);
    expect(isRdwcAmbiente(ambientes, undefined)).toBe(false);
    expect(isRdwcAmbiente(null, 'rdwc3')).toBe(false);
  });

  it('agrupa las plantas en cultivo por ambiente RDWC y excluye las cosechadas', () => {
    expect(getRdwcGroups(activePlants, ambientes)).toEqual({
      rdwc3: ['p1', 'p2'],
      rdwc4: ['p6'],
    });
  });

  it('en macetas de 10 L usa un único recipiente compartido', () => {
    expect(getRdwcSolutionVolume(ambientes.rdwc3, activePlants[0])).toBe(10);
  });

  it('en macetas de 3 L suma 4 satélites + el balde central del ambiente', () => {
    expect(getRdwcSolutionVolume(ambientes.rdwc4, activePlants[5])).toBe(12 + 20);
  });

  it('si falta el balde central, devuelve 0 para que el wizard pida el dato', () => {
    expect(getRdwcSolutionVolume(ambientes.rdwc3, { potVolume: 3 })).toBe(0);
  });

  it('sin volumen de maceta devuelve 0', () => {
    expect(getRdwcSolutionVolume(ambientes.rdwc3, {})).toBe(0);
    expect(getRdwcSolutionVolume(null, { potVolume: 3 })).toBe(0);
  });

  it('detecta el sistema de satélites de 3 L', () => {
    expect(usesRdwcSatellites({ potVolume: 3 })).toBe(true);
    expect(usesRdwcSatellites({ potVolume: 10 })).toBe(false);
    expect(usesRdwcSatellites(null)).toBe(false);
  });

  it('precarga todo el RDWC pero excluye las cosechadas', () => {
    const selection = getInitialPlantSelection(activePlants, ambientes, 'p1');
    expect([...selection]).toEqual(['p1', 'p2']);
  });

  it('precarga solo la planta de origen si no es RDWC', () => {
    const selection = getInitialPlantSelection(activePlants, ambientes, 'p4');
    expect([...selection]).toEqual(['p4']);
  });

  it('si la planta de origen está cosechada, no arrastra el bloque RDWC', () => {
    const selection = getInitialPlantSelection(activePlants, ambientes, 'p3');
    expect([...selection]).toEqual(['p3']);
  });

  it('sin planta de origen no selecciona nada', () => {
    expect(getInitialPlantSelection(activePlants, ambientes, null).size).toBe(0);
  });
});

describe('getAmbientPlants', () => {
  it('mantiene el comportamiento original sin excludeHarvested', () => {
    expect(getAmbientPlants(activePlants, 'p1').map((p) => p.id)).toEqual(['p1', 'p2', 'p3']);
    expect(getAmbientPlants(activePlants, null)).toBe(activePlants);
  });

  it('excluye las cosechadas cuando se pide', () => {
    expect(
      getAmbientPlants(activePlants, 'p1', { excludeHarvested: true }).map((p) => p.id)
    ).toEqual(['p1', 'p2']);
  });

  it('si el origen está cosechado, devuelve solo esa planta', () => {
    expect(
      getAmbientPlants(activePlants, 'p3', { excludeHarvested: true }).map((p) => p.id)
    ).toEqual(['p3']);
  });

  it('sin origen y con excludeHarvested devuelve todas las que están en cultivo', () => {
    expect(
      getAmbientPlants(activePlants, null, { excludeHarvested: true }).map((p) => p.id)
    ).toEqual(['p1', 'p2', 'p4', 'p6', 'p7']);
  });
});

describe('groupPlantsByAmbiente', () => {
  it('ordena por número de ambiente (numérico) y deja "Sin ambiente" al final', () => {
    const ambientesOrden = {
      a4: { number: '4' },
      a1: { number: '1' },
      a10: { number: '10' },
    };
    const plants = [
      { id: 'sin', name: 'Suelta' },
      { id: 'p4', ambienteId: 'a4' },
      { id: 'p10', ambienteId: 'a10' },
      { id: 'p1', ambienteId: 'a1' },
      { id: 'huerfana', ambienteId: 'borrado' },
    ];

    const sections = groupPlantsByAmbiente(plants, ambientesOrden);

    expect(sections.map((s) => (s.number == null ? 'sin' : s.number))).toEqual(['1', '4', '10', 'sin']);
    expect(sections[0].plants.map((p) => p.id)).toEqual(['p1']);
    expect(sections[3].plants.map((p) => p.id)).toEqual(['sin', 'huerfana']);
  });

  it('conserva el orden original de las plantas dentro de cada ambiente', () => {
    const sections = groupPlantsByAmbiente(activePlants, ambientes);
    const rdwc3 = sections.find((s) => s.key === 'rdwc3');

    expect(rdwc3.plants.map((p) => p.id)).toEqual(['p1', 'p2', 'p3']);
    expect(rdwc3.rdwc).toBe(true);
  });

  it('sin plantas devuelve una lista vacía', () => {
    expect(groupPlantsByAmbiente([], ambientes)).toEqual([]);
    expect(groupPlantsByAmbiente(null, ambientes)).toEqual([]);
  });
});

describe('buildDoseAdjustment', () => {
  it('conserva el porcentaje preset aunque la dosis se redondee', () => {
    expect(
      buildDoseAdjustment({ originalDose: 0.25, appliedDose: 0.06, presetPercent: 25 })
    ).toEqual({
      originalDose: 0.25,
      appliedDose: 0.06,
      dosePercent: 25,
      edited: true,
    });
  });

  it('calcula el porcentaje cuando la dosis se escribe a mano', () => {
    expect(
      buildDoseAdjustment({ originalDose: 0.5, appliedDose: 0.25 })
    ).toMatchObject({ dosePercent: 50, edited: true });
  });

  it('no marca edición si la dosis aplicada es la original', () => {
    expect(
      buildDoseAdjustment({ originalDose: 1, appliedDose: 1 })
    ).toMatchObject({ dosePercent: 100, edited: false });
  });

  it('sin dosis original no calcula porcentaje', () => {
    expect(
      buildDoseAdjustment({ originalDose: 0, appliedDose: 0.5 })
    ).toMatchObject({ dosePercent: null, edited: true });
  });
});

describe('foliares por etapa y semana', () => {
  it('calcula la semana desde el inicio de la etapa', () => {
    const plant = { etapa: 'Vegetativo', inicioVegetativo: '01/11/2026' };
    expect(getStageWeekInfo(plant, new Date(2026, 10, 8))).toMatchObject({
      etapa: 'Vegetativo',
      week: 2,
      daysIn: 8,
    });
  });

  it('limita la semana al máximo del cronograma', () => {
    const plant = { etapa: 'Floracion', inicioFloracion: '01/01/2026' };
    expect(getStageWeekInfo(plant, new Date(2026, 10, 8)).week).toBe(9);
  });

  it('usa semana 1 en etapas sin cronograma semanal', () => {
    const plant = { etapa: 'Secado', inicioSecado: '01/11/2026' };
    expect(getStageWeekInfo(plant, new Date(2026, 10, 8))).toMatchObject({
      etapa: 'Secado',
      week: 1,
      daysIn: 0,
    });
  });

  it('devuelve dosis planificada sólo cuando existe', () => {
    const plan = { Vegetativo: { 2: { nutrients: { a: { mlPerL: 2 } } } } };
    expect(getPlannedDose(plan, 'Vegetativo', 2, 'a')).toBe(2);
    expect(getPlannedDose(plan, 'Vegetativo', 3, 'a')).toBe(0);
    expect(getPlannedDose(plan, 'Vegetativo', 2, 'b')).toBe(0);
  });

  it('selecciona sólo foliares con dosis en la semana', () => {
    const nutrients = [
      { id: 'a', name: 'Bio Grow' },
      { id: 'b', name: 'Bio Bloom', foliar: true },
      { id: 'c', name: 'Top Max', foliar: true },
    ];
    const plan = { Floracion: { 3: { nutrients: { b: { mlPerL: 1.5 }, c: { mlPerL: 0 } } } } };

    expect(getFoliarNutrientsForWeek(nutrients, plan, 'Floracion', 3)).toEqual([
      expect.objectContaining({ id: 'b', name: 'Bio Bloom', suggestion: 1.5 }),
    ]);
  });

  it('no devuelve foliares si la etapa no tiene plan', () => {
    const nutrients = [{ id: 'b', name: 'Bio Bloom', foliar: true }];
    expect(getFoliarNutrientsForWeek(nutrients, {}, '', 3)).toEqual([]);
  });

  it('resuelve los foliares de una planta según su etapa y semana', () => {
    const plant = { etapa: 'Vegetativo', inicioVegetativo: '01/11/2026' };
    const nutrients = [{ id: 'k9', name: 'K9', foliar: true }];
    const plan = { Vegetativo: { 2: { nutrients: { k9: { mlPerL: 0.5 } } } } };

    const { weekInfo, due } = getFoliarDueForDay(plant, nutrients, plan, new Date(2026, 10, 8));
    expect(weekInfo).toMatchObject({ etapa: 'Vegetativo', week: 2 });
    expect(due).toEqual([expect.objectContaining({ name: 'K9', suggestion: 0.5 })]);
  });

  it('calcula etapa y semana de un día del historial', () => {
    const plant = {
      birthDate: '01/10/2026',
      inicioVegetativo: '15/10/2026',
      inicioFloracion: '15/11/2026',
      etapa: 'Floracion',
    };

    expect(getStageWeekForDay(plant, new Date(2026, 9, 25))).toMatchObject({
      etapa: 'Vegetativo',
      week: 2,
    });
    expect(getStageWeekForDay(plant, new Date(2026, 10, 20))).toMatchObject({
      etapa: 'Floracion',
      week: 1,
    });
  });

  it('detecta si el aditivo ya se aplicó dentro de la semana', () => {
    const plant = {
      additives: {
        a1: { date: '20/11/2026', aditives: [{ id: 'k9', name: 'K9' }] },
      },
    };
    const stagePlant = { inicioFloracion: '15/11/2026', etapa: 'Floracion' };
    const week1 = getStageWeekForDay(stagePlant, new Date(2026, 10, 20));
    const week2 = getStageWeekForDay(stagePlant, new Date(2026, 10, 29));

    expect(isFoliarAppliedInWeek(plant, 'k9', week1)).toBe(true);
    expect(isFoliarAppliedInWeek(plant, 'k9', week2)).toBe(false);
    expect(isFoliarAppliedInWeek(plant, 'otro', week1)).toBe(false);
  });

  it('arma el texto del chip con uno o varios foliares', () => {
    expect(getFoliarReminderLabel([{ name: 'K9' }])).toBe('Aplicar K9 foliar');
    expect(getFoliarReminderLabel([{ name: 'K9' }, { name: 'Bio Bloom' }]))
      .toBe('Aplicar K9 y Bio Bloom foliar');
    expect(getFoliarReminderLabel([{ name: 'K9' }, { name: 'Bio Bloom' }, { name: 'Top Max' }]))
      .toBe('Aplicar K9, Bio Bloom +1 foliar');
  });

  it('arma el texto del chip cuando el foliar ya se aplicó', () => {
    expect(getFoliarAppliedLabel([{ name: 'K9' }])).toBe('K9 aplicado');
    expect(getFoliarAppliedLabel([{ name: 'K9' }, { name: 'Bio Bloom' }]))
      .toBe('K9 y Bio Bloom aplicados');
  });
});

describe('aditivos foliares en la timeline', () => {
  it('incluye la aplicación de aditivos como actividad propia', () => {
    const plant = {
      additives: {
        a1: {
          date: '10/11/2026',
          aditives: [{ id: 'n1', name: 'Bio Bloom', mlPerL: 2 }],
        },
      },
    };

    const event = getPlantTimeline(plant).find((e) => e.type === 'additive');
    expect(event).toMatchObject({
      label: 'Aditivo foliar',
      color: '#7CB342',
      data: { aditives: [{ id: 'n1', name: 'Bio Bloom', mlPerL: 2 }] },
    });
  });
});

describe('orden manual de nutrientes', () => {
  it('ordena por el campo order', () => {
    const nutrients = [
      { id: 'c', order: 2 },
      { id: 'a', order: 0 },
      { id: 'b', order: 1 },
    ];
    expect(sortNutrientsByOrder(nutrients).map((n) => n.id)).toEqual(['a', 'b', 'c']);
  });

  it('deja al final los que todavía no tienen order, sin alterar su orden relativo', () => {
    const nutrients = [
      { id: 'nuevo1' },
      { id: 'a', order: 1 },
      { id: 'nuevo2' },
      { id: 'b', order: 0 },
    ];
    expect(sortNutrientsByOrder(nutrients).map((n) => n.id)).toEqual(['b', 'a', 'nuevo1', 'nuevo2']);
  });

  it('no muta el array original', () => {
    const nutrients = [{ id: 'b', order: 1 }, { id: 'a', order: 0 }];
    sortNutrientsByOrder(nutrients);
    expect(nutrients.map((n) => n.id)).toEqual(['b', 'a']);
  });
});

describe('etiqueta del día seleccionado', () => {
  it('incluye el día abreviado y el año reducido', () => {
    expect(formatDayLabel('06/11/2026')).toBe('Vie 06/11/26');
    expect(formatDayLabel('01/01/2026')).toBe('Jue 01/01/26');
  });

  it('devuelve el valor original si la fecha no es válida', () => {
    expect(formatDayLabel('')).toBe('');
    expect(formatDayLabel('sin fecha')).toBe('sin fecha');
  });
});

describe('hora de las actividades', () => {
  it('parsea "HH:mm" a minutos desde las 00:00', () => {
    expect(parseTimeToMinutes('00:00')).toBe(0);
    expect(parseTimeToMinutes('09:05')).toBe(545);
    expect(parseTimeToMinutes('23:59')).toBe(1439);
    expect(parseTimeToMinutes('')).toBeNull();
    expect(parseTimeToMinutes('25:00')).toBeNull();
    expect(parseTimeToMinutes(null)).toBeNull();
  });

  it('ordena los eventos del mismo día por hora', () => {
    const events = [
      { date: '10/10/2026', data: { time: '18:30' } },
      { date: '10/10/2026', data: { time: '08:00' } },
      { date: '09/10/2026', data: { time: '23:00' } },
    ];

    expect([...events].sort(compareEventsByDateTime).map((e) => e.data.time))
      .toEqual(['23:00', '08:00', '18:30']);
  });

  it('deja primero los eventos sin hora del mismo día', () => {
    const events = [
      { date: '10/10/2026', data: { time: '10:00' } },
      { date: '10/10/2026', data: {} },
    ];

    expect([...events].sort(compareEventsByDateTime)[0].data.time).toBeUndefined();
  });

  it('getPlantTimeline incluye y ordena por la hora guardada', () => {
    const plant = {
      irrigations: { a: { date: '10/10/2026', time: '18:00' } },
      prunings: { b: { date: '10/10/2026', time: '09:00' } },
    };

    expect(getPlantTimeline(plant).map((e) => e.data.time)).toEqual(['09:00', '18:00']);
  });

  it('getPlantTimeline incluye la hora del cambio de etapa', () => {
    const plant = {
      inicioVegetativo: '10/10/2026',
      inicioVegetativoTime: '07:30',
    };

    const event = getPlantTimeline(plant).find((e) => e.type === 'stageChange');
    expect(event.data.time).toBe('07:30');
  });
});

describe('orden de fotos por ambiente', () => {
  const group = [
    { id: 'p1', name: 'Planta 1', potVolume: 3 },
    { id: 'p2', name: 'Planta 2', potVolume: 3 },
    { id: 'p3', name: 'Planta 3', potVolume: 3 },
    { id: 'p4', name: 'Planta 4', potVolume: 3 },
  ];
  const ids = (list) => list.map((plant) => plant.id);
  const ambiente3 = { number: '3', rdwc: true };
  const ambiente4 = { number: '4', rdwc: true };

  it('sin configuración usa 4 → 3 → 2 → 1 en los ambientes 2 y 3', () => {
    expect(getPhotoOrderPositions(ambiente3, group)).toEqual([4, 3, 2, 1]);
    expect(ids(getPhotoOrderPlants(group, ambiente3))).toEqual(['p4', 'p3', 'p2', 'p1']);
  });

  it('sin configuración usa 3 → 4 → 2 → 1 en el ambiente 4', () => {
    expect(getPhotoOrderPositions(ambiente4, group)).toEqual([3, 4, 2, 1]);
    expect(ids(getPhotoOrderPlants(group, ambiente4))).toEqual(['p3', 'p4', 'p2', 'p1']);
  });

  it('mantiene los 4 lugares aunque el ambiente tenga 3 plantas', () => {
    const threePlants = group.slice(0, 3);

    expect(getPhotoOrderSize(threePlants)).toBe(4);
    expect(getPhotoOrderPositions(ambiente3, threePlants)).toEqual([4, 3, 2, 1]);
    // El número 4 no existe hoy: se saltea al avanzar.
    expect(ids(getPhotoOrderPlants(threePlants, ambiente3))).toEqual(['p3', 'p2', 'p1']);
  });

  it('filtra por número de planta, no por la posición en la lista', () => {
    const shuffled = [group[3], group[1], group[0], group[2]]; // 4, 2, 1, 3
    expect(ids(getPhotoOrderPlants(shuffled, ambiente4))).toEqual(['p3', 'p4', 'p2', 'p1']);

    // Falta la número 3: el lugar queda desactivado y se saltea.
    const missing3 = [group[0], group[1], group[3]]; // 1, 2, 4
    expect(ids(getPhotoOrderPlants(missing3, ambiente3))).toEqual(['p4', 'p2', 'p1']);
  });

  it('incluye una entrada sin planta para el número faltante', () => {
    const threePlants = group.slice(0, 3);

    const entries = getPhotoOrderEntries(threePlants, ambiente3);
    expect(entries.map((entry) => entry.number)).toEqual([4, 3, 2, 1]);
    expect(entries.map((entry) => entry.plant?.id || null)).toEqual([null, 'p3', 'p2', 'p1']);
  });

  it('no pierde plantas con el mismo número y completa el hueco con la sobrante', () => {
    // Tres plantas del grupo original (1, 2, 3) + una de otra tanda que también
    // termina en 2. La base "planta" tiene más hermanas, así que conserva el 2;
    // la de la otra tanda completa el lugar 4 que quedó libre.
    const withReplacement = [
      group[0],
      group[1],
      group[2],
      { id: 'p9', name: 'Otra 2', potVolume: 3 },
    ];

    const entries = getPhotoOrderEntries(withReplacement, ambiente4);

    expect(entries.map((entry) => entry.number)).toEqual([3, 4, 2, 1]);
    expect(entries.map((entry) => entry.plant?.id || null)).toEqual(['p3', 'p9', 'p2', 'p1']);
    expect(ids(getPhotoOrderPlants(withReplacement, ambiente4))).toEqual(['p3', 'p9', 'p2', 'p1']);
  });

  it('conserva las dos plantas aunque compartan número y nombre completo', () => {
    const duplicated = [
      group[0],
      group[1],
      group[2],
      { id: 'p2b', name: 'Planta 2', potVolume: 3 },
    ];

    const entries = getPhotoOrderEntries(duplicated, ambiente4);

    expect(entries).toHaveLength(4);
    expect(entries.every((entry) => entry.plant)).toBe(true);
    expect(entries.map((entry) => entry.plant.id).sort()).toEqual(['p1', 'p2', 'p2b', 'p3']);
  });

  it('agrega al final las plantas que no entran en los 4 lugares', () => {
    const fivePlants = [
      ...group,
      { id: 'p9', name: 'Otra 2', potVolume: 3 },
    ];

    const entries = getPhotoOrderEntries(fivePlants, ambiente4);

    expect(entries).toHaveLength(5);
    expect(entries.map((entry) => entry.number)).toEqual([3, 4, 2, 1, null]);
    expect(entries[4].plant.id).toBe('p9');
  });

  it('respeta el orden guardado con posiciones', () => {
    const ambiente = { ...ambiente3, photoOrder: [1, 2, 3, 4] };

    expect(getPhotoOrderPositions(ambiente, group)).toEqual([1, 2, 3, 4]);
    expect(ids(getPhotoOrderPlants(group, ambiente))).toEqual(['p1', 'p2', 'p3', 'p4']);
  });

  it('migra el formato anterior de ids a posiciones', () => {
    const ambiente = { ...ambiente3, photoOrder: ['p4', 'p3', 'p2', 'p1'] };

    expect(getPhotoOrderPositions(ambiente, group)).toEqual([4, 3, 2, 1]);
  });

  it('ignora el orden viejo natural para aplicar el default del ambiente', () => {
    const ambiente = { ...ambiente4, photoOrder: ['p1', 'p2', 'p3', 'p4'] };

    expect(getPhotoOrderPositions(ambiente, group)).toEqual([3, 4, 2, 1]);
  });

  it('siempre tiene al menos 4 lugares, también en baldes de 10 L', () => {
    const shared = group.slice(0, 3).map((plant) => ({ ...plant, potVolume: 10 }));

    expect(getPhotoOrderSize(shared)).toBe(4);
    // Sin satélites de 3 L no aplica el default por número de ambiente.
    expect(getPhotoOrderPositions(ambiente3, shared)).toEqual([1, 2, 3, 4]);
  });

  it('avanza 4 → 3 → 2 → 1 en los ambientes 2 y 3', () => {
    const ordered = getPhotoOrderPlants(group, ambiente3);
    const nextAfter = (completed) => getNextPlantInGroup(ordered, [completed], new Set([completed]));

    expect(nextAfter('p4').id).toBe('p3');
    expect(nextAfter('p3').id).toBe('p2');
    expect(nextAfter('p2').id).toBe('p1');
    expect(nextAfter('p1')).toBeNull();
  });

  it('avanza 3 → 4 → 2 → 1 en el ambiente 4', () => {
    const ordered = getPhotoOrderPlants(group, ambiente4);
    const nextAfter = (completed) => getNextPlantInGroup(ordered, [completed], new Set([completed]));

    expect(nextAfter('p3').id).toBe('p4');
    expect(nextAfter('p4').id).toBe('p2');
    expect(nextAfter('p2').id).toBe('p1');
    expect(nextAfter('p1')).toBeNull();
  });

  describe('selección inicial del wizard de fotos', () => {
    const satelliteGroup = group.map((plant) => ({
      ...plant,
      ambienteId: 'a4',
      etapa: 'Vegetativo',
    }));
    const ambientes4 = { a4: { ...ambiente4, photoOrder: [3, 4, 2, 1] } };

    it('si el ambiente no tiene fotos de hoy arranca por la primera del orden', () => {
      const selection = getInitialPhotoSelection(satelliteGroup, ambientes4, 'p4', {
        loopStarted: false,
      });

      expect([...selection]).toEqual(['p3']);
    });

    it('si el ambiente ya tiene fotos de hoy respeta la planta de origen', () => {
      const selection = getInitialPhotoSelection(satelliteGroup, ambientes4, 'p4', {
        loopStarted: true,
      });

      expect([...selection]).toEqual(['p4']);
    });

    it('saltea las plantas bloqueadas al elegir la primera del orden', () => {
      const selection = getInitialPhotoSelection(satelliteGroup, ambientes4, 'p4', {
        loopStarted: false,
        excludeIds: new Set(['p3']),
      });

      expect([...selection]).toEqual(['p4']);
    });

    it('en un balde compartido de 10 L preselecciona todo el ambiente', () => {
      const shared = satelliteGroup.map((plant) => ({ ...plant, potVolume: 10 }));
      const selection = getInitialPhotoSelection(shared, ambientes4, 'p4', {
        loopStarted: false,
      });

      expect([...selection].sort()).toEqual(['p1', 'p2', 'p3', 'p4']);
    });

    it('si se entra desde una cosechada conserva esa planta', () => {
      const withHarvested = satelliteGroup.map((plant) => (
        plant.id === 'p4' ? { ...plant, etapa: 'Secado' } : plant
      ));
      const selection = getInitialPhotoSelection(withHarvested, ambientes4, 'p4', {
        loopStarted: false,
      });

      expect([...selection]).toEqual(['p4']);
    });
  });
});

describe('getPlantIdsWithAnyPhotoToday', () => {
  const now = new Date(2026, 10, 12, 12, 0, 0);
  const todayTs = new Date(2026, 10, 12, 0, 30, 0).getTime();
  const yesterdayTs = new Date(2026, 10, 11, 23, 30, 0).getTime();
  const image = (timestamp) => ({ url: 'https://example.com/foto.jpg', shotType: 'Lejano', timestamp });

  it('detecta plantas con cualquier foto subida hoy', () => {
    const plants = [
      { id: 'p1', images: { a: image(todayTs) } },
      { id: 'p2', images: { a: image(yesterdayTs) } },
      { id: 'p3', images: {} },
      { id: 'p4', images: { a: { ...image(todayTs), url: '' } } },
    ];

    expect([...getPlantIdsWithAnyPhotoToday(plants, now)]).toEqual(['p1']);
  });

  it('no exige el set completo de la etapa', () => {
    const plants = [
      { id: 'p1', etapa: 'Floracion', images: { a: image(todayTs) } },
    ];

    expect(getPlantIdsWithAnyPhotoToday(plants, now).has('p1')).toBe(true);
  });
});
