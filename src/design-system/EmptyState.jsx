import { Box, Typography, alpha } from '@mui/material';
import { useTheme } from '@mui/material/styles';

/**
 * Estado vacío único de la app.
 *
 * `action` es obligatorio en la práctica: un vacío sin salida es un callejón.
 * `compact` se usa dentro de cards o listas.
 */
export const EmptyState = ({
  icon,
  title,
  description,
  action,
  accent = 'primary',
  compact = false,
  sx,
}) => {
  const theme = useTheme();
  const color = theme.palette[accent]?.main || accent;

  return (
    <Box
      sx={{
        textAlign: 'center',
        py: compact ? 3 : 5,
        px: 2,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        ...sx,
      }}
    >
      {icon && (
        <Box
          sx={{
            width: compact ? 48 : 60,
            height: compact ? 48 : 60,
            borderRadius: '50%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            bgcolor: alpha(color, 0.1),
            color,
            mb: 1.5,
            '& .MuiSvgIcon-root': { fontSize: compact ? 24 : 28 },
          }}
        >
          {icon}
        </Box>
      )}
      {title && (
        <Typography
          variant="subtitle1"
          sx={{ fontWeight: 700, lineHeight: 1.25, mb: description ? 0.5 : 0 }}
        >
          {title}
        </Typography>
      )}
      {description && (
        <Typography
          variant="body2"
          color="text.secondary"
          sx={{ maxWidth: 300, lineHeight: 1.45, mb: action ? 2.5 : 0 }}
        >
          {description}
        </Typography>
      )}
      {action}
    </Box>
  );
};

export default EmptyState;
