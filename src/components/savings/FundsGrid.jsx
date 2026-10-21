import React from 'react';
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
import FundCard from './FundCard';

const FundsGrid = ({
  funds,
  color,
  grid = false,
  onOpen,
  onAdd,
  onWithdraw,
  onMenu,
  onCreate,
}) => {
  const theme = useTheme();

  return (
    <AnimatedGroup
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
