import React, { useState } from 'react';
import {
  Box,
  Typography,
  Card,
  Avatar,
  IconButton,
  Divider,
  Menu,
  MenuItem,
  ListItemIcon,
  Switch,
  FormControlLabel,
  Tooltip,
  alpha,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import DeleteSweepOutlinedIcon from '@mui/icons-material/DeleteSweepOutlined';
import WaterDropOutlinedIcon from '@mui/icons-material/WaterDropOutlined';
import ReorderIcon from '@mui/icons-material/Reorder';
import MeetingRoomOutlinedIcon from '@mui/icons-material/MeetingRoomOutlined';
import { PlantTile, PlantTileSkeleton, PLANT_SLOTS_PER_AMBIENTE } from './PlantShared';

const AmbienteCard = ({ ambiente, plants = [], orderPlants = [], color, onEdit, onDelete, onToggleRdwc, onSetVolume, onSetPhotoOrder, onOpenPlant, onEmpty }) => {
  const theme = useTheme();
  const [menuAnchor, setMenuAnchor] = useState(null);

  const hasPlants = plants.length > 0;
  const rdwcLocked = hasPlants;
  const freeSlots = Math.max(0, PLANT_SLOTS_PER_AMBIENTE - plants.length);

  const closeMenu = () => setMenuAnchor(null);

  const handleEdit = () => {
    closeMenu();
    onEdit(ambiente);
  };

  const handleDelete = () => {
    closeMenu();
    onDelete(ambiente);
  };

  const handleSetVolume = () => {
    if (rdwcLocked || !ambiente.rdwc) return;
    closeMenu();
    onSetVolume?.(ambiente);
  };

  const handlePhotoOrder = () => {
    if (orderPlants.length === 0) return;
    closeMenu();
    onSetPhotoOrder?.(ambiente);
  };

  const handleEmpty = () => {
    if (!hasPlants) return;
    closeMenu();
    onEmpty?.(ambiente);
  };

  return (
    <Card
      elevation={0}
      sx={{
        borderRadius: 3,
        border: `1px solid ${theme.palette.divider}`,
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <Box sx={{ p: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <Avatar
            sx={{
              width: 40,
              height: 40,
              bgcolor: alpha(theme.palette.primary.main, 0.12),
              color: theme.palette.primary.main,
            }}
          >
            <MeetingRoomOutlinedIcon fontSize="small" />
          </Avatar>

          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography variant="body1" sx={{ fontWeight: 700, lineHeight: 1.25 }} noWrap>
              Ambiente {ambiente.number}
            </Typography>
            <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block', fontSize: 11.5 }}>
              {ambiente.dimensions ? `${ambiente.dimensions} · ` : ''}
              {plants.length} planta{plants.length === 1 ? '' : 's'}
              {ambiente.rdwc && ambiente.centralVolume ? ` · central ${ambiente.centralVolume} L` : ''}
            </Typography>
          </Box>

          <Tooltip
            title={rdwcLocked ? 'Para cambiar RDWC el ambiente tiene que estar vacío' : 'Sistema RDWC'}
          >
            <FormControlLabel
              control={
                <Switch
                  size="small"
                  color="primary"
                  checked={!!ambiente.rdwc}
                  onChange={() => onToggleRdwc?.(ambiente)}
                  disabled={rdwcLocked}
                  inputProps={{ 'aria-label': 'Sistema RDWC' }}
                />
              }
              label={
                <Typography
                  sx={{
                    fontSize: 11,
                    fontWeight: 700,
                    letterSpacing: 0.3,
                    whiteSpace: 'nowrap',
                  }}
                >
                  RDWC
                </Typography>
              }
              labelPlacement="start"
              sx={{ m: 0, mr: -0.5, flexShrink: 0, minHeight: 40 }}
            />
          </Tooltip>

          <IconButton
            size="small"
            onClick={(e) => setMenuAnchor(e.currentTarget)}
            aria-label={`Más opciones de Ambiente ${ambiente.number}`}
            sx={{ color: 'text.secondary' }}
          >
            <MoreVertIcon fontSize="small" />
          </IconButton>
        </Box>

        <Menu
          anchorEl={menuAnchor}
          open={Boolean(menuAnchor)}
          onClose={closeMenu}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
          transformOrigin={{ vertical: 'top', horizontal: 'right' }}
          PaperProps={{
            sx: { mt: 0.5, minWidth: 170, borderRadius: 2.5 },
          }}
        >
          <MenuItem onClick={handleSetVolume} disabled={rdwcLocked || !ambiente.rdwc} sx={{ py: 1 }}>
            <ListItemIcon>
              <WaterDropOutlinedIcon
                fontSize="small"
                sx={{ color: rdwcLocked || !ambiente.rdwc ? 'text.disabled' : 'text.secondary' }}
              />
            </ListItemIcon>
            Vol. RDWC
          </MenuItem>
          <MenuItem onClick={handlePhotoOrder} disabled={orderPlants.length === 0} sx={{ py: 1 }}>
            <ListItemIcon>
              <ReorderIcon
                fontSize="small"
                sx={{ color: orderPlants.length === 0 ? 'text.disabled' : 'text.secondary' }}
              />
            </ListItemIcon>
            Orden de fotos
          </MenuItem>
          <MenuItem onClick={handleEmpty} disabled={!hasPlants} sx={{ py: 1 }}>
            <ListItemIcon>
              <DeleteSweepOutlinedIcon
                fontSize="small"
                sx={{ color: hasPlants ? 'text.secondary' : 'text.disabled' }}
              />
            </ListItemIcon>
            Vaciar ambiente
          </MenuItem>
          <MenuItem onClick={handleEdit} sx={{ py: 1 }}>
            <ListItemIcon>
              <EditIcon fontSize="small" sx={{ color: 'text.secondary' }} />
            </ListItemIcon>
            Editar
          </MenuItem>
          <Divider />
          <MenuItem onClick={handleDelete} sx={{ py: 1, color: 'error.main' }}>
            <ListItemIcon>
              <DeleteIcon fontSize="small" sx={{ color: 'error.main' }} />
            </ListItemIcon>
            Eliminar
          </MenuItem>
        </Menu>
      </Box>

      <Divider />

      <Box sx={{ p: { xs: 1.25, md: 1.5 }, flex: 1 }}>
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
            gap: 1,
          }}
        >
          {plants.map((plant) => (
            <PlantTile
              key={plant.id}
              plant={plant}
              color={color}
              onClick={() => onOpenPlant?.(plant.id)}
            />
          ))}
          {Array.from({ length: freeSlots }, (_, index) => (
            <PlantTileSkeleton key={`free-slot-${index}`} color={color} />
          ))}
        </Box>
      </Box>
    </Card>
  );
};

export default AmbienteCard;
