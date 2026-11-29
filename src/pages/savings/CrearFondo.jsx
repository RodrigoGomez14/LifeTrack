import React from 'react';
import { useNavigate } from 'react-router-dom';
import { paths } from '../../navigation/paths';
import CreateFundWizard from '../../components/savings/CreateFundWizard';

const CrearFondo = () => {
  const navigate = useNavigate();

  return (
    <CreateFundWizard
      onClose={() => navigate(paths.savings)}
      onSuccess={() => navigate(paths.savings)}
    />
  );
};

export default CrearFondo;
