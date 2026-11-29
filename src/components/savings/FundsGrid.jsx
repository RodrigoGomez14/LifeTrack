import React, { useEffect, useRef, useState } from 'react';
import {
  Card,
  Avatar,
  Button,
  Typography,
  alpha,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import AddIcon from '@mui/icons-material/Add';
import SavingsIcon from '@mui/icons-material/Savings';
import { AnimatedGroup, AnimatedItem, DashedAddCard } from '../../design-system';
import { useIsDesktop } from '../../hooks/useIsDesktop';
import { findClosestInDirection } from '../../utils/keyboard';
import FundCard from './FundCard';

const ARROW_DIRECTIONS = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'up',
  ArrowDown: 'down',
};

const FundsGrid = ({
  funds,
  color,
  grid = false,
  onOpen,
  onAdd,
  onWithdraw,
  onMenu,
  onCreate,
  initialFocusFundId = null,
}) => {
  const theme = useTheme();
  const isDesktop = useIsDesktop();
  const groupRef = useRef(null);
  const initialFocusDoneRef = useRef(false);
  const [focusedFundId, setFocusedFundId] = useState(null);

  const hasInitialFund = funds.some((fund) => fund.id === initialFocusFundId);
  const focusTargetId = hasInitialFund ? initialFocusFundId : (funds[0]?.id || null);

  // Foco por teclado: al entrar en desktop arranca en el fondo de origen (o el
  // primero). Las flechas mueven el foco en 2D y Enter abre el fondo enfocado.
  useEffect(() => {
    if (!isDesktop || initialFocusDoneRef.current || !focusTargetId) return undefined;

    const focusInitialFund = () => {
      if (initialFocusDoneRef.current) return;
      const active = document.activeElement;
      // Si el usuario ya enfocó otro control no le robamos el foco. El ítem del
      // Drawer sí se puede pisar: al llegar con el atajo Tab el foco queda ahí.
      const focusInDrawer = active?.closest?.('[data-drawer-module]');
      if (active && active !== document.body && !focusInDrawer) {
        initialFocusDoneRef.current = true;
        return;
      }
      const target = Array.from(groupRef.current?.querySelectorAll('[data-fund-card]') || [])
        .find((el) => el.dataset.fundCard === focusTargetId);
      if (!target) return;
      initialFocusDoneRef.current = true;
      setFocusedFundId(focusTargetId);
      target.focus();
    };

    // El Layout enfoca el ítem del Drawer en un efecto que corre después de
    // los efectos de la página (React ejecuta primero los de los hijos). Se
    // espera un frame para que ese foco ya esté aplicado y recién ahí se mueve
    // al primer fondo; si no, el Drawer pisa el autofoco.
    const frame = window.requestAnimationFrame(focusInitialFund);
    return () => window.cancelAnimationFrame(frame);
  }, [focusTargetId, isDesktop]);

  const handleKeyDown = (event) => {
    if (event.defaultPrevented) return;
    const direction = ARROW_DIRECTIONS[event.key];
    if (!direction) return;
    if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    const current = event.target?.closest?.('[data-fund-card]');
    if (!current) return;

    const items = Array.from(event.currentTarget.querySelectorAll('[data-fund-card]'));
    const next = findClosestInDirection(items, current, direction);
    if (!next) return;

    event.preventDefault();
    setFocusedFundId(next.dataset.fundCard);
    next.focus();
  };

  const handleBlur = (event) => {
    if (event.currentTarget.contains(event.relatedTarget)) return;
    setFocusedFundId(null);
  };

  return (
    <AnimatedGroup
      ref={groupRef}
      onKeyDown={handleKeyDown}
      onBlur={handleBlur}
      onPointerDownCapture={() => setFocusedFundId(null)}
      sx={{
        display: 'grid',
        gridTemplateColumns: grid ? 'repeat(2, 1fr)' : '1fr',
        gap: 1.5,
      }}
    >
      {funds.length === 0 ? (
        <AnimatedItem sx={{ gridColumn: '1 / -1' }}>
          <Card elevation={0} sx={{ borderRadius: 3, p: 4, textAlign: 'center', border: `1px dashed ${theme.palette.divider}` }}>
            <Avatar sx={{ bgcolor: alpha(theme.palette.primary.main, 0.1), color: 'primary.main', width: 56, height: 56, mx: 'auto', mb: 1.5 }}>
              <SavingsIcon fontSize="medium" />
            </Avatar>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              No tenés fondos de ahorro
            </Typography>
            <Button
              variant="contained"
              startIcon={<AddIcon />}
              onClick={onCreate}
              sx={{ borderRadius: 999, textTransform: 'none', fontWeight: 600 }}
            >
              Crear primer fondo
            </Button>
          </Card>
        </AnimatedItem>
      ) : (
        <>
          {funds.map((fund) => (
            <AnimatedItem key={fund.id}>
              <FundCard
                fund={fund}
                color={color}
                keyboardFocused={focusedFundId === fund.id}
                onOpen={() => onOpen(fund.id)}
                onAdd={() => onAdd(fund.id)}
                onWithdraw={() => onWithdraw(fund.id)}
                onMenu={(e) => onMenu(e, fund.id)}
              />
            </AnimatedItem>
          ))}

          <AnimatedItem sx={{ gridColumn: '1 / -1' }}>
            <DashedAddCard
              label="Crear fondo"
              desc="Sumá un nuevo objetivo de ahorro"
              onClick={onCreate}
            />
          </AnimatedItem>
        </>
      )}
    </AnimatedGroup>
  );
};

export default FundsGrid;
