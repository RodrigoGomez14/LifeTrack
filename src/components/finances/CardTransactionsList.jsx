import React, { useState, useMemo } from 'react';
import {
  Box,
  Typography,
  TextField,
  InputAdornment,
  Card,
  Stack,
  Divider,
  Avatar,
  Chip,
  Collapse,
  alpha,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import SearchIcon from '@mui/icons-material/Search';
import { formatNumber } from '../../utils';
import { getCategoryIcon, getCategoryColor } from './financesHelpers';
import { AnimatedGroup, AnimatedItem } from '../../design-system';

const parseFechaFlexible = (dateStr) => {
  if (!dateStr || dateStr === 'Invalid Date') return new Date(0);
  const s = dateStr.toString().trim();
  try {
    if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(s)) { const [d, m, y] = s.split('/').map(Number); return new Date(y, m - 1, d); }
    if (/^\d{4}-\d{2}-\d{2}/.test(s)) { const [y, m, d] = s.split('T')[0].split('-').map(Number); return new Date(y, m - 1, d); }
    if (/^\d{1,2}-\d{1,2}-\d{4}$/.test(s)) { const [d, m, y] = s.split('-').map(Number); return new Date(y, m - 1, d); }
    const t = Date.parse(s);
    return isNaN(t) ? new Date(0) : new Date(t);
  } catch { return new Date(0); }
};

const labelFromDate = (date) => {
  if (!date || date.getTime() === 0) return 'Sin fecha';
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const yesterday = new Date(today); yesterday.setDate(today.getDate() - 1);
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  if (d.getTime() === today.getTime()) return 'Hoy';
  if (d.getTime() === yesterday.getTime()) return 'Ayer';
  const months = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  return `${d.getDate()} ${months[d.getMonth()]}`;
};

const fullDateLabel = (date) => {
  if (!date || date.getTime() === 0) return '';
  const days = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  const months = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  return `${days[date.getDay()]} ${date.getDate()} de ${months[date.getMonth()]} de ${date.getFullYear()}`;
};

