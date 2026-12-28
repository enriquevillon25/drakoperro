import { useCallback } from 'react';
import { useServices } from '../../../app/providers.js';
import { usePrivateResource } from '../../../shared/hooks/use-private-resource.js';
import { Button, LoadingScreen } from '../../../shared/ui/controls.js';
import { Icon } from '../../../shared/ui/Icon.js';
import { PrivateLayout } from '../../../shared/ui/PrivateLayout.js';

export function AccountPage() {
  const { owners } = useServices();
  const load = useCallback((signal: AbortSignal) => owners.get(signal), [owners]);
  const { state, retry } = usePrivateResource(load);
  return (
    <PrivateLayout title="Mi cuenta" back="/mis-perros">
      <section className="private-content">
        {state.status === 'loading' ? (
          <LoadingScreen message="Cargando tu cuenta…" />
        ) : state.status !== 'ready' || state.value.status !== 'found' ? (
          <div className="empty-state">
            <Icon name="shield" size={38} />
            <h1 tabIndex={-1}>No pudimos cargar tu perfil</h1>
            <p>Inténtalo nuevamente para consultar tus datos.</p>
            <Button variant="secondary" onClick={retry}>
              Reintentar
            </Button>
          </div>
        ) : (
          <>
            <div className="account-heading">
              <span className="large-symbol">
                <Icon name="shield" size={38} />
              </span>
              <h1 tabIndex={-1}>
                {state.value.profile.firstName}
                <br />
                {state.value.profile.lastName}
              </h1>
              <span className="verified-badge">
                <Icon name="check" size={15} />
                Correo verificado
              </span>
            </div>
            <dl className="profile-details">
              <div>
                <dt>Nombre</dt>
                <dd>{state.value.profile.firstName}</dd>
              </div>
              <div>
                <dt>Apellidos</dt>
                <dd>{state.value.profile.lastName}</dd>
              </div>
              <div>
                <dt>País de residencia</dt>
                <dd>
                  {state.value.profile.country ? 'Seleccionado' : 'Sin seleccionar · Opcional'}
                </dd>
              </div>
            </dl>
            <div className="care-note">
              <Icon name="shield" size={22} />
              <div>
                <strong>Tu espacio, con tranquilidad.</strong>
                <p>Tus datos y los de tus perros están asociados a tu cuenta.</p>
              </div>
            </div>
          </>
        )}
      </section>
    </PrivateLayout>
  );
}
