'use client';

import { FormEvent, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/components/AuthProvider';
import { ApiError } from '@/lib/api';

type AuthMode = 'login' | 'register';
type FieldName = 'name' | 'email' | 'password' | 'confirmPassword';
type FieldErrors = Partial<Record<FieldName, string>>;
type TouchedFields = Partial<Record<FieldName, boolean>>;

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const namePattern = /^[\p{L}\p{M}][\p{L}\p{M}\s'-]{1,59}$/u;

function normalizeName(value: string) {
  return value.trim().replace(/\s+/g, ' ');
}

function validate(mode: AuthMode, name: string, email: string, password: string, confirmPassword: string): FieldErrors {
  const errors: FieldErrors = {};
  const cleanName = normalizeName(name);
  const cleanEmail = email.trim().toLowerCase();

  if (mode === 'register') {
    if (!cleanName) {
      errors.name = 'Введите имя';
    } else if (cleanName.length < 2 || cleanName.length > 60) {
      errors.name = 'Имя должно быть от 2 до 60 символов';
    } else if (!namePattern.test(cleanName)) {
      errors.name = 'Имя может содержать только буквы, пробелы, дефис и апостроф';
    }
  }

  if (!cleanEmail) {
    errors.email = 'Введите email';
  } else if (cleanEmail.length > 255 || !emailPattern.test(cleanEmail)) {
    errors.email = 'Введите корректный email';
  }

  if (!password) {
    errors.password = 'Введите пароль';
  } else if (password.length < 6 || password.length > 72) {
    errors.password = 'Пароль должен быть от 6 до 72 символов';
  }

  if (mode === 'register' && password !== confirmPassword) {
    errors.confirmPassword = 'Пароли не совпадают';
  }

  return errors;
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="mt-1 text-sm text-red-600">{message}</p>;
}

export default function AuthPage() {
  const router = useRouter();
  const { login, register, user } = useAuth();
  const [mode, setMode] = useState<AuthMode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [serverFieldErrors, setServerFieldErrors] = useState<FieldErrors>({});
  const [touched, setTouched] = useState<TouchedFields>({});
  const [submitted, setSubmitted] = useState(false);
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);

  const clientErrors = useMemo(
    () => validate(mode, name, email, password, confirmPassword),
    [mode, name, email, password, confirmPassword]
  );

  function showError(field: FieldName) {
    if (!submitted && !touched[field]) return undefined;
    return clientErrors[field] || serverFieldErrors[field];
  }

  function markTouched(field: FieldName) {
    setTouched((current) => ({ ...current, [field]: true }));
    setServerFieldErrors((current) => ({ ...current, [field]: undefined }));
  }

  function switchMode(nextMode: AuthMode) {
    setMode(nextMode);
    setTouched({});
    setSubmitted(false);
    setServerFieldErrors({});
    setFormError('');
    setPassword('');
    setConfirmPassword('');
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitted(true);
    setServerFieldErrors({});
    setFormError('');

    if (Object.keys(clientErrors).length) return;

    setBusy(true);
    try {
      if (mode === 'login') {
        await login(email.trim().toLowerCase(), password);
      } else {
        await register(normalizeName(name), email.trim().toLowerCase(), password);
      }
      router.push('/plans');
    } catch (err) {
      if (err instanceof ApiError && err.fieldErrors) {
        setServerFieldErrors(err.fieldErrors);
      }
      setFormError(err instanceof Error ? err.message : 'Не удалось выполнить действие');
    } finally {
      setBusy(false);
    }
  }

  if (user) {
    return (
      <section className="rounded-3xl bg-white p-8 text-center shadow-sm">
        <h1 className="text-3xl font-bold text-slate-950">Вы уже вошли</h1>
        <p className="mt-3 text-slate-600">Вы вошли как {user.name}</p>
        <button onClick={() => router.push('/plans')} className="mt-6 rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white hover:bg-blue-700">
          Перейти к планам
        </button>
      </section>
    );
  }

  const nameError = showError('name');
  const emailError = showError('email');
  const passwordError = showError('password');
  const confirmPasswordError = showError('confirmPassword');

  return (
    <section className="mx-auto max-w-lg rounded-3xl bg-white p-8 shadow-sm">
      <h1 className="text-3xl font-bold text-slate-950">{mode === 'login' ? 'Вход' : 'Регистрация'}</h1>
      <p className="mt-3 text-slate-600">Аккаунт нужен для хранения планов диеты, архива и расчетов.</p>

      <div className="mt-6 grid grid-cols-2 rounded-xl bg-slate-100 p-1">
        <button type="button" onClick={() => switchMode('login')} className={`rounded-lg py-2 font-medium ${mode === 'login' ? 'bg-white shadow-sm' : 'text-slate-600'}`}>
          Войти
        </button>
        <button type="button" onClick={() => switchMode('register')} className={`rounded-lg py-2 font-medium ${mode === 'register' ? 'bg-white shadow-sm' : 'text-slate-600'}`}>
          Создать аккаунт
        </button>
      </div>

      <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
        {mode === 'register' && (
          <label className="block">
            <span className="text-sm font-medium text-slate-700">Имя</span>
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              onBlur={() => markTouched('name')}
              className={`mt-1 w-full rounded-xl border px-4 py-3 ${nameError ? 'border-red-300 bg-red-50' : 'border-slate-300'}`}
              placeholder="Ваше имя"
              autoComplete="name"
              minLength={2}
              maxLength={60}
              required
            />
            <FieldError message={nameError} />
          </label>
        )}

        <label className="block">
          <span className="text-sm font-medium text-slate-700">Email</span>
          <input
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            onBlur={() => markTouched('email')}
            type="email"
            className={`mt-1 w-full rounded-xl border px-4 py-3 ${emailError ? 'border-red-300 bg-red-50' : 'border-slate-300'}`}
            placeholder="name@example.com"
            autoComplete="email"
            required
          />
          <FieldError message={emailError} />
        </label>

        <label className="block">
          <span className="text-sm font-medium text-slate-700">Пароль</span>
          <input
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            onBlur={() => markTouched('password')}
            type="password"
            minLength={6}
            maxLength={72}
            className={`mt-1 w-full rounded-xl border px-4 py-3 ${passwordError ? 'border-red-300 bg-red-50' : 'border-slate-300'}`}
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            required
          />
          <FieldError message={passwordError} />
          {mode === 'register' && <p className="mt-1 text-xs text-slate-500">Требование только по длине: от 6 до 72 символов.</p>}
        </label>

        {mode === 'register' && (
          <label className="block">
            <span className="text-sm font-medium text-slate-700">Повторите пароль</span>
            <input
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              onBlur={() => markTouched('confirmPassword')}
              type="password"
              minLength={6}
              maxLength={72}
              className={`mt-1 w-full rounded-xl border px-4 py-3 ${confirmPasswordError ? 'border-red-300 bg-red-50' : 'border-slate-300'}`}
              autoComplete="new-password"
              required
            />
            <FieldError message={confirmPasswordError} />
          </label>
        )}

        {formError && <div className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{formError}</div>}
        <button disabled={busy} className="w-full rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white hover:bg-blue-700 disabled:opacity-60">
          {busy ? 'Подождите...' : mode === 'login' ? 'Войти' : 'Зарегистрироваться'}
        </button>
      </form>
    </section>
  );
}
