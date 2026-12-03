import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';

import { resendEmailVerification, verifyEmail } from '../api/auth';
import { ApiError } from '../api/http';
import { useAuth } from '../auth/AuthContext';
import { useI18n } from '../i18n/I18nContext';

type VerifyState = 'pending' | 'done' | 'error';
type ResendState = 'idle' | 'sending' | 'sent' | 'error';

/**
 * Подтверждение email по ссылке из письма (`/verify-email?token=...`).
 *
 * Токен одноразовый: страница сразу отправляет его на сервер. Если ссылка
 * истекла или уже использована, здесь же можно запросить письмо повторно.
 */
export function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') ?? '';
  const { student, reloadStudent } = useAuth();
  const { t } = useI18n();

  const [state, setState] = useState<VerifyState>('pending');
  const [verifyError, setVerifyError] = useState<string | null>(null);

  const [email, setEmail] = useState(student?.email ?? '');
  const [resendState, setResendState] = useState<ResendState>('idle');
  const [resendError, setResendError] = useState<string | null>(null);

  // StrictMode дважды запускает эффекты в dev: без флага второй запрос
  // «сжёг» бы уже использованный токен и показал ложную ошибку.
  const startedRef = useRef(false);
  const refreshedRef = useRef(false);

  useEffect(() => {
    if (startedRef.current) {
      return;
    }

    startedRef.current = true;

    if (token === '') {
      setState('error');
      setVerifyError(t('verify.noToken'));
      return;
    }

    let active = true;

    void verifyEmail(token)
      .then(() => {
        if (active) {
          setState('done');
        }
      })
      .catch((caught: unknown) => {
        if (!active) {
          return;
        }

        setState('error');
        setVerifyError(
          caught instanceof ApiError ? caught.message : t('verify.error'),
        );
      });

    return () => {
      active = false;
    };
  }, [token]);

  // Шапка и профиль показывают email из контекста: обновляем после успеха.
  useEffect(() => {
    if (state !== 'done' || student === null || refreshedRef.current) {
      return;
    }

    refreshedRef.current = true;
    void reloadStudent().catch(() => {
      // Не критично: профиль обновится при следующем переходе по сайту.
    });
  }, [state, student, reloadStudent]);

  async function handleResend(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setResendError(null);
    setResendState('sending');

    try {
      await resendEmailVerification(email.trim());
      setResendState('sent');
    } catch (caught) {
      setResendState('error');
      setResendError(
        caught instanceof ApiError ? caught.message : t('verify.sendError'),
      );
    }
  }

  return (
    <section className="page page-narrow">
      <h1>{t('verify.title')}</h1>

      {state === 'pending' && <p className="muted">{t('verify.checking')}</p>}

      {state === 'done' && (
        <>
          <p className="form-success">{t('verify.done')}</p>
          <p>
            {student === null ? (
              <>
                {t('verify.canLoginBefore')} <Link to="/login">{t('verify.login')}</Link>{' '}
                {t('verify.canLoginAfter')}
              </>
            ) : (
              <>
                {t('verify.backBefore')} <Link to="/">{t('verify.backModules')}</Link>{' '}
                {t('verify.backOr')} <Link to="/profile">{t('verify.profile')}</Link>.
              </>
            )}
          </p>
        </>
      )}

      {state === 'error' && (
        <>
          <p className="form-error" role="alert">
            {verifyError}
          </p>
          <p className="muted">{t('verify.expired')}</p>
          <form className="form" onSubmit={handleResend}>
            <label className="field">
              <span>{t('verify.email')}</span>
              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                autoComplete="email"
                maxLength={254}
                placeholder="student@example.com"
                required
              />
            </label>
            {resendError !== null && (
              <p className="form-error" role="alert">
                {resendError}
              </p>
            )}
            {resendState === 'sent' && (
              <p className="form-success">{t('verify.sent')}</p>
            )}
            <button
              type="submit"
              className="button"
              disabled={resendState === 'sending'}
            >
              {resendState === 'sending' ? t('verify.sending') : t('verify.resend')}
            </button>
          </form>
        </>
      )}
    </section>
  );
}
