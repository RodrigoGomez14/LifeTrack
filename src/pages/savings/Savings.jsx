import React, { useState, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { paths } from '../../navigation/paths';
import {
  Menu, MenuItem, IconButton, alpha,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import AccountBalanceIcon from '@mui/icons-material/AccountBalance';
import AttachMoneyIcon from '@mui/icons-material/AttachMoney';
import MonetizationOnIcon from '@mui/icons-material/MonetizationOn';
import EditIcon from '@mui/icons-material/Edit';
import Layout from '../../components/layout/Layout';
import { useUserDataSlices } from '../../hooks/useUserDataSlices';
import { formatAmount } from '../../utils';
import { removeFund } from '../../services/savings';
import { AnimatedGroup, AnimatedItem, PageContainer, StatTile } from '../../design-system';
import FundsGrid from '../../components/savings/FundsGrid';
import SavingsDesktop from '../../components/savings/SavingsDesktop';
import { useIsDesktop } from '../../hooks/useIsDesktop';

const Savings = () => {
  const theme = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const isDesktop = useIsDesktop();
  const userData = useUserDataSlices('savings', 'savingsFunds');

  const [menuAnchor, setMenuAnchor] = useState(null);
  const [menuFundId, setMenuFundId] = useState(null);

  const savingsARS = userData?.savings?.amountARS || 0;
  const savingsUSD = userData?.savings?.amountUSD || 0;

  const funds = useMemo(() =>
    Object.entries(userData?.savingsFunds || {}).map(([id, f]) => ({ id, ...f }))
  , [userData]);

  const totalFunds = funds.reduce((sum, f) => sum + (f.balance || 0), 0);

  const openMenu = (e, fundId) => { setMenuAnchor(e.currentTarget); setMenuFundId(fundId); };
  const openEdit = () => { setMenuAnchor(null); if (menuFundId) navigate(paths.fundEdit(menuFundId)); };
  const handleDelete = () => {
    const fund = funds.find((f) => f.id === menuFundId);
    setMenuAnchor(null);
    if (!fund) return;

    // El saldo del fondo ya salió de savings al depositar. Si se borra el
    // fondo con saldo, esa plata desaparece: primero hay que retirarla.
    if ((fund.balance || 0) > 0) {
      window.alert(
        `El fondo tiene ${formatAmount(fund.balance)}. Retirá el saldo antes de eliminarlo.`
      );
      return;
    }

    if (!window.confirm('¿Eliminar este fondo permanentemente?')) return;
    removeFund(fund.id).catch(() => {
      window.alert('No se pudo eliminar el fondo. Reintentá.');
    });
  };

  const fundColor = theme.palette.secondary.main;

  const handlers = {
    onOpen: (id) => navigate(paths.fund(id), {
      state: {
        from: `${location.pathname}${location.search}`,
        focusFundId: id,
      },
    }),
    onAdd: (id) => navigate(paths.fundAdd(id)),
    onWithdraw: (id) => navigate(paths.fundWithdraw(id)),
    onMenu: openMenu,
    onCreate: () => navigate(paths.savingsNew),
    onEditARS: () => navigate(paths.savingsAdjust),
  };

  return (
    <Layout>
      {isDesktop ? (
        <SavingsDesktop
          funds={funds}
          savingsARS={savingsARS}
          savingsUSD={savingsUSD}
          totalFunds={totalFunds}
          initialFocusFundId={location.state?.focusFundId}
          {...handlers}
        />
      ) : (
        <PageContainer sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {/* Summary cards: el saldo en ARS manda; USD y cantidad de fondos acompañan. */}
          <AnimatedGroup sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 1.25 }}>
            <AnimatedItem sx={{ gridColumn: '1 / -1' }}>
              <StatTile
                hero
                icon={<AttachMoneyIcon />}
                label="Ahorros en pesos"
                value={formatAmount(savingsARS)}
                sub={savingsUSD > 0 ? `USD ${savingsUSD.toLocaleString('es-AR')} en dólares` : 'Sin saldo en dólares'}
                color="info"
                headerAction={(
                  <IconButton
                    size="small"
                    aria-label="Editar ARS disponibles"
                    onClick={(event) => {
                      event.stopPropagation();
                      handlers.onEditARS();
                    }}
                    sx={{
                      width: 32,
                      height: 32,
                      color: 'text.secondary',
                      '&:hover': {
                        color: 'info.main',
                        bgcolor: alpha(theme.palette.info.main, 0.08),
                      },
                    }}
                  >
                    <EditIcon sx={{ fontSize: 16 }} />
                  </IconButton>
                )}
              />
            </AnimatedItem>
            <AnimatedItem>
              <StatTile
                icon={<MonetizationOnIcon />}
                label="Dólares"
                value={`USD ${(savingsUSD || 0).toLocaleString('es-AR', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`}
                color="primary"
              />
            </AnimatedItem>
            <AnimatedItem>
              <StatTile
                icon={<AccountBalanceIcon />}
                label="Fondos"
                value={formatAmount(totalFunds)}
                sub={`${funds.length} fondo${funds.length === 1 ? '' : 's'} activo${funds.length === 1 ? '' : 's'}`}
                color="secondary"
              />
            </AnimatedItem>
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
