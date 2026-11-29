import { ButtonBase, Box, Typography, alpha } from '@mui/material';
import { useTheme } from '@mui/material/styles';

/**
 * Stat tile mobile.
 *
 * Reemplaza las grids de KPIs apretadas: label 11 px, valor 22–30 px y
 * subtítulo opcional. Si recibe `onClick` se vuelve un botón real.
 *
 * `hero` reserva la jerarquía para el dato principal de la pantalla (balance,
 * total del período, saldo del fondo).
 */
export const StatTile = ({
  icon,
  label,
  value,
  sub,
  color,
  hero = false,
  center = false,
  onClick,
  headerAction,
  sx,
}) => {
  const theme = useTheme();
  const accent = theme.palette[color]?.main || color || theme.palette.primary.main;

  const content = (
    <>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: center ? 'center' : 'flex-start', gap: 0.75, mb: 0.75, width: '100%' }}>
        {icon && <Box sx={{ color: accent, display: 'flex', '& .MuiSvgIcon-root': { fontSize: 16 } }}>{icon}</Box>}
        <Typography
          sx={{
            fontSize: 11,
            fontWeight: 800,
            letterSpacing: 1,
            textTransform: 'uppercase',
            color: 'text.secondary',
            lineHeight: 1.2,
            minWidth: 0,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {label}
        </Typography>
        {headerAction ? (
          <Box sx={{ ml: 'auto', display: 'flex', alignItems: 'center', flexShrink: 0 }}>
            {headerAction}
          </Box>
        ) : null}
      </Box>
      <Typography
        sx={{
          fontSize: hero ? { xs: '1.75rem', sm: '2.1rem' } : { xs: '1.25rem', sm: '1.45rem' },
          fontWeight: 800,
          letterSpacing: -0.6,
          lineHeight: 1.1,
          color: accent,
          width: '100%',
          textAlign: center ? 'center' : 'left',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        {value}
      </Typography>
      {sub && (
        <Typography
          variant="caption"
          sx={{
            display: 'block',
            mt: 0.5,
            color: 'text.secondary',
            lineHeight: 1.3,
            width: '100%',
            textAlign: center ? 'center' : 'left',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {sub}
        </Typography>
      )}
    </>
  );

  const baseSx = {
    width: '100%',
    minWidth: 0,
    height: '100%',
    minHeight: hero ? 104 : 88,
    p: 2,
    borderRadius: 3,
    border: `1px solid ${alpha(accent, hero ? 0.3 : 0.16)}`,
    bgcolor: alpha(accent, hero ? 0.08 : 0.04),
    display: 'flex',
    flexDirection: 'column',
    alignItems: center ? 'center' : 'flex-start',
    justifyContent: 'flex-start',
    textAlign: center ? 'center' : 'left',
    color: 'text.primary',
    ...sx,
  };

  if (!onClick) {
    return <Box sx={baseSx}>{content}</Box>;
  }

  return (
    <ButtonBase
      onClick={onClick}
      sx={{
        ...baseSx,
        transition: 'background-color 120ms ease, border-color 120ms ease',
        '&:active': { bgcolor: alpha(accent, 0.14), transform: 'scale(0.985)' },
        '@media (hover: hover)': { '&:hover': { bgcolor: alpha(accent, 0.1) } },
        '&.Mui-focusVisible': { outline: `2px solid ${alpha(accent, 0.7)}`, outlineOffset: 2 },
      }}
    >
      {content}
    </ButtonBase>
  );
};

export default StatTile;
