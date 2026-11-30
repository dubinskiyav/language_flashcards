import { Link } from 'react-router-dom';

export function LoginPage() {
  return (
    <section className="page">
      <h1>Вход</h1>
      <p className="muted">Форма входа появится на следующем этапе.</p>
      <p>
        <Link to="/">← К модулям</Link>
      </p>
    </section>
  );
}
