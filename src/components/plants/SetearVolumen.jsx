import React, { useState } from "react";
import {
  Box,
  Typography,
  IconButton,
  Button,
  Snackbar,
  Alert,
  alpha,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";
import CloseIcon from "@mui/icons-material/Close";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import BackspaceIcon from "@mui/icons-material/BackspaceOutlined";
import WizardProgressDots from "./WizardProgressDots";
import WizardFooter from "./WizardFooter";
import WizardShell from "../shared/WizardShell";
import { useNumericKeypad } from "../../hooks/useNumericKeypad";
import {
  AnimatedGroup,
  AnimatedItem,
  AnimatedSuccess,
  ReviewHeader,
  ReviewSection,
  ReviewStat,
} from "../../design-system";

const STEPS = 2;
const KEYPAD = ["1", "2", "3", "4", "5", "6", "7", "8", "9", ",", "0", "backspace"];

// Litros con coma decimal y sin ceros de más (20.00 → "20", 20.50 → "20,5").
const formatLiters = (value) => {
  const n = Math.round((Number(value) || 0) * 100) / 100;
  return String(n).replace(".", ",");
};

// Wizard para cargar el volumen del balde central de un ambiente RDWC.
// Solo se puede abrir con el ambiente vacío y el switch RDWC activo
// (lo controla Ambientes).
const SetearVolumen = ({ ambiente, onClose, onSave }) => {
  const theme = useTheme();
  const COLOR = theme.palette.primary.main;

  const [step, setStep] = useState(0);
  const [raw, setRaw] = useState(() => {
    const current = Number(ambiente?.centralVolume) || 0;
    return current > 0 ? String(current).replace(".", ",") : "";
  });
  const [submitting, setSubmitting] = useState(false);
  const [saved, setSaved] = useState(null);
  const [snack, setSnack] = useState("");

  const liters = parseFloat(String(raw).replace(",", ".")) || 0;
  const canSave = liters > 0;

  const { handleKeyPress } = useNumericKeypad({
    value: raw,
    onChange: setRaw,
    active: step === 0,
  });

  const handleSubmit = async () => {
    if (!canSave || !ambiente) return;
    setSubmitting(true);
    try {
      await onSave(ambiente, liters);
      setSaved(liters);
    } catch {
      setSnack("Error al guardar");
    }
    setSubmitting(false);
  };

  const renderSuccess = () => (
    <AnimatedSuccess color={COLOR} title="¡Vol. RDWC seteado!">
      <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>
        Ambiente {ambiente?.number}
      </Typography>
      <Typography variant="h3" sx={{ fontWeight: 800, color: COLOR, mb: 3 }}>
        {formatLiters(saved)} L
      </Typography>
      <Button
        fullWidth
        variant="contained"
        size="large"
        onClick={onClose}
        sx={{
          maxWidth: 320,
          bgcolor: COLOR,
          color: "white",
          borderRadius: 999,
          py: 1.5,
          fontWeight: 600,
          textTransform: "none",
          "&:hover": { bgcolor: alpha(COLOR, 0.85) },
        }}
      >
        Listo
      </Button>
    </AnimatedSuccess>
  );

  return (
    <WizardShell busy={submitting}
      bare
      onBack={!saved && step > 0 ? () => setStep(0) : undefined}
      onClose={onClose}
      onEnter={saved ? undefined : () => {
        if (!canSave) return;
        if (step === 0) setStep(1);
        else handleSubmit();
      }}
    >
      {saved !== null ? (
        renderSuccess()
      ) : (
        <>
          <Box sx={{ display: "flex", alignItems: "center", px: 2, py: 1.5, borderBottom: `1px solid ${theme.palette.divider}` }}>
            {step > 0 ? (
              <IconButton onClick={() => setStep(0)} size="small">
                <ArrowBackIcon />
              </IconButton>
            ) : (
              <Box sx={{ width: 36 }} />
            )}
            <Typography variant="body2" sx={{ fontWeight: 600, flex: 1, textAlign: "center" }}>
              Vol. RDWC
            </Typography>
            <IconButton onClick={onClose} size="small" sx={{ color: "text.secondary" }}>
              <CloseIcon />
            </IconButton>
          </Box>

          <WizardProgressDots total={STEPS} current={step} color={COLOR} />

          <Box sx={{ flex: 1, overflow: "auto", display: "flex", flexDirection: "column" }}>
            {step === 0 && (
              <AnimatedGroup sx={{ flex: 1, display: "flex", flexDirection: "column", gap: 2 }}>
                <AnimatedItem sx={{ flex: 1, display: "flex" }}>
                  <Box sx={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", px: 3 }}>
                    <Typography variant="caption" sx={{ fontWeight: 700, letterSpacing: 1, color: "text.secondary", textAlign: "center" }}>
                      VOLUMEN DEL BALDE CENTRAL
                    </Typography>
                    <Typography variant="h2" sx={{ fontWeight: 800, color: COLOR, mt: 1, mb: 0.5, fontSize: { xs: "3rem", sm: "4.5rem" }, textAlign: "center" }}>
                      {raw || "0"}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      litros
                    </Typography>
                    <Typography variant="caption" color="text.disabled" sx={{ mt: 0.5 }}>
                      Ambiente {ambiente?.number}
                    </Typography>
                  </Box>
                </AnimatedItem>

                <AnimatedItem>
                  <Box sx={{ px: 3, pb: 2 }}>
                    <Box sx={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 1 }}>
                      {KEYPAD.map((key) => (
                        <Button
                          key={key}
                          fullWidth
                          onClick={() => handleKeyPress(key)}
                          sx={{
                            py: 2,
                            fontSize: "1.5rem",
                            color: "text.primary",
                            fontWeight: 500,
                            "&:hover": { bgcolor: alpha(theme.palette.action.hover, 0.4) },
                          }}
                        >
                          {key === "backspace" ? <BackspaceIcon /> : key}
                        </Button>
                      ))}
                    </Box>
                  </Box>
                </AnimatedItem>
              </AnimatedGroup>
            )}

            {step === 1 && (
              <AnimatedGroup sx={{ display: "flex", flexDirection: "column", gap: 2.5, px: 3, pt: 2 }}>
                <AnimatedItem>
                  <ReviewHeader title="Confirmar" />
                </AnimatedItem>

                <AnimatedItem>
                  <ReviewSection label="AMBIENTE">
                    <ReviewStat
                      label="Ambiente"
                      value={ambiente?.number ? `Ambiente ${ambiente.number}` : "—"}
                      color={COLOR}
                    />
                  </ReviewSection>
                </AnimatedItem>

                <AnimatedItem>
                  <ReviewSection label="BALDE CENTRAL">
                    <ReviewStat
                      label="Volumen"
                      value={`${formatLiters(liters)} L`}
                      color={COLOR}
                      hero
                    />
                  </ReviewSection>
                </AnimatedItem>

                <AnimatedItem>
                  <Typography variant="caption" color="text.secondary" sx={{ display: "block", textAlign: "center" }}>
                    Se usa en el sistema de 3 L: 4 satélites × 3 L + balde central.
                  </Typography>
                </AnimatedItem>
              </AnimatedGroup>
            )}
          </Box>

          {step === 0 ? (
            <WizardFooter
              label="Siguiente →"
              disabled={!canSave}
              onClick={() => setStep(1)}
              color={COLOR}
            />
          ) : (
            <WizardFooter
              label="Guardar volumen"
              disabled={!canSave}
              onClick={handleSubmit}
              loading={submitting}
              color={COLOR}
            />
          )}

          <Snackbar
            open={!!snack}
            autoHideDuration={3000}
            onClose={() => setSnack("")}
            anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
          >
            <Alert severity="error" variant="filled" onClose={() => setSnack("")} sx={{ borderRadius: 2 }}>
              {snack}
            </Alert>
          </Snackbar>
        </>
      )}
    </WizardShell>
  );
};

export default SetearVolumen;
