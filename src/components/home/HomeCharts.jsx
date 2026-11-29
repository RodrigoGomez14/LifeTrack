import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Box, IconButton, Tooltip, Typography, alpha, useMediaQuery } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import Chart from 'react-apexcharts';
import ZoomInIcon from '@mui/icons-material/ZoomIn';
import ZoomOutIcon from '@mui/icons-material/ZoomOut';
import RestartAltIcon from '@mui/icons-material/RestartAlt';
import { ChartCard, useSkipEnterOnMount } from '../../design-system';
import { formatAmount, formatAxisAmount } from '../../utils';

const EmptyChart = ({ children }) => (
  <Box sx={{ px: 3, py: 6, textAlign: 'center' }}>
    <Typography variant="body2" color="text.secondary">
      {children}
    </Typography>
  </Box>
);

const axisAmount = (value) => formatAxisAmount(value);

const useChartLayout = () => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const skipEnterOnMount = useSkipEnterOnMount();
  return { theme, isMobile, skipEnterOnMount };
};

const chartAnimations = (skipEnterOnMount) => ({
  enabled: !skipEnterOnMount,
  speed: 300,
  dynamicAnimation: { enabled: !skipEnterOnMount, speed: 300 },
});

const baseGrid = (theme) => ({
  borderColor: alpha(theme.palette.text.secondary, 0.1),
  strokeDashArray: 4,
  padding: { left: 4, right: 8 },
  yaxis: { lines: { show: true } },
  xaxis: { lines: { show: false } },
});

const tooltipStyle = (theme, extra = {}) => ({
  theme: theme.palette.mode,
  shared: true,
  intersect: false,
  y: { formatter: (value) => formatAmount(value) },
  ...extra,
});

/**
 * Flujo de los últimos 6 meses: ingresos, gastos y balance.
 * Reemplaza las barras de Home y reúne en un solo gráfico las líneas de
 * /ingresos y /gastos.
 */
export const HomeFlowChart = ({ months = [] }) => {
  const { theme, isMobile, skipEnterOnMount } = useChartLayout();
  const hasData = months.some((month) => (
    month.income > 0 || month.expense > 0 || month.balance !== 0
  ));

  const { options, series } = useMemo(() => ({
    options: {
      chart: {
        type: 'line',
        toolbar: { show: false },
        zoom: { enabled: false },
        fontFamily: theme.typography.fontFamily,
        background: 'transparent',
        animations: chartAnimations(skipEnterOnMount),
      },
      colors: [
        theme.palette.success.main,
        theme.palette.error.main,
        theme.palette.primary.light,
      ],
      stroke: {
        curve: 'smooth',
        width: [2.5, 2.5, 2.5],
        colors: [
          theme.palette.success.main,
          theme.palette.error.main,
          theme.palette.primary.light,
        ],
      },
      fill: {
        // Ingresos/gastos con gradiente suave. Balance con un fondo sólido
        // del mismo color que la línea, para que la banda se vea de verdad.
        type: ['gradient', 'gradient', 'solid'],
        opacity: [0.14, 0.14, 0.22],
        gradient: {
          shadeIntensity: 0.5,
          opacityFrom: [0.14, 0.14, 0.22],
          opacityTo: [0.01, 0.01, 0.22],
          stops: [0, 100],
        },
      },
      dataLabels: { enabled: false },
      markers: {
        size: 0,
        strokeColors: theme.palette.background.paper,
        strokeWidth: 2,
        hover: { size: 5 },
      },
      legend: {
        show: true,
        position: 'top',
        horizontalAlign: isMobile ? 'left' : 'right',
        fontSize: '11px',
        labels: { colors: theme.palette.text.secondary },
        markers: { radius: 4 },
        itemMargin: { horizontal: 8 },
      },
      xaxis: {
        categories: months.map((month) => month.label),
        labels: {
          style: {
            fontSize: isMobile ? '10px' : '11px',
            colors: theme.palette.text.secondary,
          },
          rotate: 0,
          trim: true,
        },
        axisBorder: { show: false },
        axisTicks: { show: false },
      },
      yaxis: {
        labels: {
          style: { fontSize: '10px', colors: theme.palette.text.secondary },
          formatter: axisAmount,
        },
      },
      grid: baseGrid(theme),
      tooltip: tooltipStyle(theme),
      annotations: {
        yaxis: [{
          y: 0,
          borderColor: alpha(theme.palette.text.secondary, 0.28),
          strokeDashArray: 4,
        }],
      },
    },
    series: [
      { name: 'Ingresos', type: 'area', data: months.map((month) => month.income) },
      { name: 'Gastos', type: 'area', data: months.map((month) => month.expense) },
      { name: 'Balance', type: 'area', data: months.map((month) => month.balance) },
    ],
  }), [months, theme, isMobile, skipEnterOnMount]);

  return (
    <ChartCard caption="ÚLTIMOS 6 MESES · MES ACTUAL PARCIAL" title="Ingresos, gastos y balance">
      {hasData ? (
        <Chart options={options} series={series} type="line" height={isMobile ? 240 : 285} />
      ) : (
        <EmptyChart>Sin movimientos en los últimos 6 meses.</EmptyChart>
      )}
    </ChartCard>
  );
};

