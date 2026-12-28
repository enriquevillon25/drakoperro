import { useCallback } from 'react';
import { useServices } from '../../../app/providers.js';
import { usePrivateResource } from '../../../shared/hooks/use-private-resource.js';
import { Button, LoadingScreen } from '../../../shared/ui/controls.js';
import { Icon } from '../../../shared/ui/Icon.js';
import { PrivateLayout } from '../../../shared/ui/PrivateLayout.js';
import type { DogListItemV1 } from '@drako/dog-profile/contracts';

function DogCard({ dog }: Readonly<{ dog: DogListItemV1 }>) {
  return (
    <li className="dog-card">
      <span className="dog-placeholder">
        <Icon name="dog" size={28} />
      </span>
      <div>
        <h2>{dog.name}</h2>
        <p>
          {dog.breed.kind === 'mixed'
            ? 'Mestizo'
            : dog.breed.kind === 'unknown'
              ? 'Raza desconocida'
              : 'Raza registrada'}
        </p>
        {dog.deathDate && <span className="remembered-label">Siempre en nuestra historia</span>}
      </div>
    </li>
  );
}

export function MyDogsPage() {
  const { dogs } = useServices();
  const load = useCallback((signal: AbortSignal) => dogs.list(signal), [dogs]);
  const { state, retry } = usePrivateResource(load);
  return (
    <PrivateLayout title="Mis perros">
      <section className="private-content">
        <p className="eyebrow">Tus compañeros de vida</p>
        <h1 tabIndex={-1}>
          Cada historia
          <br />
          empieza contigo.
        </h1>
        {state.status === 'loading' ? (
          <LoadingScreen message="Buscando a tus compañeros…" />
        ) : state.status !== 'ready' || state.value.status !== 'found' ? (
          <div className="empty-state">
            <Icon name="dog" size={38} />
            <h2>Algo salió mal</h2>
            <p>No pudimos cargar tus perros.</p>
            <Button variant="secondary" onClick={retry}>
              Reintentar
            </Button>
          </div>
        ) : (
          <>
            {state.value.active.length === 0 ? (
              <div className="empty-state">
                <span className="large-symbol">
                  <Icon name="dog" size={42} />
                </span>
                <h2>Aquí comienza su historia.</h2>
                <p>
                  Todavía no tienes perros registrados.
                  <br />
                  Este espacio está listo para tu compañero.
                </p>
              </div>
            ) : (
              <ul className="dog-list">
                {state.value.active.map((dog) => (
                  <DogCard dog={dog} key={dog.dogId} />
                ))}
              </ul>
            )}
            {state.value.remembered.length > 0 && (
              <section className="remembered-section">
                <h2>Recuerdos</h2>
                <p>Siempre en nuestro corazón.</p>
                <ul className="dog-list">
                  {state.value.remembered.map((dog) => (
                    <DogCard dog={dog} key={dog.dogId} />
                  ))}
                </ul>
              </section>
            )}
          </>
        )}
      </section>
    </PrivateLayout>
  );
}
