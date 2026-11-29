import React from 'react';
import {
  Box,
  Card,
  Avatar,
  Typography,
  alpha,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import TrendingDownIcon from '@mui/icons-material/TrendingDown';
import { AnimatedGroup, AnimatedItem } from '../../design-system';
import { formatFundAmount } from './savingsHelpers';

const MONTH_NAMES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

const FundTransactionsList = ({ groupsByDate, color }) => {
  const theme = useTheme();

  if (!groupsByDate || groupsByDate.length === 0) return null;

  return (
    <Box>
      <Typography variant="caption" sx={{ fontWeight: 700, letterSpacing: 1, color: 'text.secondary', mb: 1.5, display: 'block', px: 0.5 }}>
        MOVIMIENTOS
      </Typography>

      <AnimatedGroup sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        {groupsByDate.map((group) => {
          const d = group.date;
          const isToday = d.toDateString() === new Date().toDateString();
          const isYesterday = d.toDateString() === new Date(Date.now() - 86400000).toDateString();
          const label = isToday ? 'Hoy' : isYesterday ? 'Ayer' : `${d.getDate()} ${MONTH_NAMES[d.getMonth()].substring(0, 3).toLowerCase()}`;

          return (
            <AnimatedItem key={d.getTime()} offsetY={4} duration={0.18}>
              <Box>
                <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1, mb: 1, px: 0.5 }}>
                  <Typography variant="body2" sx={{ fontWeight: 700, color: 'text.secondary' }}>{label}</Typography>
                </Box>
                <Card elevation={0} sx={{ borderRadius: 3, border: `1px solid ${theme.palette.divider}`, overflow: 'hidden' }}>
                  <Box>
                    {group.items.map((tx, ti) => {
                      const isDeposit = tx.type === 'deposit';
                      const txColor = isDeposit ? theme.palette.success.main : theme.palette.error.main;
                      const IconComp = isDeposit ? TrendingUpIcon : TrendingDownIcon;
                      return (
                        <Box key={tx.id || ti} sx={{ display: 'flex', alignItems: 'center', gap: 1.5, p: 1.5, borderTop: ti > 0 ? `1px solid ${alpha(color, 0.1)}` : 'none' }}>
                          <Avatar sx={{ width: 36, height: 36, bgcolor: alpha(txColor, 0.12), color: txColor, borderRadius: 1.5 }}>
                            <IconComp sx={{ fontSize: 18 }} />
                          </Avatar>
                          <Box sx={{ flex: 1, minWidth: 0 }}>
                            <Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>
                              {tx.description || (isDeposit ? 'Depósito' : 'Retiro')}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                              {tx.date}
                              {tx.newTotal !== undefined && ` · Balance: ${formatFundAmount(tx.newTotal)}`}
                            </Typography>
                          </Box>
                          <Typography variant="body2" sx={{ fontWeight: 700, color: txColor, whiteSpace: 'nowrap' }}>
                            {formatFundAmount(tx.amount || 0)}
                          </Typography>
                        </Box>
                      );
                    })}
                  </Box>
                </Card>
              </Box>
            </AnimatedItem>
          );
        })}
      </AnimatedGroup>
    </Box>
  );
};

export default FundTransactionsList;
