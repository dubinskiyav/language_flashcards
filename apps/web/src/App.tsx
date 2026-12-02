import { useState } from 'react';
import { Link, Outlet, useNavigate } from 'react-router-dom';

import { useAuth } from './auth/AuthContext';

/** Общий каркас страниц: шапка с навигацией и контейнер контента. */
export function App() {
  const { status, student, logout } = useAuth();
  const navigate = useNavigate();
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleLogout() {
    setLoggingOut(true);

    try {
      await logout();
      navigate('/login', { replace: true });
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <div className="app">
      <header className="app-header">
        <Link className="app-brand" to="/">
          Language Flashcards
        </Link>
        <nav className="app-nav">
          <a href="/downloads/language-flashcards.apk" download>
            Скачать для Android
          </a>
          {student === null ? (
            <>
              <Link to="/login">Вход</Link>
              <Link to="/register">Регистрация</Link>
            </>
          ) : (
            <>
              <Link to="/">Модули</Link>
              <Link to="/profile" title={student.login}>
                {student.nickname ?? student.login}
              </Link>
              <button
                type="button"
                className="link-button"
                onClick={handleLogout}
                disabled={loggingOut}
              >
                {loggingOut ? 'Выходим…' : 'Выйти'}
              </button>
            </>
          )}
        </nav>
      </header>
      <main className="app-main">
        {student !== null && student.emailVerifiedAt === null && (
          <p className="email-banner">
            Email не подтверждён.{' '}
            <Link to="/profile">Подтвердите адрес в профиле</Link> — на него отправлено письмо.
          </p>
        )}
        <Outlet />
      </main>
      {status === 'loading' && <p className="muted app-status">Восстанавливаем сессию…</p>}
    </div>
  );
}
