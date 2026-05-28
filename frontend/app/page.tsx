'use client';

import Link from 'next/link';
import { useAuth } from '@/components/AuthProvider';

export default function HomePage() {
  const { user } = useAuth();

  return (
    <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
      <section className="rounded-3xl bg-white p-8 shadow-sm">
        <p className="text-sm font-semibold uppercase tracking-wide text-blue-600">CalorieTrack</p>
        <h1 className="mt-3 text-4xl font-bold leading-tight text-slate-950">Составляйте планы питания и контролируйте рацион по дням</h1>
        <p className="mt-5 max-w-2xl text-lg leading-8 text-slate-600">
          Сервис помогает создавать планы диеты, назначать их на конкретные дни, отмечать выполнение и учитывать дополнительные приемы пищи.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/foods" className="rounded-xl border border-slate-300 px-5 py-3 font-semibold text-slate-800 hover:bg-slate-100">
            Смотреть каталог
          </Link>
          {user ? (
            <Link href="/diet" className="rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white hover:bg-blue-700">
              Перейти к диете
            </Link>
          ) : (
            <Link href="/auth" className="rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white hover:bg-blue-700">
              Войти в аккаунт
            </Link>
          )}
        </div>
      </section>

      <section className="rounded-3xl bg-blue-700 p-8 text-white shadow-sm">
        <h2 className="text-2xl font-bold">Что можно делать</h2>
        <div className="mt-6 space-y-4 text-blue-50">
          <div>
            <p className="font-semibold text-white">Каталог продуктов</p>
            <p className="text-sm leading-6">Просматривайте продукты и блюда, которые используются при составлении рациона.</p>
          </div>
          <div>
            <p className="font-semibold text-white">Личные планы</p>
            <p className="text-sm leading-6">После входа можно создать план, назначить его на день и вести питание по календарю.</p>
          </div>
          <div>
            <p className="font-semibold text-white">Архив</p>
            <p className="text-sm leading-6">Неактуальные планы можно убрать в архив и вернуть позже.</p>
          </div>
        </div>
      </section>
    </div>
  );
}
