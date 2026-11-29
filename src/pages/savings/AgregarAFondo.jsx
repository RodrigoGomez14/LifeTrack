import React, { useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { paths } from '../../navigation/paths';
import { Typography, Box } from '@mui/material';
import { useUserDataSlices } from '../../hooks/useUserDataSlices';
import DepositFundWizard from '../../components/savings/DepositFundWizard';

const AgregarAFondo = () => {
  const navigate = useNavigate();
  const { fundId } = useParams();
  const userData = useUserDataSlices('savingsFunds');

  const fund = useMemo(() => {
    if (!fundId || !userData?.savingsFunds?.[fundId]) return null;
    return { id: fundId, ...userData.savingsFunds[fundId] };
  }, [userData, fundId]);

  if (!fund) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', pt: 8 }}>
        <Typography color="text.secondary">Fondo no encontrado</Typography>
      </Box>
    );
  }

  return (
    <DepositFundWizard
      fund={fund}
      onClose={() => navigate(paths.savings)}
      onSuccess={() => navigate(paths.savings)}
    />
  );
};

export default AgregarAFondo;
