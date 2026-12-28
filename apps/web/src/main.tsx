import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { createWebServices } from './app/services';
import './styles.css';

const container = document.getElementById('root');
if (container === null) throw new Error('Falta el contenedor raíz de Drako.');

const services = createWebServices();
createRoot(container).render(
  <StrictMode>
    <App services={services} />
  </StrictMode>,
);
