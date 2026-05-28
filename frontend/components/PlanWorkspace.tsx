'use client';

import { FormEvent, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from './AuthProvider';
import type { DietPlan, FoodItem } from '@/types';
import { apiRequest } from '@/lib/api';
import { numberText } from '@/lib/format';

type PlanWorkspaceProps = {
  status: 'active' | 'archived';
};

type ItemForm = {
  foodItemId: string;
  grams: string;
};

function percent(value: number, total: number) {
  if (!total || total <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((value / total) * 100)));
}

export function PlanWorkspace({ status }: PlanWorkspaceProps) {
  const router = useRouter();
  const { token } = useAuth();
  const [foods, setFoods] = useState<FoodItem[]>([]);
  const [plans, setPlans] = useState<DietPlan[]>([]);
  const [selectedPlanId, setSelectedPlanId] = useState<number | null>(null);
  const [selectedPlan, setSelectedPlan] = useState<DietPlan | null>(null);
  const [createTitle, setCreateTitle] = useState('');
  const [createNote, setCreateNote] = useState('');
  const [createTargetCalories, setCreateTargetCalories] = useState('2000');
  const [planTitle, setPlanTitle] = useState('');
  const [planNote, setPlanNote] = useState('');
  const [planTargetCalories, setPlanTargetCalories] = useState('2000');
  const [mealTitle, setMealTitle] = useState('');
  const [itemForms, setItemForms] = useState<Record<number, ItemForm>>({});
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const title = status === 'active' ? 'План диеты' : 'Архив планов';

  async function loadPlans() {
    if (!token) return;
    const result = await apiRequest<DietPlan[]>(`/plans?status=${status}`, { token });
    setPlans(result);
    if (result.length && !selectedPlanId) setSelectedPlanId(result[0].id);
    if (!result.length) {
      setSelectedPlanId(null);
      setSelectedPlan(null);
    }
  }

  async function loadPlan(planId: number) {
    if (!token) return;
    const result = await apiRequest<DietPlan>(`/plans/${planId}`, { token });
    setSelectedPlan(result);
    setPlanTitle(result.title);
    setPlanNote(result.note);
    setPlanTargetCalories(String(result.targetCalories || 0));
  }

  useEffect(() => {
    apiRequest<FoodItem[]>('/foods').then(setFoods).catch(() => setFoods([]));
  }, []);

  useEffect(() => {
    loadPlans().catch((err) => setError(err instanceof Error ? err.message : 'Не удалось загрузить планы'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, status]);

  useEffect(() => {
    if (selectedPlanId) {
      loadPlan(selectedPlanId).catch((err) => setError(err instanceof Error ? err.message : 'Не удалось загрузить план'));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedPlanId]);

  const selectedSummary = useMemo(() => plans.find((plan) => plan.id === selectedPlanId), [plans, selectedPlanId]);

  async function createPlan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token) return;
    setError('');
    setMessage('');
    try {
      const created = await apiRequest<DietPlan>('/plans', {
        method: 'POST',
        token,
        body: { title: createTitle, note: createNote, targetCalories: Number(createTargetCalories) }
      });
      setMessage('План создан');
      setCreateTitle('');
      setCreateNote('');
      setCreateTargetCalories('2000');
      setSelectedPlanId(created.id);
      await loadPlans();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось создать план');
    }
  }

  async function savePlan() {
    if (!token || !selectedPlan) return;
    setError('');
    setMessage('');
    try {
      await apiRequest(`/plans/${selectedPlan.id}`, {
        method: 'PUT',
        token,
        body: { title: planTitle, note: planNote, targetCalories: Number(planTargetCalories) }
      });
      setMessage('План сохранен');
      await loadPlans();
      await loadPlan(selectedPlan.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось сохранить план');
    }
  }

  async function addMeal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token || !selectedPlan) return;
    setError('');
    try {
      await apiRequest(`/plans/${selectedPlan.id}/meals`, { method: 'POST', token, body: { title: mealTitle } });
      setMealTitle('');
      await loadPlan(selectedPlan.id);
      await loadPlans();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось добавить прием пищи');
    }
  }

  async function addItem(mealId: number) {
    if (!token || !selectedPlan) return;
    const form = itemForms[mealId] ?? { foodItemId: '', grams: '100' };
    setError('');
    try {
      await apiRequest(`/meals/${mealId}/items`, {
        method: 'POST',
        token,
        body: { foodItemId: Number(form.foodItemId), grams: Number(form.grams) }
      });
      setItemForms({ ...itemForms, [mealId]: { foodItemId: '', grams: '100' } });
      await loadPlan(selectedPlan.id);
      await loadPlans();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось добавить пункт');
    }
  }

  async function removeItem(itemId: number) {
    if (!token || !selectedPlan) return;
    await apiRequest(`/items/${itemId}`, { method: 'DELETE', token });
    await loadPlan(selectedPlan.id);
    await loadPlans();
  }

  async function removeMeal(mealId: number) {
    if (!token || !selectedPlan) return;
    await apiRequest(`/meals/${mealId}`, { method: 'DELETE', token });
    await loadPlan(selectedPlan.id);
    await loadPlans();
  }

  async function archiveOrRestore() {
    if (!token || !selectedPlan) return;
    const action = status === 'active' ? 'archive' : 'restore';
    await apiRequest(`/plans/${selectedPlan.id}/${action}`, { method: 'PATCH', token });
    setSelectedPlanId(null);
    setSelectedPlan(null);
    await loadPlans();
    router.refresh();
  }

  async function deletePlan() {
    if (!token || !selectedPlan) return;
    await apiRequest(`/plans/${selectedPlan.id}`, { method: 'DELETE', token });
    setSelectedPlanId(null);
    setSelectedPlan(null);
    await loadPlans();
  }

  const caloriesPercent = selectedPlan ? percent(selectedPlan.totals.calories, selectedPlan.targetCalories) : 0;

  return (
    <div className="grid gap-6 lg:grid-cols-[0.42fr_0.58fr]">
      <section className="space-y-6">
        <div className="rounded-3xl bg-white p-6 shadow-sm">
          <h1 className="text-3xl font-bold text-slate-950">{title}</h1>
          <p className="mt-2 text-slate-600">
            {status === 'active'
              ? 'Составляйте шаблоны питания. Выполнение по дням находится во вкладке «Диета».'
              : 'Здесь хранятся планы, которые убраны из рабочего списка.'}
          </p>
        </div>

        {status === 'active' && (
          <form onSubmit={createPlan} className="rounded-3xl bg-white p-6 shadow-sm">
            <h2 className="text-xl font-bold text-slate-950">Новый план</h2>
            <label className="mt-4 block">
              <span className="text-sm font-medium text-slate-700">Название</span>
              <input value={createTitle} onChange={(event) => setCreateTitle(event.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-4 py-3" required />
            </label>
            <label className="mt-4 block">
              <span className="text-sm font-medium text-slate-700">Лимит ккал</span>
              <input value={createTargetCalories} onChange={(event) => setCreateTargetCalories(event.target.value)} type="number" min="0" step="1" className="mt-1 w-full rounded-xl border border-slate-300 px-4 py-3" />
            </label>
            <label className="mt-4 block">
              <span className="text-sm font-medium text-slate-700">Заметка</span>
              <textarea value={createNote} onChange={(event) => setCreateNote(event.target.value)} className="mt-1 h-24 w-full rounded-xl border border-slate-300 px-4 py-3" />
            </label>
            <button className="mt-4 rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white hover:bg-blue-700">Создать</button>
          </form>
        )}

        <div className="rounded-3xl bg-white p-6 shadow-sm">
          <h2 className="text-xl font-bold text-slate-950">Список</h2>
          <div className="mt-4 space-y-3">
            {plans.map((plan) => (
              <button
                key={plan.id}
                onClick={() => setSelectedPlanId(plan.id)}
                className={`w-full rounded-2xl border p-4 text-left transition ${selectedPlanId === plan.id ? 'border-blue-500 bg-blue-50' : 'border-slate-200 hover:bg-slate-50'}`}
              >
                <p className="font-semibold text-slate-950">{plan.title}</p>
                <p className="mt-1 text-sm text-slate-600">{plan.totals.totalItems} позиций · {numberText(plan.totals.calories)} из {numberText(plan.targetCalories)} ккал</p>
              </button>
            ))}
            {!plans.length && <p className="rounded-2xl bg-slate-50 p-4 text-sm text-slate-500">Планов нет</p>}
          </div>
        </div>
      </section>

      <section className="rounded-3xl bg-white p-6 shadow-sm">
        {selectedPlan ? (
          <div className="space-y-6">
            <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
              <div>
                <h2 className="text-2xl font-bold text-slate-950">{selectedPlan.title}</h2>
                <p className="mt-1 text-sm text-slate-600">
                  {numberText(selectedPlan.totals.calories)} из {numberText(selectedPlan.targetCalories)} ккал · Б {numberText(selectedPlan.totals.proteins)} · Ж {numberText(selectedPlan.totals.fats)} · У {numberText(selectedPlan.totals.carbohydrates)}
                </p>
                <div className="mt-3 h-3 overflow-hidden rounded-full bg-slate-100">
                  <div className="h-full rounded-full bg-blue-600" style={{ width: `${caloriesPercent}%` }} />
                </div>
              </div>
              <div className="flex gap-2">
                <button onClick={archiveOrRestore} className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium hover:bg-slate-100">{status === 'active' ? 'В архив' : 'Вернуть'}</button>
                <button onClick={deletePlan} className="rounded-xl border border-red-200 px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-50">Удалить</button>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 p-5">
              <div className="grid gap-4 md:grid-cols-3">
                <label className="block md:col-span-1">
                  <span className="text-sm font-medium text-slate-700">Название</span>
                  <input value={planTitle} onChange={(event) => setPlanTitle(event.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-4 py-3" />
                </label>
                <label className="block">
                  <span className="text-sm font-medium text-slate-700">Лимит ккал</span>
                  <input value={planTargetCalories} onChange={(event) => setPlanTargetCalories(event.target.value)} type="number" min="0" step="1" className="mt-1 w-full rounded-xl border border-slate-300 px-4 py-3" />
                </label>
                <label className="block">
                  <span className="text-sm font-medium text-slate-700">Заметка</span>
                  <input value={planNote} onChange={(event) => setPlanNote(event.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-4 py-3" />
                </label>
              </div>
              <button onClick={savePlan} className="mt-4 rounded-xl bg-slate-950 px-5 py-3 font-semibold text-white hover:bg-slate-800">Сохранить описание</button>
            </div>

            {status === 'active' && (
              <form onSubmit={addMeal} className="grid gap-3 md:grid-cols-[1fr_auto]">
                <input value={mealTitle} onChange={(event) => setMealTitle(event.target.value)} placeholder="Например: Завтрак" className="rounded-xl border border-slate-300 px-4 py-3" required />
                <button className="rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white hover:bg-blue-700">Добавить прием</button>
              </form>
            )}

            <div className="space-y-4">
              {selectedPlan.meals?.map((meal) => {
                const form = itemForms[meal.id] ?? { foodItemId: '', grams: '100' };
                return (
                  <div key={meal.id} className="rounded-2xl border border-slate-200 p-5">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <h3 className="text-xl font-bold text-slate-950">{meal.title}</h3>
                        <p className="text-sm text-slate-600">{numberText(meal.totals.calories)} ккал · {meal.items.length} позиций</p>
                      </div>
                      {status === 'active' && <button onClick={() => removeMeal(meal.id)} className="text-sm font-medium text-red-600 hover:text-red-700">Удалить прием</button>}
                    </div>

                    <div className="mt-4 space-y-2">
                      {meal.items.map((item) => (
                        <div key={item.id} className="flex flex-col gap-2 rounded-xl bg-slate-50 p-4 sm:flex-row sm:items-center sm:justify-between">
                          <div>
                            <p className="font-semibold text-slate-950">{item.name} — {numberText(item.grams)} г</p>
                            <p className="text-sm text-slate-600">{numberText(item.nutrition.calories)} ккал · Б {numberText(item.nutrition.proteins)} · Ж {numberText(item.nutrition.fats)} · У {numberText(item.nutrition.carbohydrates)}</p>
                          </div>
                          {status === 'active' && <button onClick={() => removeItem(item.id)} className="text-sm font-medium text-red-600 hover:text-red-700">Убрать</button>}
                        </div>
                      ))}
                    </div>

                    {status === 'active' && (
                      <div className="mt-4 grid gap-3 md:grid-cols-[1fr_150px_auto]">
                        <select value={form.foodItemId} onChange={(event) => setItemForms({ ...itemForms, [meal.id]: { ...form, foodItemId: event.target.value } })} className="rounded-xl border border-slate-300 px-4 py-3">
                          <option value="">Выберите продукт или блюдо</option>
                          {foods.map((food) => <option key={food.id} value={food.id}>{food.name}</option>)}
                        </select>
                        <input value={form.grams} onChange={(event) => setItemForms({ ...itemForms, [meal.id]: { ...form, grams: event.target.value } })} type="number" min="1" step="1" className="rounded-xl border border-slate-300 px-4 py-3" />
                        <button onClick={() => addItem(meal.id)} className="rounded-xl border border-slate-300 px-5 py-3 font-semibold hover:bg-slate-100">Добавить</button>
                      </div>
                    )}
                  </div>
                );
              })}
              {!selectedPlan.meals?.length && <p className="rounded-2xl bg-slate-50 p-6 text-center text-slate-500">В плане пока нет приемов пищи</p>}
            </div>

            {message && <div className="rounded-xl bg-green-50 px-4 py-3 text-sm text-green-700">{message}</div>}
            {error && <div className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
          </div>
        ) : (
          <div className="rounded-2xl bg-slate-50 p-8 text-center text-slate-500">{selectedSummary ? 'Загрузка плана...' : 'Выберите план из списка'}</div>
        )}
      </section>
    </div>
  );
}
