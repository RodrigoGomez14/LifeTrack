import { ButtonBase, Box, Typography, alpha } from '@mui/material';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import { MOBILE_ROW_HEIGHT } from './layoutTokens';

/**
 * Fila de lista mobile.
 *
 * - 56 px de alto mínimo (target táctil real, no un `Box` con onClick).
 * - `leading` acepta avatar/icono; `trailing` acepta valor, chip o acción.
 * - `chevron` sólo cuando la fila navega.
 * - Accesible por teclado y con feedback `:active`.
 */
export const PressableRow = ({
  leading,
  title,
  subtitle,
  trailing,
  chevron = false,
  onClick,
  accent,
  disabled = false,
  sx,
  ...props
}) => (
  <ButtonBase
    onClick={onClick}
    disabled={disabled}
    sx={{
      width: '100%',
      minHeight: MOBILE_ROW_HEIGHT,
      px: 2,
      py: 1.25,
      display: 'flex',
      alignItems: 'center',
      gap: 1.5,
      textAlign: 'left',
      borderRadius: 2,
      color: 'text.primary',
      opacity: disabled ? 0.5 : 1,
      transition: 'background-color 120ms ease',
      '&:active': { bgcolor: alpha('#fff', 0.06) },
      '@media (hover: hover)': {
        '&:hover': { bgcolor: alpha('#fff', 0.04) },
      },
      '&.Mui-focusVisible': {
        outline: `2px solid ${alpha(accent || '#90caf9', 0.7)}`,
        outlineOffset: -2,
      },
      ...sx,
    }}
    {...props}
  >
    {leading && <Box sx={{ flexShrink: 0, display: 'flex' }}>{leading}</Box>}
    <Box sx={{ flex: 1, minWidth: 0 }}>
      <Typography
        variant="body2"
        sx={{
          fontWeight: 600,
          lineHeight: 1.3,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        }}
      >
        {title}
      </Typography>
      {subtitle && (
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{
            display: 'block',
            mt: 0.25,
            lineHeight: 1.3,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {subtitle}
        </Typography>
      )}
    </Box>
    {trailing && <Box sx={{ flexShrink: 0, display: 'flex', alignItems: 'center', gap: 0.5 }}>{trailing}</Box>}
    {chevron && (
      <ChevronRightIcon sx={{ fontSize: 20, color: 'text.disabled', flexShrink: 0, ml: -0.5 }} />
    )}
  </ButtonBase>
);

export default PressableRow;