const CardTransactionsList = ({
  transactions,
  showCardName = false,
  emptyLabel = 'Sin movimientos en este período',
}) => {
  const theme = useTheme();
  const [searchText, setSearchText] = useState('');
  const [expandedTx, setExpandedTx] = useState(null);

  const filtered = useMemo(() => {
    const term = searchText.trim().toLowerCase();
    if (!term) return transactions;
    return transactions.filter((tx) => {
      const fields = [
        tx.description,
        tx.category,
        tx.subcategory,
        String(tx.amount || ''),
        'tarjeta',
        showCardName ? tx._cardName : null,
      ];
      return fields.some((f) => (f || '').toString().toLowerCase().includes(term));
    });
  }, [transactions, searchText, showCardName]);

  const groupsByDate = useMemo(() => {
    const groups = new Map();
    filtered.forEach((tx) => {
      const d = parseFechaFlexible(tx.date);
      const key = isNaN(d.getTime()) ? 'invalid' : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      if (!groups.has(key)) groups.set(key, { date: d, items: [], total: 0, totalUSD: 0 });
      groups.get(key).items.push(tx);
      groups.get(key).total += tx.amount || 0;
      if (tx.currency === 'USD') {
        groups.get(key).totalUSD += (tx.amountUSD || 0);
      }
    });
    return Array.from(groups.values()).sort((a, b) => b.date.getTime() - a.date.getTime());
  }, [filtered]);

  if (!transactions || transactions.length === 0) return null;

  return (
    <Box>
      <TextField
        fullWidth
        size="small"
        value={searchText}
        onChange={(e) => setSearchText(e.target.value)}
        placeholder={showCardName ? 'Buscar por descripción, categoría o tarjeta' : 'Buscar por descripción o categoría'}
        sx={{
          mb: 2,
          '& .MuiOutlinedInput-root': {
            borderRadius: 999,
            bgcolor: alpha(theme.palette.action.hover, 0.35),
            '& fieldset': { borderColor: 'transparent' },
            '&:hover fieldset': { borderColor: alpha(theme.palette.error.main, 0.3) },
            '&.Mui-focused fieldset': { borderColor: theme.palette.error.main, borderWidth: 1.5 },
          },
        }}
        InputProps={{
          startAdornment: (
            <InputAdornment position="start">
              <SearchIcon sx={{ color: 'text.secondary', fontSize: 20 }} />
            </InputAdornment>
          ),
        }}
      />

      {groupsByDate.length === 0 ? (
        <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center', py: 4 }}>
          Sin resultados para "{searchText}"
        </Typography>
      ) : (
        <AnimatedGroup>
          <Stack spacing={2}>
            {groupsByDate.map((group, gi) => (
              <AnimatedItem key={gi}>
                <Box>
                  <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1, mb: 1 }}>
                    <Typography variant="body2" sx={{ fontWeight: 700, color: 'text.secondary' }}>
                      {labelFromDate(group.date)}
                    </Typography>
                    <Typography variant="caption" sx={{ fontWeight: 600, color: theme.palette.error.main }}>
                      $ {formatNumber(group.total)}
                    </Typography>
                    {group.totalUSD > 0 && (
                      <Typography variant="caption" sx={{ fontWeight: 600, color: theme.palette.warning.main }}>
                        USD {formatNumber(group.totalUSD, { abbreviate: false })}
                      </Typography>
                    )}
                  </Box>

                  <Card elevation={0} sx={{ borderRadius: 3, border: `1px solid ${theme.palette.divider}`, overflow: 'hidden' }}>
                    <Stack divider={<Divider />}>
                      {group.items.map((tx, ti) => {
                        const id = `${gi}-${ti}`;
                        const isExpanded = expandedTx === id;
                        const color = getCategoryColor(tx.category || 'default', theme, 'expenses');

                        return (
                          <Box
                            key={id}
                            onClick={() => setExpandedTx(isExpanded ? null : id)}
                            sx={{
                              cursor: 'pointer',
                              p: 1.5,
                              '&:hover': { bgcolor: alpha(theme.palette.text.primary, 0.06) },
                            }}
                          >
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                              <Avatar sx={{ bgcolor: alpha(color, 0.15), color, width: 40, height: 40 }}>
                                {getCategoryIcon(tx.category || 'default')}
                              </Avatar>
                              <Box sx={{ flex: 1, minWidth: 0 }}>
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
                                  <Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>
                                    {tx.description || '(sin descripción)'}
                                  </Typography>
                                  {tx.installments && tx.installments > 1 && (
                                    <Chip
                                      label={`${tx.currentInstallment}/${tx.installments}`}
                                      size="small"
                                      sx={{
                                        height: 22,
                                        fontWeight: 700,
                                        flexShrink: 0,
                                        bgcolor: alpha(theme.palette.warning.main, 0.12),
                                        color: theme.palette.warning.main,
                                      }}
                                    />
                                  )}
                                </Box>
                                <Typography variant="caption" color="text.secondary" noWrap sx={{ mt: 0.25 }}>
                                  {showCardName && tx._cardName ? `${tx._cardName} · ` : ''}
                                  {tx.category || 'Sin categoría'}
                                  {tx.subcategory && ` · ${tx.subcategory}`}
                                </Typography>
                              </Box>
                              <Typography variant="body2" sx={{ fontWeight: 700, color: tx.currency === 'USD' ? theme.palette.warning.main : theme.palette.error.main, whiteSpace: 'nowrap' }}>
                                {tx.currency === 'USD' ? `USD ${formatNumber(tx.amountUSD || 0, { abbreviate: false })}` : `$ ${formatNumber(tx.amount || 0)}`}
                              </Typography>
                            </Box>

                            <Collapse in={isExpanded} timeout={200} unmountOnExit>
                              <Box
                                sx={{
                                  mt: 1.5,
                                  pt: 1.5,
                                  borderTop: `1px solid ${theme.palette.divider}`,
                                  display: 'flex',
                                  flexDirection: 'column',
                                  gap: 0.5,
                                }}
                              >
                                {tx.description && tx.description.length > 0 && (
                                  <Typography variant="body2" sx={{ color: 'text.primary' }}>
                                    {tx.description}
                                  </Typography>
                                )}
                                <Typography variant="caption" color="text.secondary">
                                  {fullDateLabel(parseFechaFlexible(tx.date))}
                                </Typography>
                                <Typography variant="caption" color="text.secondary">
                                  Pago con tarjeta{tx.currency === 'USD' ? ` · USD ${formatNumber(tx.amountUSD || 0, { abbreviate: false })}` : ''}
                                </Typography>
                              </Box>
                            </Collapse>
                          </Box>
                        );
                      })}
                    </Stack>
                  </Card>
                </Box>
              </AnimatedItem>
            ))}
          </Stack>
        </AnimatedGroup>
      )}
    </Box>
  );
};

export default CardTransactionsList;
