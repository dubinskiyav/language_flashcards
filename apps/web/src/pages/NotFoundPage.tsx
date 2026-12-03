import { Link } from 'react-router-dom';

import { useI18n } from '../i18n/I18nContext';

export function NotFoundPage() {
  const { t } = useI18n();

  return (
    <section className="page">
      <h1>{t('notFound.title')}</h1>
      <p className="muted">{t('notFound.text')}</p>
      <p>
        <Link to="/">{t('notFound.home')}</Link>
      </p>
    </section>
  );
}
