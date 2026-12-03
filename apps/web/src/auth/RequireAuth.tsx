import { Navigate, Outlet, useLocation } from 'react-router-dom';

import { useI18n } from '../i18n/I18nContext';
import { useAuth } from './AuthContext';

/** Пропускает только авторизованных; адрес возврата передаётся в state. */
export function RequireAuth() {
  const { status } = useAuth();
  const { t } = useI18n();
  const location = useLocation();

  if (status === 'loading') {
    return <p className="muted">{t('common.loading')}</p>;
  }

  if (status === 'anonymous') {
    return (
      <Navigate to="/login" replace state={{ from: `${location.pathname}${location.search}` }} />
    );
  }

  return <Outlet />;
}
