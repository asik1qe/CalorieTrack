'use client';

import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type { User } from '@/types';
import { ApiError, apiRequest } from '@/lib/api';

type AuthContextValue = {
  user: User | null;
  token: string | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);
const storageKey = 'calorietrack.auth';

function readStoredSession(): { token: string; user: User } | null {
  if (typeof window === 'undefined') return null;
  const raw = window.localStorage.getItem(storageKey);
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as { token?: string; user?: User };
    if (!parsed.token || !parsed.user?.id) return null;
    return { token: parsed.token, user: parsed.user };
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const session = readStoredSession();
    if (!session) {
      window.localStorage.removeItem(storageKey);
      setLoading(false);
      return;
    }

    setToken(session.token);
    setUser(session.user);
    setLoading(false);

    apiRequest<{ user: User }>('/auth/me', { token: session.token })
      .then((result) => {
        setUser(result.user);
        window.localStorage.setItem(storageKey, JSON.stringify({ token: session.token, user: result.user }));
      })
      .catch((error) => {
        // Сессию удаляем только если сервер явно сказал, что токен невалидный.
        // При сетевой ошибке оставляем локальный вход, чтобы пользователя не выкидывало после перезагрузки.
        if (error instanceof ApiError && error.status === 401) {
          setToken(null);
          setUser(null);
          window.localStorage.removeItem(storageKey);
        }
      });
  }, []);

  const saveSession = (nextToken: string, nextUser: User) => {
    setToken(nextToken);
    setUser(nextUser);
    window.localStorage.setItem(storageKey, JSON.stringify({ token: nextToken, user: nextUser }));
  };

  const value = useMemo<AuthContextValue>(() => ({
    user,
    token,
    loading,
    async login(email: string, password: string) {
      const result = await apiRequest<{ token: string; user: User }>('/auth/login', {
        method: 'POST',
        body: { email, password }
      });
      saveSession(result.token, result.user);
    },
    async register(name: string, email: string, password: string) {
      const result = await apiRequest<{ token: string; user: User }>('/auth/register', {
        method: 'POST',
        body: { name, email, password }
      });
      saveSession(result.token, result.user);
    },
    logout() {
      setToken(null);
      setUser(null);
      window.localStorage.removeItem(storageKey);
    }
  }), [user, token, loading]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
