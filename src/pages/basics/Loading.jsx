import React from 'react';
import { BrandLoader } from '../../design-system';

// Gate de autenticación: cubre la app mientras se resuelve la sesión y la
// primera carga de datos. La animación de marca vive en BrandLoader.
const Loading = () => <BrandLoader fullscreen />;

export default Loading;
