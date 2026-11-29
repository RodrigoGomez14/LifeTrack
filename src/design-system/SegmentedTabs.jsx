import { Box, ButtonBase, Typography, alpha } from '@mui/material';
import { useTheme } from '@mui/material/styles';

/**
 * Tabs de sección de alta jerarquía.
 *
 * `options`: [{ value, label, hint }]
 * Ocupan todo el ancho disponible y se apoyan sobre el borde inferior, sin
 * contenedor tipo pill. El tab activo se marca con tipografía más pesada y una
 * barra de acento; `hint` agrega una segunda línea de contexto.
 */
export const SegmentedTabs = ({ options = [], value, onChange, sx, ...props }) => {
  const theme = useTheme();

  return (
    <Box
      role="tablist"
      sx={{
        display: 'grid',
        gridTemplateColumns: `repeat(${options.length || 1}, minmax(0, 1fr))`,
        width: '100%',
        borderBottom: '1px solid',
        borderColor: 'divider',
        ...sx,
      }}
      {...props}
    >
      {options.map((option) => {
        const selected = option.value === value;

        return (
          <ButtonBase
            key={option.value}
            role="tab"
            aria-selected={selected}
            aria-label={option.label}
            disableRipple
            onClick={() => onChange?.(option.value)}
            sx={{
              position: 'relative',
              minWidth: 0,
              minHeight: { xs: 60, sm: 78 },
              px: { xs: 0.5, sm: 1.5 },
              py: { xs: 1, sm: 1.5 },
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 0.45,
              color: selected ? 'text.primary' : 'text.secondary',
              transition: 'color 160ms ease, background-color 160ms ease',
              '&::after': {
                content: '""',
                position: 'absolute',
                left: { xs: '14%', sm: '24%' },
                right: { xs: '14%', sm: '24%' },
                bottom: -1,
                height: 3,
                borderRadius: '3px 3px 0 0',
                bgcolor: 'primary.main',
                boxShadow: `0 0 14px ${alpha(theme.palette.primary.main, 0.6)}`,
                transform: selected ? 'scaleX(1)' : 'scaleX(0)',
                transformOrigin: 'center',
                transition: 'transform 220ms cubic-bezier(0.2, 0.8, 0.2, 1)',
              },
              '&:hover': {
                color: 'text.primary',
                bgcolor: alpha('#ffffff', selected ? 0.04 : 0.025),
              },
              '&:focus-visible': {
                outline: `2px solid ${alpha(theme.palette.primary.light, 0.6)}`,
                outlineOffset: -2,
              },
            }}
          >
            <Typography
              component="span"
              sx={{
                fontSize: { xs: '0.9rem', sm: '1.15rem', md: '1.3rem' },
                fontWeight: selected ? 800 : 600,
                letterSpacing: selected ? 0.1 : 0.2,
                lineHeight: 1.15,
                whiteSpace: 'nowrap',
                color: selected ? alpha('#ffffff', 0.98) : 'inherit',
                transition: 'color 160ms ease',
              }}
            >
              {option.label}
            </Typography>
            {option.hint && (
              <Typography
                component="span"
                sx={{
                  display: { xs: 'none', sm: 'block' },
                  fontSize: 10.5,
                  fontWeight: 700,
                  letterSpacing: 0.9,
                  textTransform: 'uppercase',
                  lineHeight: 1,
                  color: selected ? 'primary.light' : 'text.disabled',
                  transition: 'color 160ms ease',
                }}
              >
                {option.hint}
              </Typography>
            )}
          </ButtonBase>
        );
      })}
    </Box>
  );
};

export default SegmentedTabs;
