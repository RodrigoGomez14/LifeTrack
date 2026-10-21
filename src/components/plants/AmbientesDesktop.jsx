import React from 'react';
import {
  Box,
  Paper,
  Typography,
  Divider,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import MeetingRoomOutlinedIcon from '@mui/icons-material/MeetingRoomOutlined';
import GridOnIcon from '@mui/icons-material/GridOn';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import {
  PageContainer,
  KpiTile,
  InsightRow,
  DistributionChart,
  DashedAddCard,
  AnimatedGroup,
  AnimatedItem,
} from '../../design-system';
import AmbienteCard from './AmbienteCard';

const CAPACITY = 4;

const AmbientesDesktop = ({ ambientes, plantCount, onEdit, onDelete, onCreate }) => {
  const theme = useTheme();

  const palette = [
    theme.palette.primary.main,
    theme.palette.secondary.main,
    theme.palette.info.main,
    theme.palette.warning.main,
    theme.palette.success.main,
  ];

  const counts = ambientes.map((a) => ({ ...a, count: plantCount(a.id) }));
  const totalCapacity = ambientes.length * CAPACITY;
  const occupied = counts.reduce((sum, a) => sum + a.count, 0);
  const free = Math.max(0, totalCapacity - occupied);

  const distribution = counts
    .filter((a) => a.count > 0)
    .map((a, index) => ({
      id: a.id,
      name: `Ambiente ${a.number}`,
      value: a.count,
      color: palette[index % palette.length],
    }));

  const fullest = [...counts].sort((a, b) => b.count - a.count)[0];
  const rdwcCount = ambientes.filter((a) => a.rdwc).length;

  return (
    <PageContainer wide>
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
          accent={theme.palette.primary.main}
          label="AMBIENTES"
          value={ambientes.length}
          sub={`${rdwcCount} RDWC`}
          icon={<MeetingRoomOutlinedIcon sx={{ fontSize: 16, color: theme.palette.primary.main }} />}
        />
        <KpiTile
          icon={<GridOnIcon sx={{ fontSize: 16, color: 'text.secondary' }} />}
          label="CAPACIDAD"
          value={totalCapacity}
          sub="lugares totales"
        />
        <KpiTile
          icon={<CheckCircleOutlineIcon sx={{ fontSize: 16, color: 'text.secondary' }} />}
          label="OCUPADAS"
          value={occupied}
          valueColor={occupied > 0 ? theme.palette.success.main : undefined}
          sub={`de ${totalCapacity}`}
        />
        <KpiTile
          icon={<WarningAmberIcon sx={{ fontSize: 16, color: 'text.secondary' }} />}
          label="LIBRES"
          value={free}
          sub={free === 0 && totalCapacity > 0 ? 'Todo completo' : 'disponibles'}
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
          {ambientes.length === 0 ? (
            <Box sx={{ textAlign: 'center', py: 6 }}>
              <MeetingRoomOutlinedIcon sx={{ fontSize: 56, color: 'text.disabled', mb: 1.5 }} />
              <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>
                Todavía no tenés ambientes
              </Typography>
              <Typography variant="caption" color="text.disabled">
                Creá uno para agrupar tus plantas
              </Typography>
            </Box>
          ) : (
            <AnimatedGroup sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 1.5 }}>
              {counts.map((a) => (
                <AnimatedItem key={a.id}>
                  <AmbienteCard
                    ambiente={a}
                    count={a.count}
                    capacity={CAPACITY}
                    onEdit={onEdit}
                    onDelete={onDelete}
                  />
                </AnimatedItem>
              ))}
            </AnimatedGroup>
          )}

          <Box sx={{ mt: 2 }}>
            <DashedAddCard label="Nuevo ambiente" desc="Guardá el nro y las dimensiones" onClick={onCreate} />
          </Box>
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
            items={distribution}
            caption="OCUPACIÓN"
            title="Plantas por ambiente"
            centerLabel="Plantas"
            emptyLabel="Sin plantas asignadas."
          />

          <Paper variant="outlined" sx={{ borderRadius: 3, p: 2.5 }}>
            <Typography variant="caption" sx={{ fontWeight: 700, letterSpacing: 1, color: 'text.secondary' }}>
              INSIGHTS
            </Typography>
            <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
              Lo que conviene mirar
            </Typography>
            <Divider sx={{ my: 1.5 }} />

            <InsightRow
              accent={theme.palette.primary.main}
              icon={<MeetingRoomOutlinedIcon sx={{ fontSize: 18 }} />}
              label="AMBIENTE MÁS LLENO"
              value={fullest ? `${fullest.count}/${CAPACITY}` : '—'}
              sub={fullest ? `Ambiente ${fullest.number}` : 'Sin ambientes'}
            />

            <Divider />

            <InsightRow
              accent={theme.palette.success.main}
              icon={<CheckCircleOutlineIcon sx={{ fontSize: 18 }} />}
              label="LUGARES LIBRES"
              value={free}
              sub={free > 0 ? 'para nuevas plantas' : 'Sin espacio'}
            />

            <Divider />

            <InsightRow
              accent={theme.palette.info.main}
              icon={<GridOnIcon sx={{ fontSize: 18 }} />}
              label="SISTEMAS RDWC"
              value={rdwcCount}
              sub={rdwcCount > 0 ? 'con volumen de sistema' : 'Ninguno'}
            />
          </Paper>
        </Box>
      </Box>
    </PageContainer>
  );
};

export default AmbientesDesktop;
