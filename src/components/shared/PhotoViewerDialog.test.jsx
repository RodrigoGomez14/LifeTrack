import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import PhotoViewerDialog from './PhotoViewerDialog';

const renderViewer = (props = {}) => render(
  <PhotoViewerDialog
    open
    onClose={() => {}}
    src="https://example.com/foto.jpg"
    title="Foto de prueba"
    {...props}
  />
);

describe('PhotoViewerDialog', () => {
  it('hace zoom con los botones y restablece la vista', () => {
    renderViewer();

    const zoomIn = screen.getByRole('button', { name: 'Acercar' });
    const zoomOut = screen.getByRole('button', { name: 'Alejar' });
    const reset = screen.getByRole('button', { name: 'Restablecer zoom' });

    expect(reset).toBeDisabled();
    expect(zoomOut).toBeDisabled();

    fireEvent.click(zoomIn);

    expect(reset).toBeEnabled();
    expect(zoomOut).toBeEnabled();

    fireEvent.click(reset);

    expect(reset).toBeDisabled();
    expect(zoomOut).toBeDisabled();
  });

  it('muestra la fecha, el día de etapa y el plano en el header', () => {
    renderViewer({
      title: '05/11/2026',
      titleDetail: 'Día 22 (S4) · Vegetativo',
      titleAccent: '#43a047',
      subtitle: 'Lejano · Magnum Cookies 1',
    });

    expect(screen.getByText('05/11/2026')).toBeInTheDocument();
    expect(screen.getByText(/Día 22 \(S4\) · Vegetativo/)).toBeInTheDocument();
    expect(screen.getByText('Lejano · Magnum Cookies 1')).toBeInTheDocument();
  });

  it('navega entre las fotos de una galería con los botones', () => {
    renderViewer({
      photos: [
        { src: 'https://example.com/lejano.jpg', title: 'Lejano' },
        { src: 'https://example.com/cercano.jpg', title: 'Cercano' },
        { src: 'https://example.com/raices.jpg', title: 'Raíces' },
      ],
      index: 0,
      src: undefined,
      title: undefined,
    });

    expect(screen.getByText('Lejano')).toBeInTheDocument();
    expect(screen.getByText('1 / 3')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Foto siguiente' }));
    expect(screen.getByText('Cercano')).toBeInTheDocument();
    expect(screen.getByText('2 / 3')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Foto anterior' }));
    expect(screen.getByText('Lejano')).toBeInTheDocument();
    expect(screen.getByText('1 / 3')).toBeInTheDocument();
  });

  it('conserva el zoom al cambiar de foto con el visor abierto', () => {
    const { rerender } = renderViewer();
    const reset = () => screen.getByRole('button', { name: 'Restablecer zoom' });

    fireEvent.click(screen.getByRole('button', { name: 'Acercar' }));
    expect(reset()).toBeEnabled();

    rerender(
      <PhotoViewerDialog
        open
        onClose={() => {}}
        src="https://example.com/otro-dia.jpg"
        title="Otro día"
      />
    );

    expect(reset()).toBeEnabled();
  });

  it('reinicia el zoom al cerrar y volver a abrir el visor', () => {
    const { rerender } = renderViewer();
    const reset = () => screen.getByRole('button', { name: 'Restablecer zoom' });

    fireEvent.click(screen.getByRole('button', { name: 'Acercar' }));
    expect(reset()).toBeEnabled();

    rerender(
      <PhotoViewerDialog
        open={false}
        onClose={() => {}}
        src="https://example.com/foto.jpg"
        title="Foto de prueba"
      />
    );
    rerender(
      <PhotoViewerDialog
        open
        onClose={() => {}}
        src="https://example.com/foto.jpg"
        title="Foto de prueba"
      />
    );

    expect(reset()).toBeDisabled();
  });

  it('muestra un mensaje cuando el día no tiene la toma abierta', () => {
    renderViewer({
      src: undefined,
      title: 'Cercano',
      emptyMessage: 'No hay toma Cercano para el 28/10/2026',
      dayNavigation: true,
    });

    expect(screen.getByText('No hay toma Cercano para el 28/10/2026')).toBeInTheDocument();
    expect(screen.getByText('← → cambian de día')).toBeInTheDocument();
  });
});
