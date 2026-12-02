import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';

import { resendEmailVerification, verifyEmail } from '../api/auth';
import { ApiError } from '../api/http';
import { useAuth } from '../auth/AuthContext';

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
      setVerifyError('В ссылке нет токена — скопируйте её из письма целиком');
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
          caught instanceof ApiError ? caught.message : 'Не удалось подтвердить email',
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
        caught instanceof ApiError ? caught.message : 'Не удалось отправить письмо',
      );
    }
  }

  return (
    <section className="page page-narrow">
      <h1>Подтверждение email</h1>

      {state === 'pending' && <p className="muted">Проверяем ссылку…</p>}

      {state === 'done' && (
        <>
          <p className="form-success">Email подтверждён. Спасибо!</p>
          <p>
            {student === null ? (
              <>
                Можно <Link to="/login">войти</Link> в аккаунт.
              </>
            ) : (
              <>
                Вернуться <Link to="/">к модулям</Link> или в{' '}
                <Link to="/profile">профиль</Link>.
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
          <p className="muted">
            Ссылка одноразовая и действует ограниченное время. Запросите новое письмо:
          </p>
          <form className="form" onSubmit={handleResend}>
            <label className="field">
              <span>Email</span>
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
              <p className="form-success">
                Если адрес зарегистрирован, письмо отправлено. Проверьте почту.
              </p>
            )}
            <button
              type="submit"
              className="button"
              disabled={resendState === 'sending'}
            >
              {resendState === 'sending' ? 'Отправляем…' : 'Отправить письмо ещё раз'}
            </button>
          </form>
        </>
      )}
    </section>
  );
}
