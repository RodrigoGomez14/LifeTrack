import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, Typography } from '@mui/material';
import MeetingRoomOutlinedIcon from '@mui/icons-material/MeetingRoomOutlined';
import Layout from '../../components/layout/Layout';
import { useStore } from '../../store';
import { AnimatedGroup, AnimatedItem, DashedAddCard, PageContainer } from '../../design-system';
import { addAmbiente, updateAmbiente, removeAmbiente } from '../../services/plants';
import { isHarvestedPlant } from '../../components/plants/plantsHelpers';
import AmbienteForm from '../../components/plants/AmbienteForm';
import AmbienteCard from '../../components/plants/AmbienteCard';
import AmbientesDesktop from '../../components/plants/AmbientesDesktop';
import { useIsDesktop } from '../../hooks/useIsDesktop';

const Ambientes = () => {
  const navigate = useNavigate();
  const { userData } = useStore();
  const isDesktop = useIsDesktop();
  const [formOpen, setFormOpen] = useState(false);
  const [editData, setEditData] = useState(null);

  const CAPACITY = 4;

  const ambientes = useMemo(
    () =>
      Object.entries(userData?.plants?.ambientes || {})
        .map(([id, a]) => ({ id, ...a }))
        .sort((a, b) => String(a.number).localeCompare(String(b.number), undefined, { numeric: true })),
    [userData]
  );

  const activePlants = userData?.plants?.active || {};

  // Al cosechar, la planta se saca del ambiente (ambienteId = null). El filtro
  // por etapa es solo una red de seguridad para datos viejos.
  const plantCount = (ambienteId) =>
    Object.values(activePlants).filter(
      (p) => p.ambienteId === ambienteId && !isHarvestedPlant(p)
    ).length;

  const handleSave = async ({ id, ...rest }) => {
    if (id) {
      await updateAmbiente(id, rest);
    } else {
      await addAmbiente({ ...rest, createdAt: new Date().toISOString() });
    }
  };

  const handleDelete = async (ambiente) => {
    if (!window.confirm(`¿Eliminar Ambiente ${ambiente.number}? Las plantas quedarán sin ambiente.`)) return;
    await removeAmbiente(ambiente.id);
  };

  const openCreate = () => { setEditData(null); setFormOpen(true); };
  const openEdit = (a) => { setEditData(a); setFormOpen(true); };

  return (
    <Layout title="Ambientes" showBack onBack={() => navigate('/plantas')}>
      {isDesktop ? (
        <AmbientesDesktop
          ambientes={ambientes}
          plantCount={plantCount}
          onEdit={openEdit}
          onDelete={handleDelete}
          onCreate={openCreate}
        />
      ) : (
      <PageContainer sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {ambientes.length === 0 ? (
          <AnimatedItem>
            <Box sx={{ textAlign: 'center', py: 6 }}>
              <MeetingRoomOutlinedIcon sx={{ fontSize: 56, color: 'text.disabled', mb: 1.5 }} />
              <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>
                Todavía no tenés ambientes
              </Typography>
              <Typography variant="caption" color="text.disabled">
                Creá uno para agrupar tus plantas
              </Typography>
            </Box>
          </AnimatedItem>
        ) : (
          <AnimatedGroup sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            {ambientes.map((a) => {
              const count = plantCount(a.id);
              return (
                <AnimatedItem key={a.id}>
                  <AmbienteCard
                    ambiente={a}
                    count={count}
                    capacity={CAPACITY}
                    onEdit={openEdit}
                    onDelete={handleDelete}
                  />
                </AnimatedItem>
              );
            })}
          </AnimatedGroup>
        )}

        <AnimatedItem>
          <DashedAddCard
            label="Nuevo ambiente"
            desc="Guardá el nro y las dimensiones"
            onClick={openCreate}
          />
        </AnimatedItem>
      </PageContainer>
      )}

      <AmbienteForm
        open={formOpen}
        onClose={() => setFormOpen(false)}
        onSave={handleSave}
        editData={editData}
        plantCount={editData?.id ? plantCount(editData.id) : 0}
      />
    </Layout>
  );
};

export default Ambientes;