/**
 * Gastos del mes por categoría contra el promedio de los últimos 3 meses.
 * La comparación usa el mismo día del mes para no penalizar el mes en curso.
 */
export const HomeCategoryComparisonChart = ({ categories = [] }) => {
  const { theme, isMobile, skipEnterOnMount } = useChartLayout();
  const hasData = categories.some((category) => category.current > 0 || category.average > 0);

  const options = useMemo(() => ({
    chart: {
      toolbar: { show: false },
      fontFamily: theme.typography.fontFamily,
      background: 'transparent',
      animations: chartAnimations(skipEnterOnMount),
    },
    colors: [theme.palette.error.main, theme.palette.grey[500]],
    plotOptions: {
      bar: {
        horizontal: true,
        barHeight: '55%',
        borderRadius: 4,
        borderRadiusApplication: 'end',
      },
    },
    dataLabels: { enabled: false },
    stroke: { show: false },
    legend: {
      show: true,
      position: 'top',
      horizontalAlign: isMobile ? 'left' : 'right',
      fontSize: '11px',
      labels: { colors: theme.palette.text.secondary },
      markers: { radius: 4 },
      itemMargin: { horizontal: 8 },
    },
    xaxis: {
      categories: categories.map((category) => category.name),
      labels: {
        style: { fontSize: '10px', colors: theme.palette.text.secondary },
        formatter: axisAmount,
      },
      axisBorder: { show: false },
      axisTicks: { show: false },
    },
    yaxis: {
      labels: {
        maxWidth: 120,
        style: { fontSize: '11px', colors: theme.palette.text.secondary },
      },
    },
    grid: {
      borderColor: alpha(theme.palette.text.secondary, 0.1),
      strokeDashArray: 4,
      xaxis: { lines: { show: true } },
      yaxis: { lines: { show: false } },
    },
    tooltip: tooltipStyle(theme),
  }), [categories, theme, isMobile, skipEnterOnMount]);

  const series = useMemo(() => [
    { name: 'Este mes', data: categories.map((category) => category.current) },
    { name: 'Promedio 3M', data: categories.map((category) => category.average) },
  ], [categories]);

  const height = Math.max(250, categories.length * 34 + 70);

  return (
    <ChartCard caption="ESTE MES VS. PROMEDIO 3M" title="Gastos por categoría">
      {hasData ? (
        <Chart options={options} series={series} type="bar" height={height} />
      ) : (
        <EmptyChart>Sin gastos registrados este mes.</EmptyChart>
      )}
    </ChartCard>
  );
};

/**
 * Saldo de ahorros en USD al cierre de cada mes. La serie ARS se retiró:
 * el KPI de Home ya muestra los pesos libres y acá interesa el colchón USD.
 */
