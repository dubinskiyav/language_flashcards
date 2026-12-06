import { Navigate, Outlet, useLocation } from 'react-router-dom';

import { useI18n } from '../i18n/I18nContext';
import { useAuth } from './AuthContext';

/** Пропускает только авторизованных; адрес возврата передаётся в state. */
export function RequireAuth() {
  const { status, retryRestore } = useAuth();
  const { t } = useI18n();
  const location = useLocation();

  if (status === 'loading') {
    return <p className="muted">{t('common.loading')}</p>;
  }

  // Сервер недоступен: сессия не потеряна (refresh-токен в localStorage),
  // поэтому вместо формы входа предлагаем повторить попытку.
  if (status === 'unavailable') {
    return (
      <section className="page page-narrow">
        <h1>{t('session.offlineTitle')}</h1>
        <p className="muted">{t('session.offlineText')}</p>
        <p className="session-offline-actions">
          <button type="button" className="button" onClick={retryRestore}>
            {t('common.retry')}
          </button>
        </p>
      </section>
    );
  }

  if (status === 'anonymous') {
    return (
      <Navigate to="/login" replace state={{ from: `${location.pathname}${location.search}` }} />
    );
  }

  return <Outlet />;
}

