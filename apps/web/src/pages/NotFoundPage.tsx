import { Link } from 'react-router-dom';

export function NotFoundPage() {
  return (
    <section className="page">
      <h1>Страница не найдена</h1>
      <p className="muted">Такого адреса в приложении нет.</p>
      <p>
        <Link to="/">← На главную</Link>
      </p>
    </section>
  );
}
