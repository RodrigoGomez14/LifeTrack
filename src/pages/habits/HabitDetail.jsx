import React from 'react';
import Layout from '../../components/layout/Layout';
import HabitDetail from '../../components/habits/HabitDetail';
import { Typography, Button } from '@mui/material';
import { useParams, useNavigate } from 'react-router-dom';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import { PageContainer } from '../../design-system';

const HabitDetailPage = () => {
  const { habitId } = useParams();
  const navigate = useNavigate();

  const handleBack = () => navigate('/Habitos');

  // Si no se especificó un ID de hábito en la URL
  if (!habitId) {
    return (
      <Layout title="Detalle del Hábito" showBack onBack={handleBack}>
        <PageContainer sx={{ py: 8, textAlign: 'center' }}>
          <Typography variant="h6" fontWeight={700} gutterBottom>
            Hábito no encontrado
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
            No se especificó un ID de hábito.
          </Typography>
          <Button
            variant="contained"
            startIcon={<ArrowBackIcon />}
            onClick={handleBack}
            sx={{ borderRadius: 999, textTransform: 'none', fontWeight: 600 }}
          >
            Volver a Hábitos
          </Button>
        </PageContainer>
      </Layout>
    );
  }

  return (
    <Layout title="Detalle del Hábito" showBack onBack={handleBack}>
      <PageContainer>
        <HabitDetail habitId={habitId} />
      </PageContainer>
    </Layout>
  );
};

export default HabitDetailPage;
