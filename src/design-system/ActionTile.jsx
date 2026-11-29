import { ButtonBase, Box, Typography, alpha } from '@mui/material';
import { useTheme } from '@mui/material/styles';

/**
 * Botón grande de acción mobile.
 *
 * Estilo único: color plano, icono grande y contenido centrado. Es el patrón
 * de "acciones rápidas" (2 columnas en el detalle de planta, 3 en Home).
 * El color de texto/icono sale de `getContrastText` para que funcione tanto con
 * acentos claros (naranja, cian) como oscuros (violeta, verde, rojo).
 */
export const ActionTile = ({
  icon,
  label,
  sub,
  color = 'primary',
  onClick,
  onIntent,
  disabled = false,
  sx,
}) => {
  const theme = useTheme();
  const accent = theme.palette[color]?.main || color || theme.palette.primary.main;
  const contrastText = theme.palette.getContrastText(accent);

  return (
    <ButtonBase
      onClick={onClick}
      onPointerEnter={onIntent}
      onFocus={onIntent}
      onTouchStart={onIntent}
      disabled={disabled}
      sx={{
        width: '100%',
        minWidth: 0,
        minHeight: 100,
        p: 1.5,
        borderRadius: 3,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 0.75,
        textAlign: 'center',
        color: contrastText,
        bgcolor: accent,
        border: '1px solid',
        borderColor: accent,
        opacity: disabled ? 0.45 : 1,
        boxShadow: `0 6px 18px ${alpha(accent, 0.22)}`,
        transition: 'filter 120ms ease, transform 120ms ease',
        '&:active': disabled ? undefined : { transform: 'scale(0.975)' },
        '@media (hover: hover)': {
          '&:hover': disabled ? undefined : { filter: 'brightness(0.94)' },
        },
        '&.Mui-focusVisible': { outline: `2px solid ${contrastText}`, outlineOffset: 2 },
        ...sx,
      }}
    >
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: contrastText,
          '& .MuiSvgIcon-root': { fontSize: 32 },
        }}
      >
        {icon}
      </Box>

      <Box sx={{ width: '100%', minWidth: 0 }}>
        <Typography
          sx={{
            fontSize: 14.5,
            fontWeight: 800,
            lineHeight: 1.2,
            color: contrastText,
            display: '-webkit-box',
            WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden',
            wordBreak: 'normal',
            overflowWrap: 'break-word',
          }}
        >
          {label}
        </Typography>
        {sub && (
          <Typography
            sx={{
              fontSize: 11,
              fontWeight: 600,
              lineHeight: 1.3,
              color: contrastText,
              opacity: 0.72,
              mt: 0.25,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {sub}
          </Typography>
        )}
      </Box>
    </ButtonBase>
  );
};

export default ActionTile;
