import React, { useMemo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { paths, withQuery } from '../../navigation/paths';
import { useUserDataSlices } from '../../hooks/useUserDataSlices';
import TarjetasPaymentWizard from '../../components/finances/TarjetasPaymentWizard';

const PagarTarjeta = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const userData = useUserDataSlices('creditCards');

  const params = new URLSearchParams(location.search);
  const selectedYear = parseInt(params.get('anio')) || new Date().getFullYear();
  const selectedMonth = parseInt(params.get('mes')) || new Date().getMonth() + 1;

  // El pago siempre incluye todas las tarjetas: no hay selección previa.
  const cards = useMemo(() => {
    if (!userData?.creditCards) return [];
    return Object.keys(userData.creditCards)
      .filter((k) => k !== 'transactions')
      .map((id) => ({ id, ...userData.creditCards[id] }));
  }, [userData]);

  return (
    <TarjetasPaymentWizard
      cards={cards}
      selectedYear={selectedYear}
      selectedMonth={selectedMonth}
      onClose={() => navigate(withQuery(paths.cards, { mes: selectedMonth, anio: selectedYear }))}
    />
  );
};

export default PagarTarjeta;
