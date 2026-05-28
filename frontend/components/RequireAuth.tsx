'use client';

import Link from 'next/link';
import { useAuth } from './AuthProvider';

export function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();

  if (loading) {
    return <div className="rounded-2xl bg-white p-6 shadow-sm">Загрузка...</div>;
  }

  if (!user) {
    return (
      <div className="rounded-2xl bg-white p-8 text-center shadow-sm">
        <h1 className="text-2xl font-bold text-slate-900">Войдите в аккаунт</h1>
        <p className="mt-3 text-slate-600">Личные планы диеты доступны после входа.</p>
        <Link href="/auth" className="mt-6 inline-flex rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white hover:bg-blue-700">
          Перейти ко входу
        </Link>
      </div>
    );
  }

  return <>{children}</>;
}
