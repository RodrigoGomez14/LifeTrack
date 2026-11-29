import React from 'react';
import {
  Box,
  Typography,
  Card,
  Avatar,
  Collapse,
  alpha,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward';
import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import ExpandLessIcon from '@mui/icons-material/ExpandLess';
import { motion } from 'framer-motion';
import { useRouteSkipEnter } from '../../design-system/AnimatedCard';
import { formatARS, formatUSD, labelFromDate } from './exchangesHelpers';

const ExchangesTransactionsList = ({
  dateGroups,
  expandedTxIdx,
  setExpandedTxIdx,
  embedded = false,
}) => {
  const theme = useTheme();
  // Señal de la ruta, no el `skipEnter` del panel: queremos animar la primera
  // entrada de la página, pero no los grupos nuevos al asentar un mes del
  // carrusel (REPLACE).
  const skipEnter = useRouteSkipEnter();

  if (!dateGroups || dateGroups.length === 0) return null;

  return (
    <Box sx={{ px: embedded ? 0 : 2 }}>
      <Box sx={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', mb: 1.5, px: 0.5 }}>
        <Typography variant="caption" sx={{ fontWeight: 700, letterSpacing: 1, color: 'text.secondary' }}>
          MOVIMIENTOS
        </Typography>
      </Box>

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {dateGroups.map((group) => {
          const groupNetUSD = group.transactions.reduce((sum, tx) => {
            const usd = tx.amountUSD || 0;
            return tx.operationType === 'Compra' ? sum + usd : sum - usd;
          }, 0);

          return (
            <motion.div
              key={group.date}
              initial={skipEnter ? false : { opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18, ease: 'easeOut' }}
            >
              <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1, mb: 1, px: 0.5 }}>
                <Typography variant="body2" sx={{ fontWeight: 700, color: 'text.secondary' }}>
                  {labelFromDate(group.date)}
                </Typography>
                <Typography
                  variant="caption"
                  sx={{ fontWeight: 600, color: groupNetUSD >= 0 ? 'info.main' : 'warning.main' }}
                >
                  {formatUSD(Math.abs(groupNetUSD))}
                </Typography>
              </Box>

              <Card elevation={0} sx={{ borderRadius: 3, border: `1px solid ${theme.palette.divider}`, overflow: 'hidden' }}>
                  {group.transactions.map((tx) => {
                    const isCompra = tx.operationType === 'Compra';
                    const txColor = isCompra ? theme.palette.info.main : theme.palette.warning.main;
                    const IconComp = isCompra ? ArrowUpwardIcon : ArrowDownwardIcon;
                    const txId = `${tx.date}-${tx.amountARS}-${tx.amountUSD}`;
                    const isExpanded = expandedTxIdx === txId;

                    return (
                      <Box key={txId}>
                        <Box
                          onClick={() => setExpandedTxIdx(isExpanded ? null : txId)}
                          sx={{ cursor: 'pointer', p: 1.5, '&:hover': { bgcolor: alpha(theme.palette.action.hover, 0.4) } }}
                        >
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                            <Avatar sx={{ width: 40, height: 40, bgcolor: alpha(txColor, 0.15), color: txColor }}>
                              <IconComp fontSize="small" />
                            </Avatar>
                            <Box sx={{ flex: 1, minWidth: 0 }}>
                              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                <Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>
                                  {isCompra ? 'Comprá USD' : 'Vendiste USD'}
                                </Typography>
                                {isExpanded
                                  ? <ExpandLessIcon sx={{ fontSize: 16, color: 'text.disabled', flexShrink: 0 }} />
                                  : <ExpandMoreIcon sx={{ fontSize: 16, color: 'text.disabled', flexShrink: 0 }} />}
                              </Box>
                              <Typography variant="caption" color="text.secondary" noWrap>
                                TC {formatARS(tx.rate || tx.valorUSD || 1)}
                              </Typography>
                            </Box>
                            <Box sx={{ textAlign: 'right', flexShrink: 0 }}>
                              <Typography
                                variant="body2"
                                sx={{ fontWeight: 700, color: isCompra ? theme.palette.info.main : theme.palette.warning.main, whiteSpace: 'nowrap' }}
                              >
                                {formatUSD(tx.amountUSD || 0)}
                              </Typography>
                              <Typography
                                variant="caption"
                                sx={{ display: 'block', color: isCompra ? theme.palette.warning.main : theme.palette.info.main }}
                              >
                                {formatARS(tx.amountARS || tx.amount || 0)}
                              </Typography>
                            </Box>
                          </Box>
                        </Box>

                        <Collapse in={isExpanded} timeout={200} unmountOnExit>
                          <Box sx={{ mt: 1.5, pt: 1.5, mx: 1.5, borderTop: `1px solid ${theme.palette.divider}`, display: 'flex', flexDirection: 'column', gap: 0.5, pb: 1.5 }}>
                            <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                              <Typography variant="caption" color="text.secondary">Operación</Typography>
                              <Typography variant="caption" sx={{ fontWeight: 600, color: txColor }}>{isCompra ? 'Comprá USD' : 'Vendiste USD'}</Typography>
                            </Box>
                            <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                              <Typography variant="caption" color="text.secondary">Tasa</Typography>
                              <Typography variant="caption" sx={{ fontWeight: 500 }}>{formatARS(tx.rate || tx.valorUSD || 1)}</Typography>
                            </Box>
                            <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                              <Typography variant="caption" color="text.secondary">USD</Typography>
                              <Typography variant="caption" sx={{ fontWeight: 600, color: isCompra ? theme.palette.info.main : theme.palette.warning.main }}>{formatUSD(tx.amountUSD || 0)}</Typography>
                            </Box>
                            <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                              <Typography variant="caption" color="text.secondary">ARS</Typography>
                              <Typography variant="caption" sx={{ fontWeight: 600, color: isCompra ? theme.palette.warning.main : theme.palette.info.main }}>{formatARS(tx.amountARS || tx.amount || 0)}</Typography>
                            </Box>
                          </Box>
                        </Collapse>
                      </Box>
                    );
                  })}
                </Card>
            </motion.div>
          );
        })}
      </Box>
    </Box>
  );
};

export default ExchangesTransactionsList;