export const HomeSavingsEvolutionChart = ({ evolution }) => {
  const { theme, skipEnterOnMount } = useChartLayout();
  const labels = useMemo(() => evolution?.labels || [], [evolution]);
  const usd = useMemo(() => evolution?.usd || [], [evolution]);
  const hasData = usd.some((value) => value != null && value !== 0);

  const options = useMemo(() => ({
    chart: {
      type: 'line',
      toolbar: { show: false },
      zoom: { enabled: false },
      fontFamily: theme.typography.fontFamily,
      background: 'transparent',
      animations: chartAnimations(skipEnterOnMount),
    },
    colors: [theme.palette.primary.main],
    stroke: {
      curve: 'smooth',
      width: 3,
      colors: [theme.palette.primary.main],
    },
    dataLabels: { enabled: false },
    markers: {
      size: 3,
      strokeColors: theme.palette.background.paper,
      strokeWidth: 2,
      hover: { size: 6 },
    },
    legend: { show: false },
    xaxis: {
      categories: labels,
      labels: {
        style: { fontSize: '11px', colors: theme.palette.text.secondary },
        axisBorder: { show: false },
        axisTicks: { show: false },
      },
    },
    yaxis: {
      labels: {
        style: { fontSize: '10px', colors: theme.palette.text.secondary },
        formatter: (value) => formatAxisAmount(value, true),
      },
    },
    grid: baseGrid(theme),
    tooltip: tooltipStyle(theme, {
      y: { formatter: (value) => formatAmount(value, true) },
    }),
  }), [labels, theme, skipEnterOnMount]);

  const series = useMemo(() => [
    { name: 'Ahorros USD', data: usd },
  ], [usd]);

  return (
    <ChartCard caption="ÚLTIMOS 6 MESES" title="Ahorros USD">
      {hasData ? (
        <Chart options={options} series={series} type="line" height={240} />
      ) : (
        <EmptyChart>Sin historial de ahorro en USD todavía.</EmptyChart>
      )}
    </ChartCard>
  );
};

/**
 * Pagos y cuotas pendientes de tarjeta en la ventana que termina en la
 * última cuota futura. Los meses ya pagados se muestran en verde.
 */
export const HomeFutureCommitmentsChart = ({ months = [] }) => {
  const { theme, skipEnterOnMount } = useChartLayout();
  const hasData = months.some((month) => month.paid > 0 || month.pending > 0);

  const options = useMemo(() => ({
    chart: {
      type: 'bar',
      stacked: true,
      toolbar: { show: false },
      fontFamily: theme.typography.fontFamily,
      background: 'transparent',
      animations: chartAnimations(skipEnterOnMount),
    },
    colors: [theme.palette.success.main, theme.palette.warning.main],
    plotOptions: {
      bar: {
        columnWidth: '50%',
        borderRadius: 4,
        borderRadiusApplication: 'end',
      },
    },
    dataLabels: { enabled: false },
    legend: {
      show: true,
      position: 'top',
      horizontalAlign: 'left',
      fontSize: '11px',
      labels: { colors: theme.palette.text.secondary },
      markers: { radius: 4 },
      itemMargin: { horizontal: 8 },
    },
    xaxis: {
      categories: months.map((month) => month.label),
      labels: {
        style: { fontSize: '11px', colors: theme.palette.text.secondary },
        axisBorder: { show: false },
        axisTicks: { show: false },
      },
    },
    yaxis: {
      labels: {
        style: { fontSize: '10px', colors: theme.palette.text.secondary },
        formatter: axisAmount,
      },
    },
    grid: baseGrid(theme),
    tooltip: tooltipStyle(theme),
  }), [months, theme, skipEnterOnMount]);

  const series = useMemo(() => [
    { name: 'Pagado', data: months.map((month) => month.paid) },
    { name: 'Pendiente', data: months.map((month) => month.pending) },
  ], [months]);

  return (
    <ChartCard caption="PAGADO VS. PENDIENTE" title="Tarjetas de crédito">
      {hasData ? (
        <Chart options={options} series={series} type="bar" height={220} />
      ) : (
        <EmptyChart>Sin movimientos de tarjetas.</EmptyChart>
      )}
    </ChartCard>
  );
};

