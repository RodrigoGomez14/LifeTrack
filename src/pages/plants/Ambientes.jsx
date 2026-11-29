import React, { useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Alert, Button, Snackbar } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import AddIcon from '@mui/icons-material/Add';
import MeetingRoomOutlinedIcon from '@mui/icons-material/MeetingRoomOutlined';
import Layout from '../../components/layout/Layout';
import { paths } from '../../navigation/paths';
import { useUserDataSlices } from '../../hooks/useUserDataSlices';
import { AnimatedGroup, AnimatedItem, DashedAddCard, PageContainer, EmptyState } from '../../design-system';
import { addAmbiente, updateAmbiente, removeAmbiente, clearAmbientePlants } from '../../services/plants';
import { isGrowingPlant, buildAmbienteColorMap } from '../../components/plants/plantsHelpers';
import AmbienteForm from '../../components/plants/AmbienteForm';
import AmbienteCard from '../../components/plants/AmbienteCard';
import SetearVolumen from '../../components/plants/SetearVolumen';
import PhotoOrderDialog from '../../components/plants/PhotoOrderDialog';

const Ambientes = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const theme = useTheme();
  const userData = useUserDataSlices('plants');
  const [formOpen, setFormOpen] = useState(false);
  const [editData, setEditData] = useState(null);
  const [volumeAmbiente, setVolumeAmbiente] = useState(null);
  const [photoOrderAmbiente, setPhotoOrderAmbiente] = useState(null);
  const [snack, setSnack] = useState('');

  const ambientes = useMemo(
    () =>
      Object.entries(userData?.plants?.ambientes || {})
        .map(([id, a]) => ({ id, ...a }))
        .sort((a, b) => String(a.number).localeCompare(String(b.number), undefined, { numeric: true })),
    [userData]
  );

  // Misma identidad cromática que /plantas: el color de cada tarjeta depende
  // del ambiente, no de la etapa de sus plantas.
  const ambienteColors = useMemo(
    () => buildAmbienteColorMap(theme, ambientes),
    [theme, ambientes]
  );

  // Todas las plantas activas agrupadas por ambiente. El wizard de fotos puede
  // fotografiar también las cosechadas (secado/curado), así que el orden de
  // fotos debe poder incluirlas.
  const allPlantsByAmbiente = useMemo(() => {
    const map = {};
    Object.entries(userData?.plants?.active || {}).forEach(([id, plant]) => {
      if (!plant.ambienteId) return;
      if (!map[plant.ambienteId]) map[plant.ambienteId] = [];
      map[plant.ambienteId].push({ id, ...plant });
    });
    Object.values(map).forEach((list) =>
      list.sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), undefined, { numeric: true }))
    );
    return map;
  }, [userData]);

  // En la tarjeta se muestran solo las que siguen en cultivo: las cosechadas
  // ya no ocupan lugar en el ambiente.
  const plantsByAmbiente = useMemo(() => {
    const map = {};
    Object.entries(allPlantsByAmbiente).forEach(([ambienteId, list]) => {
      const growing = list.filter(isGrowingPlant);
      if (growing.length > 0) map[ambienteId] = growing;
    });
    return map;
  }, [allPlantsByAmbiente]);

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

  // El switch vive en la tarjeta; solo se puede cambiar con el ambiente vacío.
  const handleToggleRdwc = async (ambiente) => {
    if ((plantsByAmbiente[ambiente.id]?.length || 0) > 0) return;
    const next = !ambiente.rdwc;
    await updateAmbiente(ambiente.id, {
      rdwc: next,
      centralVolume: next ? (ambiente.centralVolume ?? null) : null,
    });
  };

  // "Vol. RDWC" tiene doble bloqueo: ambiente vacío + switch RDWC activo.
  const handleSetVolume = async (ambiente, volume) => {
    await updateAmbiente(ambiente.id, { centralVolume: volume });
  };

  const openSetVolume = (ambiente) => {
    if (!ambiente.rdwc || (plantsByAmbiente[ambiente.id]?.length || 0) > 0) return;
    setVolumeAmbiente(ambiente);
  };

  const handleSavePhotoOrder = async (ambiente, photoOrder) => {
    await updateAmbiente(ambiente.id, { photoOrder });
  };

  // Vaciar no borra nada: las plantas quedan "Sin ambiente" y se pueden
  // reasignar con el wizard aunque el ambiente destino todavía esté ocupado.
  const handleEmpty = async (ambiente) => {
    const count = allPlantsByAmbiente[ambiente.id]?.length || 0;
    if (count === 0) return;
    const plantsLabel = `${count} planta${count === 1 ? '' : 's'}`;
    const verb = count === 1 ? 'quedará' : 'quedarán';
    if (!window.confirm(`¿Vaciar Ambiente ${ambiente.number}? ${plantsLabel} ${verb} sin ambiente. Las plantas no se eliminan.`)) return;
    try {
      await clearAmbientePlants(ambiente.id, userData?.plants?.active);
    } catch {
      setSnack('No se pudo vaciar el ambiente');
    }
  };

  const openCreate = () => { setEditData(null); setFormOpen(true); };
  const openEdit = (a) => { setEditData(a); setFormOpen(true); };

  return (
    <Layout>
      <PageContainer wide>
        <AnimatedGroup
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', md: 'repeat(2, 1fr)' },
            gap: 2,
            alignItems: 'start',
          }}
        >
          {ambientes.length === 0 && (
            <AnimatedItem sx={{ gridColumn: '1 / -1' }}>
              <EmptyState
                icon={<MeetingRoomOutlinedIcon />}
                title="Todavía no tenés ambientes"
                description="Creá uno para agrupar tus plantas y asignarles un espacio."
                action={
                  <Button variant="contained" startIcon={<AddIcon />} onClick={openCreate} sx={{ borderRadius: 999, px: 3 }}>
                    Nuevo ambiente
                  </Button>
                }
              />
            </AnimatedItem>
          )}

          {ambientes.map((ambiente) => (
            <AnimatedItem key={ambiente.id}>
              <AmbienteCard
                ambiente={ambiente}
                plants={plantsByAmbiente[ambiente.id] || []}
                orderPlants={allPlantsByAmbiente[ambiente.id] || []}
                color={ambienteColors[ambiente.id]}
                onEdit={openEdit}
                onDelete={handleDelete}
                onToggleRdwc={handleToggleRdwc}
                onSetVolume={openSetVolume}
                onSetPhotoOrder={setPhotoOrderAmbiente}
                onEmpty={handleEmpty}
                onOpenPlant={(id) => navigate(paths.plant(id), {
                  state: { from: `${location.pathname}${location.search}` },
                })}
              />
            </AnimatedItem>
          ))}

          {ambientes.length > 0 && (
            <AnimatedItem sx={{ gridColumn: '1 / -1', '& .MuiButton-root': { mb: 0 } }}>
              <DashedAddCard
                label="Nuevo ambiente"
                desc="Guardá el nro y las dimensiones"
                onClick={openCreate}
                accent="#26c6da"
              />
            </AnimatedItem>
          )}
        </AnimatedGroup>
      </PageContainer>

      <AmbienteForm
        open={formOpen}
        onClose={() => setFormOpen(false)}
        onSave={handleSave}
        editData={editData}
      />

      {volumeAmbiente && (
        <SetearVolumen
          ambiente={volumeAmbiente}
          onClose={() => setVolumeAmbiente(null)}
          onSave={handleSetVolume}
        />
      )}

      {photoOrderAmbiente && (
        <PhotoOrderDialog
          open
          ambiente={photoOrderAmbiente}
          plants={allPlantsByAmbiente[photoOrderAmbiente.id] || []}
          onClose={() => setPhotoOrderAmbiente(null)}
          onSave={handleSavePhotoOrder}
        />
      )}

      <Snackbar
        open={!!snack}
        autoHideDuration={3000}
        onClose={() => setSnack('')}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert severity="error" variant="filled" onClose={() => setSnack('')} sx={{ borderRadius: 2 }}>
          {snack}
        </Alert>
      </Snackbar>
    </Layout>
  );
};

export default Ambientes;
