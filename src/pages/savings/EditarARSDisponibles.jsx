import React from 'react';
import { useNavigate } from 'react-router-dom';
import { paths } from '../../navigation/paths';
import EditAvailableArsWizard from '../../components/savings/EditAvailableArsWizard';

const EditarARSDisponibles = () => {
  const navigate = useNavigate();

  return (
    <EditAvailableArsWizard
      onClose={() => navigate(paths.savings)}
      onSuccess={() => navigate(paths.savings)}
    />
  );
};

export default EditarARSDisponibles;
