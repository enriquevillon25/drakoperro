import { Link } from 'react-router';
import { View } from '@drako/ui';
import westie from '../../../assets/westie-welcome.jpg';

export function WelcomePage() {
  return (
    <main className="welcome">
      <View className="welcome-frame">
        <header className="welcome-brand">
          Drako
          <span className="brand-dot" />
        </header>
        <img
          className="welcome-photo"
          src={westie}
          alt="Un West Highland White Terrier descansando en el jardín"
          fetchPriority="high"
        />
        <div className="welcome-copy">
          <p className="eyebrow">El cuidado empieza contigo</p>
          <h1 tabIndex={-1}>
            Toda una vida
            <br />
            juntos.
          </h1>
          <p>Su historia, su identidad y todos esos pequeños momentos que los unen.</p>
        </div>
        <div className="welcome-actions">
          <Link className="button button-primary" to="/crear-cuenta">
            Crear cuenta
          </Link>
          <Link className="button button-secondary" to="/iniciar-sesion">
            Iniciar sesión
          </Link>
          <a
            className="photo-credit"
            href="https://commons.wikimedia.org/wiki/File:West_Highland_White_Terrier.jpg"
            target="_blank"
            rel="noreferrer"
          >
            Fotografía: dtydontstop · CC BY 2.0
          </a>
        </div>
      </View>
    </main>
  );
}
