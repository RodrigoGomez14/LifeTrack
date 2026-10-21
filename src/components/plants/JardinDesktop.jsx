import React from 'react';
import {
  Box,
  Typography,
  TextField,
  InputAdornment,
  Chip,
  alpha,
  Tabs,
  Tab,
  Paper,
  LinearProgress,
  Divider,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import SearchIcon from '@mui/icons-material/Search';
import ParkOutlinedIcon from '@mui/icons-material/ParkOutlined';
import ArchiveOutlinedIcon from '@mui/icons-material/ArchiveOutlined';
import MeetingRoomOutlinedIcon from '@mui/icons-material/MeetingRoomOutlined';
import GrassIcon from '@mui/icons-material/Grass';
import LocalFloristIcon from '@mui/icons-material/LocalFlorist';
import SpaIcon from '@mui/icons-material/Spa';
import {
  PageContainer,
  KpiTile,
  InsightRow,
  DistributionChart,
  DashedAddCard,
  AnimatedGroup,
  AnimatedItem,
} from '../../design-system';
import { PlantCard, PlantRow, STAGES } from '../../components/plants/PlantShared';

const CAPACITY = 4;

const getStageKey = (plant) => (plant.etapa === 'Enfrascado' ? 'Curado' : plant.etapa);

const JardinDesktop = ({
  growingPlants,
  harvestedPlants,
  archivedPlants,
  ambientesList,
  groups,
  search,
  onSearchChange,
  tab,
  onTabChange,
  onOpenPlant,
  onNewPlant,
}) => {
  const theme = useTheme();

  const stageItems = STAGES
    .map((stage) => ({
      id: stage.key,
      name: stage.label,
      value: growingPlants.filter((p) => getStageKey(p) === stage.key).length,
      color: stage.color,
    }))
    .filter((item) => item.value > 0);

  const ambientes = ambientesList.map((a) => ({
    ...a,
    count: growingPlants.filter((p) => p.ambienteId === a.id).length,
  }));

  const topStage = [...stageItems].sort((a, b) => b.value - a.value)[0];
  const fullestAmbiente = [...ambientes].sort((a, b) => b.count - a.count)[0];
  const withoutAmbiente = growingPlants.filter(
    (p) => !p.ambienteId || !ambientesList.some((a) => a.id === p.ambienteId)
  ).length;

  return (
    <PageContainer wide>
      <Tabs
        value={tab}
        onChange={(e, v) => onTabChange(v)}
        variant="fullWidth"
        sx={{ mb: 2, minHeight: 40, '& .MuiTab-root': { minHeight: 40, textTransform: 'none', fontWeight: 600, fontSize: '0.85rem' } }}
      >
        <Tab label="Activas" />
        <Tab label="Cosechadas" />
        <Tab label="Archivo" />
      </Tabs>

      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { md: 'repeat(2, 1fr)', lg: '1.35fr 1fr 1fr 1fr' },
          gap: 2,
          mb: 3,
        }}
      >
        <KpiTile
          hero
          accent={theme.palette.success.main}
          label="PLANTAS ACTIVAS"
          value={growingPlants.length}
          sub={`${stageItems.length} etapas en curso`}
          icon={<GrassIcon sx={{ fontSize: 16, color: theme.palette.success.main }} />}
        />
        <KpiTile
          icon={<LocalFloristIcon sx={{ fontSize: 16, color: 'text.secondary' }} />}
          label="COSECHADAS"
          value={harvestedPlants.length}
          sub="secado y curado"
        />
        <KpiTile
          icon={<ArchiveOutlinedIcon sx={{ fontSize: 16, color: 'text.secondary' }} />}
          label="ARCHIVO"
          value={archivedPlants.length}
          sub="plantas finalizadas"
        />
        <KpiTile
          icon={<MeetingRoomOutlinedIcon sx={{ fontSize: 16, color: 'text.secondary' }} />}
          label="AMBIENTES"
          value={ambientesList.length}
          sub={`${withoutAmbiente} sin ambiente`}
        />
      </Box>

      <Box
        sx={{
          display: 'grid',
          alignItems: 'start',
          gap: 2,
          gridTemplateColumns: { md: '1fr', lg: 'minmax(0, 1.6fr) minmax(300px, 1fr)' },
        }}
      >
        <Box sx={{ order: { md: 2, lg: 1 } }}>
          {tab === 0 && (
            <>
              <TextField
                fullWidth
                size="small"
                placeholder="Buscar planta..."
                value={search}
                onChange={(e) => onSearchChange(e.target.value)}
                InputProps={{
                  startAdornment: <InputAdornment position="start"><SearchIcon sx={{ color: 'text.secondary', fontSize: 20 }} /></InputAdornment>,
                  sx: { borderRadius: 2 },
                }}
                sx={{ mb: 2 }}
              />

              {groups.length === 0 ? (
                <Box sx={{ textAlign: 'center', py: 6 }}>
                  <Typography variant="body2" color="text.secondary">
                    {search ? 'Sin resultados' : 'No hay plantas activas'}
                  </Typography>
                </Box>
              ) : (
                <AnimatedGroup sx={{ display: 'flex', flexDirection: 'column' }}>
                  {groups.map((group) => (
                    <AnimatedItem key={group.key}>
                      <Box sx={{ mb: 1.5 }}>
                        <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 0.75, mb: 1, px: 0.5 }}>
                          <Typography
                            sx={{
                              fontSize: group.number == null ? '1rem' : '0.7rem',
                              fontWeight: 700,
                              letterSpacing: group.number == null ? 0 : 1.5,
                              textTransform: 'uppercase',
                              color: alpha(group.color, 0.8),
                            }}
                          >
                            {group.number == null ? 'Sin ambiente' : 'Ambiente'}
                          </Typography>
                          {group.number != null && (
                            <Typography sx={{ fontSize: '1.6rem', fontWeight: 800, lineHeight: 1, color: group.color }}>
                              {group.number}
                            </Typography>
                          )}
                          {group.rdwc && (
                            <Chip
                              label="RDWC"
                              size="small"
                              sx={{ height: 16, fontSize: '0.55rem', fontWeight: 700, alignSelf: 'center', bgcolor: alpha(group.color, 0.12), color: group.color }}
                            />
                          )}
                        </Box>

                        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))', gap: 1 }}>
                          {group.plants.map((plant) => (
                            <PlantCard key={plant.id} plant={plant} color={group.color} onClick={() => onOpenPlant(plant.id)} />
                          ))}
                        </Box>
                      </Box>
                    </AnimatedItem>
                  ))}
                </AnimatedGroup>
              )}

              <Box sx={{ mt: 2 }}>
                <DashedAddCard label="Nueva planta" desc="Registrá una nueva planta" onClick={onNewPlant} />
              </Box>
            </>
          )}

          {tab === 1 && (
            harvestedPlants.length === 0 ? (
              <Box sx={{ textAlign: 'center', py: 6 }}>
                <ParkOutlinedIcon sx={{ fontSize: 48, color: 'text.disabled', mb: 1.5 }} />
                <Typography variant="body2" color="text.secondary">No hay plantas cosechadas</Typography>
              </Box>
            ) : (
              <AnimatedGroup sx={{ display: 'flex', flexDirection: 'column' }}>
                {harvestedPlants.map((plant) => (
                  <AnimatedItem key={plant.id}>
                    <PlantRow plant={plant} showStage onClick={() => onOpenPlant(plant.id)} />
                  </AnimatedItem>
                ))}
              </AnimatedGroup>
            )
          )}

          {tab === 2 && (
            archivedPlants.length === 0 ? (
              <Box sx={{ textAlign: 'center', py: 6 }}>
                <ArchiveOutlinedIcon sx={{ fontSize: 48, color: 'text.disabled', mb: 1.5 }} />
                <Typography variant="body2" color="text.secondary">No hay plantas archivadas</Typography>
              </Box>
            ) : (
              archivedPlants.map((plant) => (
                <Box key={plant.id} sx={{ mb: 0.5 }}>
                  <PlantRow plant={plant} onClick={() => onOpenPlant(plant.id)} />
                </Box>
              ))
            )
          )}
        </Box>

        <Box
          sx={{
            order: { md: 1, lg: 2 },
            display: 'flex',
            flexDirection: 'column',
            gap: 2,
            alignSelf: 'start',
            position: { lg: 'sticky' },
            top: { lg: '80px' },
          }}
        >
          <DistributionChart
            items={stageItems}
            caption="ETAPAS"
            title="Plantas por etapa"
            centerLabel="Activas"
            emptyLabel="Sin plantas activas."
          />

          <Paper variant="outlined" sx={{ borderRadius: 3, p: 2.5 }}>
            <Typography variant="caption" sx={{ fontWeight: 700, letterSpacing: 1, color: 'text.secondary' }}>
              AMBIENTES
            </Typography>
            <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
              Ocupación
            </Typography>
            <Divider sx={{ my: 1.5 }} />

            {ambientes.length === 0 ? (
              <Typography variant="body2" color="text.secondary">
                Todavía no tenés ambientes.
              </Typography>
            ) : (
              ambientes.map((a) => {
                const pct = Math.min(100, (a.count / CAPACITY) * 100);
                return (
                  <Box key={a.id} sx={{ py: 1 }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1, mb: 0.5 }}>
                      <Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>
                        Ambiente {a.number}{a.rdwc ? ' · RDWC' : ''}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" sx={{ whiteSpace: 'nowrap' }}>
                        {a.count}/{CAPACITY}
                      </Typography>
                    </Box>
                    <LinearProgress
                      variant="determinate"
                      value={pct}
                      sx={{ height: 6, borderRadius: 999, bgcolor: alpha(theme.palette.primary.main, 0.12), '& .MuiLinearProgress-bar': { bgcolor: theme.palette.primary.main } }}
                    />
                  </Box>
                );
              })
            )}
          </Paper>

          <Paper variant="outlined" sx={{ borderRadius: 3, p: 2.5 }}>
            <Typography variant="caption" sx={{ fontWeight: 700, letterSpacing: 1, color: 'text.secondary' }}>
              INSIGHTS
            </Typography>
            <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
              Lo que conviene mirar
            </Typography>
            <Divider sx={{ my: 1.5 }} />

            <InsightRow
              accent={theme.palette.success.main}
              icon={<SpaIcon sx={{ fontSize: 18 }} />}
              label="ETAPA PREDOMINANTE"
              value={topStage ? topStage.value : '—'}
              sub={topStage ? topStage.name : 'Sin plantas'}
            />

            <Divider />

            <InsightRow
              accent={theme.palette.primary.main}
              icon={<MeetingRoomOutlinedIcon sx={{ fontSize: 18 }} />}
              label="AMBIENTE MÁS LLENO"
              value={fullestAmbiente ? `${fullestAmbiente.count}/${CAPACITY}` : '—'}
              sub={fullestAmbiente ? `Ambiente ${fullestAmbiente.number}` : 'Sin ambientes'}
            />

            <Divider />

            <InsightRow
              accent={theme.palette.warning.main}
              icon={<GrassIcon sx={{ fontSize: 18 }} />}
              label="SIN AMBIENTE"
              value={withoutAmbiente}
              sub={withoutAmbiente > 0 ? 'plantas a asignar' : 'Todo asignado'}
            />
          </Paper>
        </Box>
      </Box>
    </PageContainer>
  );
};

export default JardinDesktop;
