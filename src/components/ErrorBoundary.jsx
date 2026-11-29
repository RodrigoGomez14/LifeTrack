import React from 'react';

/**
 * Red de seguridad para errores de render. Sin esto, cualquier excepción en
 * una página deja la app en blanco. El fallback es deliberadamente simple y
 * sin dependencias de MUI para poder renderizar incluso si el tema falla.
 */
class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    // En producción esto se puede enviar a un servicio de errores.
    // eslint-disable-next-line no-console
    console.error('[LifeTrack] Error de render:', error, info?.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;

    return (
      <div
        role="alert"
        style={{
          minHeight: '100vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 16,
          padding: 24,
          textAlign: 'center',
          background: '#050c15',
          color: '#e8eef6',
          fontFamily: 'system-ui, -apple-system, sans-serif',
        }}
      >
        <h1 style={{ margin: 0, fontSize: 24 }}>Algo salió mal</h1>
        <p style={{ margin: 0, maxWidth: 420, color: '#9fb0c3', fontSize: 14 }}>
          La app encontró un error inesperado. Podés recargar para volver a intentar;
          tus datos guardados no se modificaron.
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          style={{
            border: 0,
            borderRadius: 999,
            padding: '12px 22px',
            background: '#3f8cff',
            color: '#fff',
            fontWeight: 700,
            fontSize: 14,
            cursor: 'pointer',
          }}
        >
          Recargar
        </button>
      </div>
    );
  }
}

export default ErrorBoundary;
