'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from './AuthProvider';

function NavLink({ href, children }: { href: string; children: React.ReactNode }) {
  const pathname = usePathname();
  const active = pathname === href;
  return (
    <Link
      href={href}
      className={`rounded-xl px-3 py-2 text-sm font-medium transition ${active ? 'bg-blue-600 text-white' : 'text-slate-700 hover:bg-slate-100'}`}
    >
      {children}
    </Link>
  );
}

export function Header() {
  const { user, loading, logout } = useAuth();
  const router = useRouter();

  return (
    <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-[1500px] flex-col gap-3 px-4 py-4 md:flex-row md:items-center md:justify-between">
        <Link href="/" className="text-2xl font-bold text-blue-700">CalorieTrack</Link>

        <nav className="flex flex-wrap items-center gap-2">
          <NavLink href="/">Главная</NavLink>
          <NavLink href="/foods">Продукты и блюда</NavLink>
          {user && <NavLink href="/plans">План диеты</NavLink>}
          {user && <NavLink href="/diet">Диета</NavLink>}
          {user && <NavLink href="/calculator">Калькулятор</NavLink>}
          {user && <NavLink href="/archive">Архив планов</NavLink>}
        </nav>

        <div className="flex items-center gap-3">
          {loading ? (
            <span className="text-sm text-slate-500">Проверка входа...</span>
          ) : user ? (
            <>
              <span className="hidden max-w-44 truncate text-sm text-slate-600 sm:block">{user.name}</span>
              <button
                onClick={() => {
                  logout();
                  router.push('/');
                }}
                className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
              >
                Выйти
              </button>
            </>
          ) : (
            <Link href="/auth" className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700">
              Войти
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