/** Aportes y retiros de todos los fondos de ahorro. */
export const HomeFundsFlowChart = ({ months = [] }) => {
  const { theme, skipEnterOnMount } = useChartLayout();
  const hasData = months.some((month) => month.deposits > 0 || month.withdrawals > 0);

  const options = useMemo(() => ({
    chart: {
      toolbar: { show: false },
      fontFamily: theme.typography.fontFamily,
      background: 'transparent',
      animations: chartAnimations(skipEnterOnMount),
    },
    colors: [theme.palette.success.main, theme.palette.error.main],
    plotOptions: {
      bar: {
        columnWidth: '50%',
        borderRadius: 4,
        borderRadiusApplication: 'end',
      },
    },
    dataLabels: { enabled: false },
    legend: {
      show: true,
      position: 'top',
      horizontalAlign: 'left',
      fontSize: '11px',
      labels: { colors: theme.palette.text.secondary },
      markers: { radius: 4 },
      itemMargin: { horizontal: 8 },
    },
    xaxis: {
      categories: months.map((month) => month.label),
      labels: {
        style: { fontSize: '11px', colors: theme.palette.text.secondary },
        axisBorder: { show: false },
        axisTicks: { show: false },
      },
    },
    yaxis: {
      labels: {
        style: { fontSize: '10px', colors: theme.palette.text.secondary },
        formatter: axisAmount,
      },
    },
    grid: baseGrid(theme),
    tooltip: tooltipStyle(theme),
  }), [months, theme, skipEnterOnMount]);

  const series = useMemo(() => [
    { name: 'Aportes', data: months.map((month) => month.deposits) },
    { name: 'Retiros', data: months.map((month) => month.withdrawals) },
  ], [months]);

  return (
    <ChartCard caption="ÚLTIMOS 6 MESES" title="Fondos: aportes vs. retiros">
      {hasData ? (
        <Chart options={options} series={series} type="bar" height={220} />
      ) : (
        <EmptyChart>Sin movimientos en los fondos.</EmptyChart>
      )}
    </ChartCard>
  );
};

/**
 * Seguimiento de los ahorros en ARS movimiento por movimiento.
 *
 * La única serie visible es el saldo que queda después de cada movimiento
 * (`newTotal`). Debajo viaja una serie invisible con el monto del movimiento
 * (`amount`) para que el tooltip estándar de ApexCharts muestre ambos datos sin
 * alterar el diseño del resto de los gráficos. Las líneas punteadas verticales
 * marcan los viernes (días de carga de ingresos).
 */
const TRACE_DAYS = 90;
const DAY_MS = 24 * 60 * 60 * 1000;
const MIN_ZOOM_SPAN = DAY_MS;
const TRACE_MONTHS = ['ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN', 'JUL', 'AGO', 'SEP', 'OCT', 'NOV', 'DIC'];

// Una línea vertical por cada viernes de la ventana visible, tenga o no
// movimientos. Así quedan marcados todos los días en que se cargan ingresos.
const buildFridayLines = (startTs, endTs) => {
  if (!Number.isFinite(startTs) || !Number.isFinite(endTs) || endTs < startTs) return [];

  const date = new Date(startTs);
  date.setHours(0, 0, 0, 0);
  const daysUntilFriday = (5 - date.getDay() + 7) % 7;
  date.setDate(date.getDate() + daysUntilFriday);

  const lines = [];
  while (date.getTime() <= endTs) {
    lines.push(date.getTime());
    date.setDate(date.getDate() + 7);
  }
  return lines;
};

// Etiquetas de mes ancladas a fechas exactas. Usamos anotaciones en vez de los
// ticks del eje porque ApexCharts elige intervalos arbitrarios (cada 10 días)
// que no siempre caen en el día 1 de cada mes.
const buildMonthLabels = (startTs, endTs) => {
  if (!Number.isFinite(startTs) || !Number.isFinite(endTs) || endTs < startTs) return [];

  const start = new Date(startTs);
  start.setHours(0, 0, 0, 0);
  const labels = [];
  const nextMonthStart = new Date(start.getFullYear(), start.getMonth() + 1, 1);

  // Primer mes parcial: la referencia va al inicio visible de la ventana,
  // salvo que falten pocos días para el mes siguiente (las etiquetas se
  // pisarían).
  if (start.getDate() !== 1 && nextMonthStart.getTime() - startTs >= 7 * DAY_MS) {
    labels.push({
      x: startTs,
      text: `${TRACE_MONTHS[start.getMonth()]} ${start.getFullYear()}`,
    });
  }

  const monthStart = start.getDate() === 1
    ? new Date(start.getFullYear(), start.getMonth(), 1)
    : nextMonthStart;
  while (monthStart.getTime() <= endTs) {
    labels.push({
      x: monthStart.getTime(),
      text: `${TRACE_MONTHS[monthStart.getMonth()]} ${monthStart.getFullYear()}`,
    });
    monthStart.setMonth(monthStart.getMonth() + 1);
  }

  return labels;
};

