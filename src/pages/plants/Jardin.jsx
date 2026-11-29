import React, { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  Box,
  Typography,
  TextField,
  InputAdornment,
  Chip,
  Button,
  CircularProgress,
  alpha,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";
import SearchIcon from "@mui/icons-material/Search";
import AddIcon from "@mui/icons-material/Add";
import ArchiveOutlinedIcon from "@mui/icons-material/ArchiveOutlined";
import ParkOutlinedIcon from "@mui/icons-material/ParkOutlined";
import Layout from "../../components/layout/Layout";
import { paths, withQuery } from "../../navigation/paths";
import {
  DashedAddCard,
  AnimatedGroup,
  AnimatedItem,
  PageContainer,
  SegmentedTabs,
  EmptyState,
} from "../../design-system";
import { useUserDataSlices } from "../../hooks/useUserDataSlices";
import { useQueryState } from "../../hooks/useQueryState";
import { findClosestInDirection } from "../../utils/keyboard";
import { PlantTile, PlantTileSkeleton, PLANT_SLOTS_PER_AMBIENTE } from "../../components/plants/PlantShared";
import { buildAmbienteColorMap, getFoliarDueForDay, isFoliarAppliedInWeek, isGrowingPlant, isHarvestedPlant, sortNutrientsByOrder } from "../../components/plants/plantsHelpers";
import SliceGate from "../../navigation/SliceGate";

const NONE_KEY = "__none__";
const TAB_KEYS = ['active', 'harvested', 'archived'];

// El histórico de plantas no se descarga al entrar al jardín: recién cuando
// el usuario abre la pestaña Archivo. El fallback es local para no suspender
// toda la pantalla.
const HistoryGate = ({ children }) => (
  <Suspense
    fallback={(
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
        <CircularProgress size={24} />
      </Box>
    )}
  >
    <SliceGate slices={['plantsHistory']}>{children}</SliceGate>
  </Suspense>
);

const Jardin = () => {
  const theme = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const userData = useUserDataSlices('plants');
  const [search, setSearch] = useQueryState('q');
  const [tabKey, setTabKey] = useQueryState('tab', 'active');
  const tab = TAB_KEYS.includes(tabKey) ? tabKey : TAB_KEYS[0];

  const allPlants = useMemo(() => {
    return userData?.plants?.active
      ? Object.entries(userData.plants.active).map(([id, p]) => ({ id, ...p }))
      : [];
  }, [userData]);

  // Activas = en cultivo. Cosechadas = Secado/Curado/Enfrascado (siguen en
  // `active` para pesos/fotos, pero ya no ocupan lugar en el ambiente).
  const growingPlants = useMemo(() => allPlants.filter(isGrowingPlant), [allPlants]);
  const harvestedPlants = useMemo(() => allPlants.filter(isHarvestedPlant), [allPlants]);

  // Warning en el jardín: foliar con dosis esta semana y todavía sin aplicar.
  // Se usa la fecha actual porque el listado no tiene día seleccionado.
  const foliarNutrients = useMemo(() => {
    const fertilizantes = userData?.plants?.aditives?.fertilizantes;
    if (!fertilizantes) return [];
    return sortNutrientsByOrder(
      Object.entries(fertilizantes)
        .map(([id, nutrient]) => ({ id, ...nutrient }))
        .filter((nutrient) => !!nutrient.foliar)
    );
  }, [userData]);

  const foliarPendingPlantIds = useMemo(() => {
    const ids = new Set();
    const plan = userData?.plants?.plan;
    const today = new Date();
    growingPlants.forEach((plant) => {
      const { weekInfo, due } = getFoliarDueForDay(plant, foliarNutrients, plan, today);
      if (due.length === 0) return;
      const hasPending = due.some((nutrient) => !isFoliarAppliedInWeek(plant, nutrient.id, weekInfo));
      if (hasPending) ids.add(plant.id);
    });
    return ids;
  }, [growingPlants, foliarNutrients, userData]);

  const ambientesList = useMemo(
    () =>
      Object.entries(userData?.plants?.ambientes || {})
        .map(([id, a]) => ({ id, ...a }))
        .sort((a, b) => String(a.number).localeCompare(String(b.number), undefined, { numeric: true })),
    [userData]
  );

  const ambientesMap = useMemo(
    () => Object.fromEntries(ambientesList.map((a) => [a.id, a])),
    [ambientesList]
  );

  const archivedPlants = useMemo(() => {
    const list = [];
    const sources = { history: userData?.plants?.history, archived: userData?.plants?.archived };
    for (const key in sources) {
      const source = sources[key];
      if (source && typeof source === "object") {
        for (const id in source) {
          if (source[id] && typeof source[id] === "object" && source[id].name) {
            list.push({ ...source[id], id, isArchived: true });
          }
        }
      }
    }
    return list;
  }, [userData]);

  // El buscador solo existe en Archivo: Activas y Cosechadas muestran siempre
  // su listado completo.
  const query = search.trim().toLowerCase();
  const hasSearch = query.length > 0;
  const filteredArchived = archivedPlants.filter(
    (p) => !hasSearch || (p.name || "").toLowerCase().includes(query)
  );

  const groups = useMemo(() => {
    const buckets = {};

    // Siempre agrupado por ambiente.
    growingPlants.forEach((p) => {
      const key = p.ambienteId && ambientesMap[p.ambienteId] ? p.ambienteId : NONE_KEY;
      if (!buckets[key]) buckets[key] = [];
      buckets[key].push(p);
    });

    const ambienteColors = buildAmbienteColorMap(theme, ambientesList);

    const ordered = ambientesList
      .filter((a) => buckets[a.id])
      .map((a) => ({
        key: a.id,
        number: a.number,
        color: ambienteColors[a.id] || theme.palette.primary.main,
        plants: buckets[a.id],
        rdwc: !!a.rdwc,
      }));

    if (buckets[NONE_KEY]) {
      ordered.unshift({
        key: NONE_KEY,
        number: null,
        color: theme.palette.text.secondary,
        plants: buckets[NONE_KEY],
      });
    }

    return ordered;
  }, [growingPlants, ambientesList, ambientesMap, theme]);

  const openPlant = (id) => navigate(paths.plant(id), {
    state: {
      from: withQuery(location.pathname, {
        q: tab === 'archived' ? search || undefined : undefined,
        tab: tab !== 'active' ? tab : undefined,
      }),
    },
  });

  const openNewPlant = () => navigate(paths.plantNew);

  // Foco por teclado en el jardín: al entrar, arranca en la primera planta del
  // primer ambiente; al volver del detalle, en la planta desde la que se volvió.
  // Las flechas mueven el foco y Enter abre (ButtonBase).
  const [focusedPlantId, setFocusedPlantId] = useState(null);
  const initialFocusDoneRef = useRef(false);

  const initialPlantId = useMemo(() => {
    const ids = tab === 'active'
      ? groups.flatMap((group) => group.plants.map((plant) => plant.id))
      : tab === 'harvested'
        ? harvestedPlants.map((plant) => plant.id)
        : filteredArchived.map((plant) => plant.id);

    const returnedId = location.state?.focusPlantId;
    if (returnedId && ids.includes(returnedId)) return returnedId;
    return tab === 'active' ? ids[0] || null : null;
  }, [tab, groups, harvestedPlants, filteredArchived, location.state]);

  useEffect(() => {
    if (initialFocusDoneRef.current || !initialPlantId) return;
    const active = document.activeElement;
    // Si el usuario ya enfocó otro control (buscador, tabs), no le robamos el
    // foco. El ítem del Drawer sí se puede pisar: al llegar con el atajo Tab el
    // Layout deja el foco ahí y acá queremos arrancar en la planta.
    const focusInDrawer = active?.closest?.('[data-drawer-module]');
    if (active && active !== document.body && !focusInDrawer) {
      initialFocusDoneRef.current = true;
      return;
    }
    const target = Array.from(document.querySelectorAll('[data-garden-plant]'))
      .find((el) => el.dataset.gardenPlant === initialPlantId);
    if (!target) return;
    initialFocusDoneRef.current = true;
    setFocusedPlantId(initialPlantId);
    target.focus();
  }, [initialPlantId]);

  const handlePlantKeyDown = (event) => {
    if (event.defaultPrevented) return;
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
    if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    const current = event.target?.closest?.('[data-garden-plant]');
    if (!current) return;

    const items = Array.from(event.currentTarget.querySelectorAll('[data-garden-plant]'));
    const direction = {
      ArrowLeft: 'left',
      ArrowRight: 'right',
      ArrowUp: 'up',
      ArrowDown: 'down',
    }[event.key];
    const next = findClosestInDirection(items, current, direction);
    if (!next) return;

    event.preventDefault();
    setFocusedPlantId(next.dataset.gardenPlant);
    next.focus();
  };

  const handlePlantBlur = (event) => {
    if (event.currentTarget.contains(event.relatedTarget)) return;
    setFocusedPlantId(null);
  };

  const tabs = [
    { value: "active", label: "Activas", hint: "En cultivo" },
    { value: "harvested", label: "Cosechadas", hint: "Secado y curado" },
    { value: "archived", label: "Archivo", hint: "Historial" },
  ];

  const renderPlantGrid = (plants, color, { deferPhotos = false, fillTo = 0 } = {}) => (
    <Box
      sx={{
        display: "grid",
        gridTemplateColumns: {
          xs: "repeat(2, minmax(0, 1fr))",
          md: "repeat(4, minmax(0, 1fr))",
        },
        gap: { xs: 1.25, md: 1.5 },
      }}
    >
      {plants.map((plant) => (
        <PlantTile
          key={plant.id}
          plant={plant}
          color={color}
          deferPhoto={deferPhotos}
          foliarPending={foliarPendingPlantIds.has(plant.id)}
          keyboardFocused={focusedPlantId === plant.id}
          data-garden-plant={plant.id}
          onClick={() => openPlant(plant.id)}
        />
      ))}
      {Array.from({ length: Math.max(0, fillTo - plants.length) }, (_, index) => (
        <PlantTileSkeleton key={`free-slot-${index}`} color={color} />
      ))}
    </Box>
  );

  return (
    <Layout>
      <PageContainer
        wide
        sx={{ pt: { xs: 1.5, md: 2 } }}
        onKeyDown={handlePlantKeyDown}
        onBlur={handlePlantBlur}
        onPointerDownCapture={() => setFocusedPlantId(null)}
      >
        {/* Navegación principal de la sección. El buscador vive solo en Archivo. */}
        <SegmentedTabs
          options={tabs}
          value={tab}
          onChange={setTabKey}
          sx={{ mb: tab === "archived" ? 1.5 : { xs: 2.25, md: 2.5 } }}
        />

        {tab === "archived" && (
          <Box sx={{ display: "flex", justifyContent: "flex-end", mb: { xs: 2.25, md: 2.5 } }}>
            <TextField
              size="small"
              placeholder="Buscar en el archivo..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchIcon sx={{ color: "text.secondary", fontSize: 20 }} />
                  </InputAdornment>
                ),
                sx: {
                  borderRadius: '14px',
                  height: 44,
                  bgcolor: alpha('#ffffff', 0.06),
                  "& fieldset": { borderColor: "transparent" },
                  "&:hover fieldset": { borderColor: alpha(theme.palette.primary.main, 0.3) },
                  "&.Mui-focused fieldset": { borderColor: "primary.main", borderWidth: 1.5 },
                },
              }}
              sx={{ width: { xs: "100%", sm: 320 } }}
            />
          </Box>
        )}

        {tab === "active" && (
          <>
            <AnimatedGroup sx={{ display: "flex", flexDirection: "column", gap: { xs: 2.25, md: 2.5 } }}>
              {groups.length === 0 ? (
                <AnimatedItem>
                  <EmptyState
                    icon={<ParkOutlinedIcon />}
                    title="Tu jardín está vacío"
                    description="Registrá tu primera planta para empezar a seguir su ciclo."
                    action={
                      <Button variant="contained" startIcon={<AddIcon />} onClick={openNewPlant} sx={{ borderRadius: 999, px: 3 }}>
                        Nueva planta
                      </Button>
                    }
                  />
                </AnimatedItem>
              ) : (
                groups.map((group) => (
                  <AnimatedItem key={group.key}>
                    <Box>
                      <Box sx={{ display: "flex", alignItems: "center", gap: 1.25, mb: 1.25, px: 0.5 }}>
                        {group.number != null ? (
                          <Box
                            sx={{
                              width: 34,
                              height: 34,
                              borderRadius: 2,
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              bgcolor: alpha(group.color, 0.14),
                              border: `1px solid ${alpha(group.color, 0.3)}`,
                              color: group.color,
                              fontWeight: 800,
                              fontSize: 15,
                              flexShrink: 0,
                            }}
                          >
                            {group.number}
                          </Box>
                        ) : (
                          <Box
                            sx={{
                              width: 34,
                              height: 34,
                              borderRadius: 2,
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              bgcolor: alpha(theme.palette.text.secondary, 0.1),
                              color: "text.secondary",
                              flexShrink: 0,
                            }}
                          >
                            <ParkOutlinedIcon sx={{ fontSize: 18 }} />
                          </Box>
                        )}
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                          <Typography sx={{ fontSize: 14, fontWeight: 700, lineHeight: 1.2 }} noWrap>
                            {group.number == null ? "Sin ambiente" : `Ambiente ${group.number}`}
                          </Typography>
                          <Typography variant="caption" color="text.secondary" sx={{ fontSize: 11.5, lineHeight: 1.2 }}>
                            {group.plants.length} planta{group.plants.length === 1 ? "" : "s"}
                          </Typography>
                        </Box>
                        {group.rdwc && (
                          <Chip
                            label="RDWC"
                            size="small"
                            sx={{
                              height: 24,
                              fontSize: 11,
                              fontWeight: 800,
                              letterSpacing: 0.5,
                              bgcolor: alpha(group.color, 0.12),
                              color: group.color,
                            }}
                          />
                        )}
                      </Box>

                      {renderPlantGrid(group.plants, group.color, {
                        fillTo: group.key !== NONE_KEY ? PLANT_SLOTS_PER_AMBIENTE : 0,
                      })}
                    </Box>
                  </AnimatedItem>
                ))
              )}

              {groups.length > 0 && (
                <AnimatedItem sx={{ "& .MuiButton-root": { mb: 0 } }}>
                  <DashedAddCard
                    label="Nueva planta"
                    desc="Registrá una nueva planta"
                    onClick={openNewPlant}
                    accent={theme.palette.success.main}
                  />
                </AnimatedItem>
              )}
            </AnimatedGroup>
          </>
        )}

        {tab === "harvested" && (
          <>
            {harvestedPlants.length === 0 ? (
              <EmptyState
                icon={<ParkOutlinedIcon />}
                title="No hay plantas cosechadas"
                description="Las plantas en Secado o Curado aparecen acá."
              />
            ) : (
              renderPlantGrid(harvestedPlants)
            )}
          </>
        )}

        {tab === "archived" && (
          <HistoryGate>
            <>
              {archivedPlants.length === 0 ? (
                <EmptyState
                  icon={<ArchiveOutlinedIcon />}
                  title="No hay plantas archivadas"
                  description="Cuando finalices una planta, su historial queda acá."
                />
              ) : filteredArchived.length === 0 ? (
                <EmptyState compact icon={<SearchIcon />} title="Sin resultados" description={`No hay archivadas que coincidan con “${search}”.`} />
              ) : (
                renderPlantGrid(filteredArchived, undefined, { deferPhotos: true })
              )}
            </>
          </HistoryGate>
        )}
      </PageContainer>
    </Layout>
  );
};

export default Jardin;
