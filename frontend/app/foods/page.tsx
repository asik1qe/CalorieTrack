'use client';

import { FormEvent, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import type { FoodItem } from '@/types';
import { apiRequest } from '@/lib/api';
import { useAuth } from '@/components/AuthProvider';

const categories = ['Мясо', 'Рыба', 'Крупы', 'Овощи', 'Фрукты', 'Молочные продукты', 'Напитки', 'Готовые блюда', 'Другое'];
const emptyForm = {
  name: '',
  type: 'PRODUCT' as 'PRODUCT' | 'DISH',
  category: 'Другое',
  caloriesPer100g: '0',
  proteinsPer100g: '0',
  fatsPer100g: '0',
  carbohydratesPer100g: '0'
};

export default function FoodsPage() {
  const { user, token } = useAuth();
  const [foods, setFoods] = useState<FoodItem[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [filter, setFilter] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  async function loadFoods() {
    const result = await apiRequest<FoodItem[]>('/foods');
    setFoods(result);
  }

  useEffect(() => {
    loadFoods().catch((err) => setError(err instanceof Error ? err.message : 'Не удалось загрузить каталог'));
  }, []);

  const visibleFoods = useMemo(() => {
    const text = filter.trim().toLowerCase();
    if (!text) return foods;
    return foods.filter((food) => `${food.name} ${food.category}`.toLowerCase().includes(text));
  }, [foods, filter]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token) return;
    setError('');
    setSuccess('');
    const payload = {
      name: form.name,
      type: form.type,
      category: form.category,
      caloriesPer100g: Number(form.caloriesPer100g),
      proteinsPer100g: Number(form.proteinsPer100g),
      fatsPer100g: Number(form.fatsPer100g),
      carbohydratesPer100g: Number(form.carbohydratesPer100g)
    };

    try {
      if (editingId) {
        await apiRequest<FoodItem>(`/foods/${editingId}`, { method: 'PUT', token, body: payload });
        setSuccess('Запись обновлена');
      } else {
        await apiRequest<FoodItem>('/foods', { method: 'POST', token, body: payload });
        setSuccess('Запись добавлена');
      }
      setForm(emptyForm);
      setEditingId(null);
      await loadFoods();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось сохранить запись');
    }
  }

  function edit(food: FoodItem) {
    setEditingId(food.id);
    setForm({
      name: food.name,
      type: food.type,
      category: food.category,
      caloriesPer100g: String(food.caloriesPer100g),
      proteinsPer100g: String(food.proteinsPer100g),
      fatsPer100g: String(food.fatsPer100g),
      carbohydratesPer100g: String(food.carbohydratesPer100g)
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function remove(id: number) {
    if (!token) return;
    setError('');
    setSuccess('');
    try {
      await apiRequest<void>(`/foods/${id}`, { method: 'DELETE', token });
      setSuccess('Запись удалена');
      await loadFoods();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось удалить запись');
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
      <section className="rounded-3xl bg-white p-6 shadow-sm">
        <h1 className="text-3xl font-bold text-slate-950">Продукты и блюда</h1>
        <p className="mt-2 text-slate-600">Каталог используется при составлении планов диеты. Названия проверяются на дубли.</p>

        {user ? (
          <form onSubmit={submit} className="mt-6 space-y-4">
            <div className="rounded-2xl bg-blue-50 p-4 text-sm text-blue-800">
              Добавление и редактирование доступно для аккаунта: <span className="font-semibold">{user.name}</span>
            </div>

            <label className="block">
              <span className="text-sm font-medium text-slate-700">Название</span>
              <input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} className="mt-1 w-full rounded-xl border border-slate-300 px-4 py-3" required />
            </label>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="text-sm font-medium text-slate-700">Тип</span>
                <select value={form.type} onChange={(event) => setForm({ ...form, type: event.target.value as 'PRODUCT' | 'DISH' })} className="mt-1 w-full rounded-xl border border-slate-300 px-4 py-3">
                  <option value="PRODUCT">Продукт</option>
                  <option value="DISH">Блюдо</option>
                </select>
              </label>
              <label className="block">
                <span className="text-sm font-medium text-slate-700">Категория</span>
                <select value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })} className="mt-1 w-full rounded-xl border border-slate-300 px-4 py-3">
                  {categories.map((category) => <option key={category}>{category}</option>)}
                </select>
              </label>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block"><span className="text-sm font-medium text-slate-700">Ккал / 100 г</span><input value={form.caloriesPer100g} onChange={(event) => setForm({ ...form, caloriesPer100g: event.target.value })} type="number" min="0" step="0.1" className="mt-1 w-full rounded-xl border border-slate-300 px-4 py-3" /></label>
              <label className="block"><span className="text-sm font-medium text-slate-700">Белки / 100 г</span><input value={form.proteinsPer100g} onChange={(event) => setForm({ ...form, proteinsPer100g: event.target.value })} type="number" min="0" step="0.1" className="mt-1 w-full rounded-xl border border-slate-300 px-4 py-3" /></label>
              <label className="block"><span className="text-sm font-medium text-slate-700">Жиры / 100 г</span><input value={form.fatsPer100g} onChange={(event) => setForm({ ...form, fatsPer100g: event.target.value })} type="number" min="0" step="0.1" className="mt-1 w-full rounded-xl border border-slate-300 px-4 py-3" /></label>
              <label className="block"><span className="text-sm font-medium text-slate-700">Углеводы / 100 г</span><input value={form.carbohydratesPer100g} onChange={(event) => setForm({ ...form, carbohydratesPer100g: event.target.value })} type="number" min="0" step="0.1" className="mt-1 w-full rounded-xl border border-slate-300 px-4 py-3" /></label>
            </div>

            {error && <div className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
            {success && <div className="rounded-xl bg-green-50 px-4 py-3 text-sm text-green-700">{success}</div>}

            <div className="flex gap-3">
              <button className="rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white hover:bg-blue-700">{editingId ? 'Сохранить' : 'Добавить'}</button>
              {editingId && (
                <button type="button" onClick={() => { setEditingId(null); setForm(emptyForm); }} className="rounded-xl border border-slate-300 px-5 py-3 font-semibold text-slate-700 hover:bg-slate-100">Отмена</button>
              )}
            </div>
          </form>
        ) : (
          <div className="mt-6 rounded-2xl bg-slate-50 p-5">
            <p className="font-semibold text-slate-900">Каталог доступен для просмотра.</p>
            <p className="mt-1 text-sm text-slate-600">Чтобы добавить новый продукт или блюдо, войдите в аккаунт.</p>
            <Link href="/auth" className="mt-4 inline-flex rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white hover:bg-blue-700">
              Войти
            </Link>
          </div>
        )}
      </section>

      <section className="rounded-3xl bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-2xl font-bold text-slate-950">Каталог</h2>
          <input value={filter} onChange={(event) => setFilter(event.target.value)} placeholder="Поиск" className="rounded-xl border border-slate-300 px-4 py-3" />
        </div>
        <div className="mt-5 overflow-hidden rounded-2xl border border-slate-200">
          {visibleFoods.map((food) => (
            <div key={food.id} className="grid gap-3 border-b border-slate-200 p-4 last:border-b-0 md:grid-cols-[1fr_auto]">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-semibold text-slate-950">{food.name}</p>
                  <span className="rounded-full bg-slate-100 px-2 py-1 text-xs text-slate-600">{food.type === 'PRODUCT' ? 'Продукт' : 'Блюдо'}</span>
                  <span className="rounded-full bg-blue-50 px-2 py-1 text-xs text-blue-700">{food.category}</span>
                </div>
                <p className="mt-2 text-sm text-slate-600">
                  {food.caloriesPer100g} ккал · Б {food.proteinsPer100g} · Ж {food.fatsPer100g} · У {food.carbohydratesPer100g} на 100 г
                </p>
              </div>
              {user && (
                <div className="flex gap-2">
                  <button onClick={() => edit(food)} className="rounded-xl border border-slate-300 px-3 py-2 text-sm font-medium hover:bg-slate-100">Изменить</button>
                  <button onClick={() => remove(food.id)} className="rounded-xl border border-red-200 px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-50">Удалить</button>
                </div>
              )}
            </div>
          ))}
          {!visibleFoods.length && <div className="p-6 text-center text-slate-500">Записей нет</div>}
        </div>
      </section>
    </div>
  );
}