// Los movimientos del mismo día comparten fecha. Si se grafican con el mismo
// timestamp quedan uno encima del otro y la línea forma verticales. Se
// reparten entre las 08:00 y las 20:00 para conservar el orden y darles ancho.
const spreadEntriesAcrossDays = (entries, fallbackTs) => {
  const positions = new Map();
  const groups = new Map();

  entries.forEach((entry, index) => {
    if (entry.isOpening) return;
    const date = entry.date instanceof Date
      ? entry.date
      : (Number.isFinite(entry.ts) ? new Date(entry.ts) : null);
    if (!date || Number.isNaN(date.getTime())) return;

    const key = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push({ index, date });
  });

  groups.forEach((group) => {
    const date = group[0].date;
    const dayStart = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
    const start = dayStart + 8 * 60 * 60 * 1000;
    const end = dayStart + 20 * 60 * 60 * 1000;

    group.forEach(({ index }, position) => {
      const fraction = group.length === 1 ? 0.5 : position / (group.length - 1);
      positions.set(index, start + fraction * (end - start));
    });
  });

  return entries.map((entry, index) => ({
    ...entry,
    x: entry.isOpening
      ? (Number.isFinite(entry.ts) ? entry.ts : fallbackTs)
      : (positions.get(index) ?? ((Number.isFinite(entry.ts) ? entry.ts : fallbackTs) + index)),
  }));
};

const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
}[char]));

// Guías verticales de viernes + etiquetas de mes. Las de mes se quitan
// mientras hay zoom para no duplicar la referencia (`SEP 2026` arriba de
// `1 SEP`); el eje pasa a mostrar fechas puntuales.
const buildYAnnotations = (theme) => [{
  y: 0,
  borderColor: alpha(theme.palette.text.secondary, 0.35),
  strokeDashArray: 4,
}];

const buildXAnnotations = ({ fridays = [], monthLabels = [], theme, showMonths = true }) => [
  ...fridays.map((x) => ({
    x,
    borderColor: alpha(theme.palette.text.secondary, 0.24),
    strokeDashArray: 3,
    label: {
      text: '',
      borderWidth: 0,
      style: {
        background: 'transparent',
        padding: { left: 0, right: 0, top: 0, bottom: 0 },
      },
    },
  })),
  ...(showMonths ? monthLabels.map(({ x, text }) => ({
    x,
    borderColor: 'transparent',
    strokeDashArray: 0,
    label: {
      text,
      orientation: 'horizontal',
      position: 'bottom',
      offsetY: 14,
      textAnchor: 'middle',
      borderWidth: 0,
      style: {
        background: 'transparent',
        color: theme.palette.text.secondary,
        fontSize: '10px',
        fontWeight: 700,
        padding: { left: 2, right: 2, top: 0, bottom: 0 },
      },
    },
  })) : []),
];

