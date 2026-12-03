import { useState } from 'react';
import { Link, Outlet, useNavigate } from 'react-router-dom';

import { useAuth } from './auth/AuthContext';
import { useI18n } from './i18n/I18nContext';

/** Общий каркас страниц: шапка с навигацией и контейнер контента. */
export function App() {
  const { status, student, logout } = useAuth();
  const { t } = useI18n();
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
            {t('nav.downloadAndroid')}
          </a>
          {student === null ? (
            <>
              <Link to="/login">{t('nav.login')}</Link>
              <Link to="/register">{t('nav.register')}</Link>
            </>
          ) : (
            <>
              <Link to="/">{t('nav.modules')}</Link>
              <Link to="/profile" title={student.login}>
                {student.nickname ?? student.login}
              </Link>
              <button
                type="button"
                className="link-button"
                onClick={handleLogout}
                disabled={loggingOut}
              >
                {loggingOut ? t('nav.loggingOut') : t('nav.logout')}
              </button>
            </>
          )}
        </nav>
      </header>
      <main className="app-main">
        {student !== null && student.emailVerifiedAt === null && (
          <p className="email-banner">
            {t('nav.emailNotVerified')} <Link to="/profile">{t('nav.verifyInProfile')}</Link>{' '}
            {t('nav.emailSent')}
          </p>
        )}
        <Outlet />
      </main>
      {status === 'loading' && <p className="muted app-status">{t('nav.sessionRestoring')}</p>}
    </div>
  );
}
