import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box, Typography, Menu, MenuItem, alpha,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import AccountBalanceIcon from '@mui/icons-material/AccountBalance';
import AttachMoneyIcon from '@mui/icons-material/AttachMoney';
import MonetizationOnIcon from '@mui/icons-material/MonetizationOn';
import Layout from '../../components/layout/Layout';
import { useStore } from '../../store';
import { formatAmount } from '../../utils';
import { removeFund } from '../../services/savings';
import { AnimatedGroup, AnimatedItem, PageContainer } from '../../design-system';
import FundsGrid from '../../components/savings/FundsGrid';
import SavingsDesktop from '../../components/savings/SavingsDesktop';
import { useIsDesktop } from '../../hooks/useIsDesktop';

const SUMMARY = [
  { label: 'ARS', value: (s) => formatAmount(s.savingsARS), icon: AttachMoneyIcon, color: (t) => t.palette.info.main },
  { label: 'USD', value: (s) => `USD ${(s.savingsUSD || 0).toLocaleString('es-AR', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`, icon: MonetizationOnIcon, color: (t) => t.palette.primary.main },
  { label: 'Fondos', value: (s) => formatAmount(s.totalFunds), icon: AccountBalanceIcon, color: (t) => t.palette.secondary.main },
];

const Savings = () => {
  const theme = useTheme();
  const navigate = useNavigate();
  const isDesktop = useIsDesktop();
  const { userData } = useStore();

  const [menuAnchor, setMenuAnchor] = useState(null);
  const [menuFundId, setMenuFundId] = useState(null);

  const savingsARS = userData?.savings?.amountARS || 0;
  const savingsUSD = userData?.savings?.amountUSD || 0;

  const funds = useMemo(() =>
    Object.entries(userData?.savingsFunds || {}).map(([id, f]) => ({ id, ...f }))
  , [userData]);

  const totalFunds = funds.reduce((sum, f) => sum + (f.balance || 0), 0);
  const snapshot = { savingsARS, savingsUSD, totalFunds };

  const openMenu = (e, fundId) => { setMenuAnchor(e.currentTarget); setMenuFundId(fundId); };
  const openEdit = () => { setMenuAnchor(null); if (menuFundId) navigate(`/editarFondo/${menuFundId}`); };
  const handleDelete = () => {
    setMenuAnchor(null);
    if (!window.confirm('¿Eliminar este fondo permanentemente?')) return;
    removeFund(menuFundId);
  };

  const fundColor = theme.palette.secondary.main;

  const handlers = {
    onOpen: (id) => navigate(`/HistorialFondo/${id}`),
    onAdd: (id) => navigate(`/agregarFondos/${id}`),
    onWithdraw: (id) => navigate(`/retirarFondos/${id}`),
    onMenu: openMenu,
    onCreate: () => navigate('/nuevoFondo'),
  };

  return (
    <Layout title="Ahorros">
      {isDesktop ? (
        <SavingsDesktop
          funds={funds}
          savingsARS={savingsARS}
          savingsUSD={savingsUSD}
          totalFunds={totalFunds}
          {...handlers}
        />
      ) : (
        <PageContainer sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {/* Summary cards */}
          <AnimatedGroup sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 1.5 }}>
            {SUMMARY.map((item) => {
              const c = item.color(theme);
              return (
                <AnimatedItem key={item.label}>
                  <Box sx={{
                    borderRadius: 2, border: `1px solid ${alpha(c, 0.25)}`,
                    bgcolor: alpha(c, 0.06), display: 'flex', flexDirection: 'column', alignItems: 'center', py: 2,
                  }}>
                    <item.icon sx={{ fontSize: 20, color: c, mb: 0.5 }} />
                    <Typography variant="caption" sx={{ fontWeight: 600, letterSpacing: 0.5, color: 'text.secondary' }}>{item.label}</Typography>
                    <Typography variant="h6" sx={{ fontWeight: 800, mt: 0.5, color: c }}>{item.value(snapshot)}</Typography>
                  </Box>
                </AnimatedItem>
              );
            })}
          </AnimatedGroup>

          <FundsGrid
            funds={funds}
            color={fundColor}
            {...handlers}
          />
        </PageContainer>
      )}

      <Menu anchorEl={menuAnchor} open={Boolean(menuAnchor)} onClose={() => setMenuAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}>
        <MenuItem onClick={openEdit}>Editar fondo</MenuItem>
        <MenuItem onClick={handleDelete} sx={{ color: theme.palette.error.main }}>Eliminar fondo</MenuItem>
      </Menu>
    </Layout>
  );
};

export default Savings;