export const HomeSavingsArsChart = ({ trace }) => {
  const { theme, isMobile, skipEnterOnMount } = useChartLayout();
  const chartRef = useRef(null);
  const [isZoomed, setIsZoomed] = useState(false);

  const snapshot = useMemo(() => {
    const entries = trace?.entries || [];
    const fallbackTs = Date.now();
    const windowStartTs = trace?.windowStartTs ?? entries[0]?.ts ?? fallbackTs;
    const lastEntryTs = entries[entries.length - 1]?.ts ?? (windowStartTs + DAY_MS);
    const windowEndTs = Math.max(
      trace?.windowEndTs ?? lastEntryTs,
      windowStartTs + DAY_MS
    );

    const timedEntries = spreadEntriesAcrossDays(entries, windowStartTs);

    return {
      entries: timedEntries,
      windowStartTs,
      windowEndTs,
      balances: timedEntries.map((entry) => ({ x: entry.x, y: entry.balance })),
      fridays: buildFridayLines(windowStartTs, windowEndTs),
      monthLabels: buildMonthLabels(windowStartTs, windowEndTs),
      visibleCount: timedEntries.filter((entry) => !entry.isOpening).length,
    };
  }, [trace]);
  const hasData = snapshot.balances.length > 1;

  const formatXAxisTick = useCallback((value) => {
    const globals = chartRef.current?.chart?.w?.globals;
    // Sin zoom, las referencias mensuales vienen de anotaciones exactas.
    // Con zoom, el eje pasa a fechas puntuales y las etiquetas de mes se
    // ocultan para no duplicar la referencia.
    if (!globals?.zoomed) return ' ';

    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    return `${date.getDate()} ${TRACE_MONTHS[date.getMonth()]}`;
  }, []);

  const handleZoomEvent = useCallback((chartContext) => {
    setIsZoomed(!!chartContext?.w?.globals?.zoomed);
  }, []);

  // Al hacer zoom ocultamos las etiquetas de mes: el eje ya muestra la fecha
  // puntual y la referencia mensual quedaría duplicada encima.
  useEffect(() => {
    const chart = chartRef.current?.chart;
    if (!chart) return;
    chart.updateOptions({
      annotations: {
        xaxis: buildXAnnotations({
          fridays: snapshot.fridays,
          monthLabels: snapshot.monthLabels,
          theme,
          showMonths: !isZoomed,
        }),
        yaxis: buildYAnnotations(theme),
      },
    }, false, false, true, false);
  }, [isZoomed, snapshot.fridays, snapshot.monthLabels, theme]);

  const series = useMemo(() => [
    { name: 'Saldo ARS', data: snapshot.balances },
  ], [snapshot]);

  const resetChartZoom = useCallback(() => {
    const chart = chartRef.current?.chart;
    if (!chart) return;
    chart.resetSeries(true, true);
    // resetSeries vuelve a la serie inicial; reponemos la actual para no
    // perder movimientos cargados después del primer render.
    chart.updateSeries(series, false);
    setIsZoomed(false);
  }, [series]);

  const handleZoomStep = useCallback((factor) => {
    const chart = chartRef.current?.chart;
    const globals = chart?.w?.globals;
    if (!chart || !globals) return;

    const span = globals.maxX - globals.minX;
    const fullMin = snapshot.windowStartTs;
    const fullMax = snapshot.windowEndTs;
    const fullSpan = fullMax - fullMin;
    if (!(span > 0) || !(fullSpan > 0)) return;

    const nextSpan = Math.min(Math.max(span * factor, MIN_ZOOM_SPAN), fullSpan);
    if (nextSpan >= fullSpan - 1000) {
      resetChartZoom();
      return;
    }

    const center = (globals.minX + globals.maxX) / 2;
    let nextMin = center - nextSpan / 2;
    nextMin = Math.max(fullMin, Math.min(nextMin, fullMax - nextSpan));
    chart.zoomX(nextMin, nextMin + nextSpan);
    setIsZoomed(true);
  }, [snapshot.windowStartTs, snapshot.windowEndTs, resetChartZoom]);

  const options = useMemo(() => ({
    chart: {
      // Area (y no combo area+line) para que ApexCharts calcule el punto del
      // tooltip con el mismo divisor que usa para dibujar la serie.
      type: 'area',
      toolbar: { show: false },
      // En mobile el arrastre queda desactivado para no secuestrar el scroll.
      zoom: {
        enabled: !isMobile,
        type: 'x',
        autoScaleYaxis: false,
        zoomedArea: {
          fill: { color: theme.palette.primary.main, opacity: 0.18 },
          stroke: { color: theme.palette.primary.light, opacity: 0.7, width: 1 },
        },
      },
      events: {
        zoomed: handleZoomEvent,
        scrolled: handleZoomEvent,
        // Si un update de datos/series pierde el zoom, sincronizamos el estado.
        updated: handleZoomEvent,
      },
      fontFamily: theme.typography.fontFamily,
      background: 'transparent',
      animations: chartAnimations(skipEnterOnMount),
    },
    colors: [theme.palette.secondary.main],
    stroke: {
      curve: 'smooth',
      width: 2.5,
      colors: [theme.palette.secondary.main],
    },
    fill: {
      type: 'gradient',
      opacity: 0.18,
      gradient: {
        shadeIntensity: 0.6,
        opacityFrom: 0.22,
        opacityTo: 0.01,
        stops: [0, 100],
      },
    },
    dataLabels: { enabled: false },
    markers: {
      size: 0,
      strokeColors: theme.palette.background.paper,
      strokeWidth: 2,
      hover: { size: 5 },
    },
    legend: { show: false },
    xaxis: {
      type: 'datetime',
      datetimeUTC: false,
      min: snapshot.windowStartTs,
      max: snapshot.windowEndTs,
      labels: {
        show: true,
        rotate: 0,
        trim: false,
        formatter: formatXAxisTick,
        style: {
          fontSize: isMobile ? '9px' : '10px',
          fontWeight: 700,
          colors: theme.palette.text.secondary,
        },
      },
      axisBorder: { show: false },
      axisTicks: { show: false },
      tooltip: { enabled: false },
      crosshairs: {
        show: true,
        width: 1,
        position: 'back',
        opacity: 0.45,
        stroke: {
          color: theme.palette.text.secondary,
          width: 1,
          dashArray: 0,
        },
      },
    },
    yaxis: [
      {
        labels: {
          style: { fontSize: '10px', colors: theme.palette.text.secondary },
          formatter: axisAmount,
        },
      },
    ],
    grid: {
      ...baseGrid(theme),
      padding: { left: 10, right: 10 },
    },
    tooltip: {
      theme: theme.palette.mode,
      shared: true,
      intersect: false,
      custom: ({ dataPointIndex }) => {
        const entry = snapshot.entries[dataPointIndex];
        if (!entry) return '';

        const amount = Number.isFinite(entry.amount) ? entry.amount : 0;
        const initial = entry.isOpening ? entry.balance : entry.balance - amount;
        const movementColor = amount > 0
          ? theme.palette.success.main
          : amount < 0
            ? theme.palette.error.main
            : theme.palette.text.secondary;
        const movementText = `${amount > 0 ? '+' : ''}${formatAmount(amount)}`;
        const row = (label, value, color) => `
          <div style="display:flex; justify-content:space-between; gap:24px; padding:3px 0; font-size:13px; line-height:1.4;">
            <span style="color:${theme.palette.text.secondary};">${label}</span>
            <strong style="color:${color}; font-weight:600; font-variant-numeric:tabular-nums;">${value}</strong>
          </div>
        `;

        const body = entry.isOpening
          ? row('Saldo', formatAmount(entry.balance), theme.palette.text.primary)
          : `
            ${row('Saldo inicial', formatAmount(initial), theme.palette.text.primary)}
            ${row('Movimiento', movementText, movementColor)}
            <div style="border-top:1px solid ${alpha(theme.palette.text.primary, 0.14)}; margin:6px 0;"></div>
            ${row('Nuevo saldo', formatAmount(entry.balance), theme.palette.text.primary)}
          `;

        return `
          <div style="font-family:${theme.typography.fontFamily};">
            <div class="apexcharts-tooltip-title" style="font-family:inherit; max-width:280px; white-space:normal; line-height:1.3;">
              ${escapeHtml(entry.label)}
            </div>
            <div style="padding:0 10px 8px; min-width:210px;">
              ${body}
            </div>
          </div>
        `;
      },
    },
    annotations: {
      xaxis: buildXAnnotations({
        fridays: snapshot.fridays,
        monthLabels: snapshot.monthLabels,
        theme,
        showMonths: true,
      }),
      yaxis: buildYAnnotations(theme),
    },
  }), [
    snapshot,
    theme,
    isMobile,
    skipEnterOnMount,
    formatXAxisTick,
    handleZoomEvent,
  ]);

  const caption = `ÚLTIMOS ${TRACE_DAYS} DÍAS · ${snapshot.visibleCount} MOVIMIENTO${snapshot.visibleCount === 1 ? '' : 'S'}`;

  return (
    <ChartCard caption={caption} title="Ahorros en ARS">
      <Box
        sx={{
          px: { xs: 2, md: 2.5 },
          pb: 0.5,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 1,
          flexWrap: 'wrap',
        }}
      >
        <Typography variant="caption" color="text.secondary" sx={{ fontSize: { xs: 11, md: 11 } }}>
          Línea: saldo después de cada movimiento · Punteadas: viernes
          {!isMobile && ' · Arrastrá para hacer zoom'}
        </Typography>

        {!isMobile && (
          <Box
            role="group"
            aria-label="Zoom del gráfico"
            sx={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 0.25,
              p: 0.375,
              borderRadius: 2,
              border: '1px solid',
              borderColor: 'divider',
              bgcolor: alpha(theme.palette.text.primary, 0.035),
              flexShrink: 0,
            }}
          >
            <Tooltip title="Alejar">
              <span style={{ display: 'inline-flex' }}>
                <IconButton
                  size="small"
                  disabled={!isZoomed}
                  onClick={() => handleZoomStep(1.7)}
                  aria-label="Alejar"
                  sx={{
                    width: 30,
                    height: 30,
                    borderRadius: 1.5,
                    color: 'text.secondary',
                    '&:hover': { bgcolor: alpha(theme.palette.text.primary, 0.07), color: 'text.primary' },
                    '&.Mui-disabled': { color: alpha(theme.palette.text.primary, 0.22) },
                  }}
                >
                  <ZoomOutIcon sx={{ fontSize: 18 }} />
                </IconButton>
              </span>
            </Tooltip>
            <Tooltip title="Acercar">
              <span style={{ display: 'inline-flex' }}>
                <IconButton
                  size="small"
                  onClick={() => handleZoomStep(0.6)}
                  aria-label="Acercar"
                  sx={{
                    width: 30,
                    height: 30,
                    borderRadius: 1.5,
                    color: 'text.secondary',
                    '&:hover': { bgcolor: alpha(theme.palette.text.primary, 0.07), color: 'text.primary' },
                  }}
                >
                  <ZoomInIcon sx={{ fontSize: 18 }} />
                </IconButton>
              </span>
            </Tooltip>
            <Box sx={{ width: '1px', height: 16, bgcolor: 'divider', mx: 0.25 }} />
            <Tooltip title="Restablecer zoom">
              <span style={{ display: 'inline-flex' }}>
                <IconButton
                  size="small"
                  disabled={!isZoomed}
                  onClick={resetChartZoom}
                  aria-label="Restablecer zoom"
                  sx={{
                    width: 30,
                    height: 30,
                    borderRadius: 1.5,
                    color: 'text.secondary',
                    '&:hover': { bgcolor: alpha(theme.palette.text.primary, 0.07), color: 'text.primary' },
                    '&.Mui-disabled': { color: alpha(theme.palette.text.primary, 0.22) },
                  }}
                >
                  <RestartAltIcon sx={{ fontSize: 18 }} />
                </IconButton>
              </span>
            </Tooltip>
          </Box>
        )}
      </Box>
      {hasData ? (
        <Chart
          ref={chartRef}
          options={options}
          series={series}
          type="area"
          height={isMobile ? 270 : 310}
        />
      ) : (
        <EmptyChart>
          Sin movimientos de ahorro en ARS en los últimos {TRACE_DAYS} días.
        </EmptyChart>
      )}
    </ChartCard>
  );
};

/**
 * Layout del bloque Análisis. Las cards condicionales solo se muestran con
 * datos reales para no llenar el dashboard de estados vacíos.
 */
const HomeChartsSection = ({ data }) => {
  const charts = data || {};
  const showFuture = (charts.futureCommitments || []).some((month) => month.pending > 0);
  const showFunds = charts.hasFunds
    && (charts.fundsFlow || []).some((month) => month.deposits > 0 || month.withdrawals > 0);

  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))' },
        gap: 2,
      }}
    >
      <Box sx={{ gridColumn: { xs: 'auto', md: '1 / -1' } }}>
        <HomeFlowChart months={charts.flowMonths || []} />
      </Box>

      <HomeCategoryComparisonChart categories={charts.categoryComparison || []} />

      <HomeSavingsEvolutionChart evolution={charts.savingsEvolution} />
      {showFuture && (
        <HomeFutureCommitmentsChart months={charts.futureCommitments} />
      )}

      {showFunds && (
        <HomeFundsFlowChart months={charts.fundsFlow} />
      )}

      <Box sx={{ gridColumn: { xs: 'auto', md: '1 / -1' } }}>
        <HomeSavingsArsChart trace={charts.savingsArsTrace} />
      </Box>
    </Box>
  );
};

export default HomeChartsSection;
