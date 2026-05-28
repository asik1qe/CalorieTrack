'use client';

import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from './AuthProvider';
import type { DietDay, DietDaySummary, DietPlan, FoodItem, DietDayMeal, DietDayItem } from '@/types';
import { apiRequest } from '@/lib/api';
import { numberText, progressText } from '@/lib/format';

const weekDays = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

function todayText() {
  return new Date().toISOString().slice(0, 10);
}

function monthText(date: string) {
  return date.slice(0, 7);
}

function percent(value: number, total: number) {
  if (!total || total <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((value / total) * 100)));
}

function calendarDays(month: string) {
  const [year, monthNumber] = month.split('-').map(Number);
  const first = new Date(Date.UTC(year, monthNumber - 1, 1));
  const startOffset = (first.getUTCDay() + 6) % 7;
  const daysInMonth = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  const days: Array<{ date: string; day: number; inMonth: boolean }> = [];

  for (let i = 0; i < startOffset; i += 1) {
    days.push({ date: '', day: 0, inMonth: false });
  }
  for (let day = 1; day <= daysInMonth; day += 1) {
    days.push({ date: `${month}-${String(day).padStart(2, '0')}`, day, inMonth: true });
  }
  while (days.length % 7 !== 0) {
    days.push({ date: '', day: 0, inMonth: false });
  }
  return days;
}

function shiftMonth(month: string, diff: number) {
  const [year, monthNumber] = month.split('-').map(Number);
  const date = new Date(Date.UTC(year, monthNumber - 1 + diff, 1));
  return date.toISOString().slice(0, 7);
}

function monthTitle(month: string) {
  const [year, monthNumber] = month.split('-').map(Number);
  return new Intl.DateTimeFormat('ru-RU', { month: 'long', year: 'numeric' }).format(new Date(Date.UTC(year, monthNumber - 1, 1)));
}

function caloriesStatus(day: DietDay | null) {
  if (!day || !day.targetCalories) return 'Лимит не задан';
  const diff = Math.round(day.targetCalories - day.totals.calories);
  if (diff > 0) return `Осталось ${numberText(diff)} ккал`;
  if (diff < 0) return `Превышение ${numberText(Math.abs(diff))} ккал`;
  return 'Лимит выполнен точно';
}

function summaryFromDay(day: DietDay): DietDaySummary {
  return {
    date: day.date,
    planTitle: day.assignedPlan?.title ?? null,
    targetCalories: day.targetCalories,
    totals: day.totals,
    caloriesExceeded: day.caloriesExceeded
  };
}

function recalcMeal(meal: DietDayMeal): DietDayMeal {
  return {
    ...meal,
    totals: {
      ...meal.totals,
      totalItems: meal.items.length,
      doneItems: meal.items.filter((item) => item.isDone).length
    }
  };
}

function recalcDayProgress(day: DietDay): DietDay {
  const assignedMeals = day.assignedPlan?.meals.map(recalcMeal) ?? [];
  const extraMeals = day.extraMeals.map(recalcMeal);
  const doneItems = assignedMeals.reduce((sum, meal) => sum + meal.totals.doneItems, 0) + extraMeals.reduce((sum, meal) => sum + meal.totals.doneItems, 0);
  const totalItems = assignedMeals.reduce((sum, meal) => sum + meal.totals.totalItems, 0) + extraMeals.reduce((sum, meal) => sum + meal.totals.totalItems, 0);

  return {
    ...day,
    assignedPlan: day.assignedPlan ? { ...day.assignedPlan, meals: assignedMeals, totals: { ...day.assignedPlan.totals, doneItems: assignedMeals.reduce((sum, meal) => sum + meal.totals.doneItems, 0), totalItems: assignedMeals.reduce((sum, meal) => sum + meal.totals.totalItems, 0) } } : null,
    extraMeals,
    totals: { ...day.totals, doneItems, totalItems }
  };
}

function toggleItemLocally(day: DietDay, section: 'plan' | 'extra', itemId: number, isDone: boolean): DietDay {
  const nextDay: DietDay = {
    ...day,
    assignedPlan: day.assignedPlan ? {
      ...day.assignedPlan,
      meals: day.assignedPlan.meals.map((meal) => ({
        ...meal,
        items: section === 'plan' ? meal.items.map((item) => item.id === itemId ? { ...item, isDone } : item) : meal.items
      }))
    } : null,
    extraMeals: day.extraMeals.map((meal) => ({
      ...meal,
      items: section === 'extra' ? meal.items.map((item) => item.id === itemId ? { ...item, isDone } : item) : meal.items
    }))
  };
  return recalcDayProgress(nextDay);
}

function FoodRows({
  meal,
  onToggle,
  onRemove,
  removable,
  isPending
}: {
  meal: DietDayMeal;
  onToggle: (item: DietDayItem) => void;
  onRemove?: (item: DietDayItem) => void;
  removable?: boolean;
  isPending?: (item: DietDayItem) => boolean;
}) {
  return (
    <div className="space-y-2">
      {meal.items.map((item) => {
        const pending = Boolean(isPending?.(item));
        return (
        <div key={item.id} className={`flex flex-col gap-3 rounded-xl bg-slate-50 p-4 transition sm:flex-row sm:items-center sm:justify-between ${pending ? 'opacity-60' : ''}`}>
          <label className={`flex min-w-0 flex-1 items-start gap-3 ${pending ? 'cursor-wait' : 'cursor-pointer'}`}>
            <input type="checkbox" checked={item.isDone} disabled={pending} onChange={() => onToggle(item)} className="mt-1 h-5 w-5 rounded border-slate-300 disabled:cursor-wait" />
            <span className="min-w-0">
              <span className={`block font-semibold ${item.isDone ? 'text-slate-400 line-through' : 'text-slate-950'}`}>{item.name} — {numberText(item.grams)} г</span>
              <span className="mt-1 block text-sm text-slate-600">{numberText(item.nutrition.calories)} ккал · Б {numberText(item.nutrition.proteins)} · Ж {numberText(item.nutrition.fats)} · У {numberText(item.nutrition.carbohydrates)}</span>
            </span>
          </label>
          {removable && onRemove && (
            <button type="button" disabled={pending} onClick={() => onRemove(item)} className="text-sm font-medium text-red-600 hover:text-red-700 disabled:cursor-wait disabled:opacity-50">Убрать</button>
          )}
        </div>
        );
      })}
    </div>
  );
}

export function DietWorkspace() {
  const { token } = useAuth();
  const [foods, setFoods] = useState<FoodItem[]>([]);
  const [plans, setPlans] = useState<DietPlan[]>([]);
  const [month, setMonth] = useState(monthText(todayText()));
  const [selectedDate, setSelectedDate] = useState(todayText());
  const [summaries, setSummaries] = useState<DietDaySummary[]>([]);
  const [day, setDay] = useState<DietDay | null>(null);
  const [selectedPlanId, setSelectedPlanId] = useState('');
  const [extraMealTitle, setExtraMealTitle] = useState('');
  const [extraForms, setExtraForms] = useState<Record<number, { foodItemId: string; grams: string }>>({});
  const [error, setError] = useState('');
  const pendingRef = useRef<Set<string>>(new Set());
  const [pendingVersion, setPendingVersion] = useState(0);

  const summaryMap = useMemo(() => new Map(summaries.map((summary) => [summary.date, summary])), [summaries]);
  const donePercent = day ? percent(day.totals.doneItems, day.totals.totalItems) : 0;
  const caloriesPercent = day ? percent(day.totals.calories, day.targetCalories) : 0;
  const overLimit = Boolean(day?.caloriesExceeded);

  function isPending(key: string) {
    void pendingVersion;
    return pendingRef.current.has(key);
  }

  function startPending(key: string) {
    if (pendingRef.current.has(key)) return false;
    pendingRef.current.add(key);
    setPendingVersion((value) => value + 1);
    return true;
  }

  function finishPending(key: string) {
    pendingRef.current.delete(key);
    setPendingVersion((value) => value + 1);
  }

  function applyDay(nextDay: DietDay) {
    setDay(nextDay);
    setSummaries((current) => {
      const nextSummary = summaryFromDay(nextDay);
      const exists = current.some((summary) => summary.date === nextDay.date);
      if (!exists) return [...current, nextSummary];
      return current.map((summary) => summary.date === nextDay.date ? nextSummary : summary);
    });
  }

  async function loadBase() {
    if (!token) return;
    const [foodResult, planResult] = await Promise.all([
      apiRequest<FoodItem[]>('/foods'),
      apiRequest<DietPlan[]>('/plans?status=active', { token })
    ]);
    setFoods(foodResult);
    setPlans(planResult);
  }

  async function loadMonth() {
    if (!token) return;
    const result = await apiRequest<DietDaySummary[]>(`/diet/days?month=${month}`, { token });
    setSummaries(result);
  }

  async function loadDay(date = selectedDate) {
    if (!token) return;
    const result = await apiRequest<DietDay>(`/diet/day?date=${date}`, { token });
    setDay(result);
    setSelectedPlanId(result.assignedPlan ? String(result.assignedPlan.id) : '');
  }

  async function refreshAll(date = selectedDate) {
    await loadMonth();
    await loadDay(date);
  }

  useEffect(() => {
    loadBase().catch((err) => setError(err instanceof Error ? err.message : 'Не удалось загрузить данные'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  useEffect(() => {
    loadMonth().catch((err) => setError(err instanceof Error ? err.message : 'Не удалось загрузить календарь'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [month, token]);

  useEffect(() => {
    loadDay().catch((err) => setError(err instanceof Error ? err.message : 'Не удалось загрузить день'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDate, token]);

  async function assignPlan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token) return;
    const key = 'assign-plan';
    if (!startPending(key)) return;
    setError('');
    try {
      const result = await apiRequest<DietDay>('/diet/day', {
        method: 'PUT',
        token,
        body: { date: selectedDate, planId: selectedPlanId ? Number(selectedPlanId) : null }
      });
      applyDay(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось назначить диету');
    } finally {
      finishPending(key);
    }
  }

  async function togglePlanItem(item: DietDayItem) {
    if (!token || !day) return;
    const key = `plan-${item.id}`;
    if (!startPending(key)) return;
    const nextValue = !item.isDone;
    const previousDay = day;
    applyDay(toggleItemLocally(day, 'plan', item.id, nextValue));
    setError('');
    try {
      const result = await apiRequest<DietDay>(`/diet/day/plan-items/${item.id}`, {
        method: 'PUT',
        token,
        body: { date: selectedDate, isDone: nextValue }
      });
      applyDay(result);
    } catch (err) {
      applyDay(previousDay);
      setError(err instanceof Error ? err.message : 'Не удалось обновить пункт диеты');
    } finally {
      finishPending(key);
    }
  }

  async function addExtraMeal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token || !extraMealTitle.trim()) return;
    const key = 'add-extra-meal';
    if (!startPending(key)) return;
    setError('');
    try {
      const result = await apiRequest<DietDay>('/diet/day/meals', {
        method: 'POST',
        token,
        body: { date: selectedDate, title: extraMealTitle.trim() }
      });
      applyDay(result);
      setExtraMealTitle('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось добавить прием');
    } finally {
      finishPending(key);
    }
  }

  async function removeExtraMeal(mealId: number) {
    if (!token) return;
    const key = `remove-meal-${mealId}`;
    if (!startPending(key)) return;
    setError('');
    try {
      const result = await apiRequest<DietDay>(`/diet/day/meals/${mealId}`, { method: 'DELETE', token, body: { date: selectedDate } });
      applyDay(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось удалить прием');
    } finally {
      finishPending(key);
    }
  }

  async function addExtraItem(mealId: number) {
    if (!token) return;
    const form = extraForms[mealId] ?? { foodItemId: '', grams: '100' };
    if (!form.foodItemId || Number(form.grams) <= 0) {
      setError('Выберите продукт и укажите массу больше 0');
      return;
    }
    const key = `add-extra-item-${mealId}`;
    if (!startPending(key)) return;
    setError('');
    try {
      const result = await apiRequest<DietDay>(`/diet/day/meals/${mealId}/items`, {
        method: 'POST',
        token,
        body: { date: selectedDate, foodItemId: Number(form.foodItemId), grams: Number(form.grams) }
      });
      applyDay(result);
      setExtraForms({ ...extraForms, [mealId]: { foodItemId: '', grams: '100' } });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось добавить продукт');
    } finally {
      finishPending(key);
    }
  }

  async function toggleExtraItem(item: DietDayItem) {
    if (!token || !day) return;
    const key = `extra-${item.id}`;
    if (!startPending(key)) return;
    const nextValue = !item.isDone;
    const previousDay = day;
    applyDay(toggleItemLocally(day, 'extra', item.id, nextValue));
    setError('');
    try {
      const result = await apiRequest<DietDay>(`/diet/day/extra-items/${item.id}`, {
        method: 'PUT',
        token,
        body: { date: selectedDate, isDone: nextValue }
      });
      applyDay(result);
    } catch (err) {
      applyDay(previousDay);
      setError(err instanceof Error ? err.message : 'Не удалось обновить пункт');
    } finally {
      finishPending(key);
    }
  }

  async function removeExtraItem(item: DietDayItem) {
    if (!token) return;
    const key = `remove-extra-${item.id}`;
    if (!startPending(key)) return;
    setError('');
    try {
      const result = await apiRequest<DietDay>(`/diet/day/extra-items/${item.id}`, { method: 'DELETE', token, body: { date: selectedDate } });
      applyDay(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось удалить продукт');
    } finally {
      finishPending(key);
    }
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[420px_minmax(0,1fr)]">
      <section className="space-y-6">
        <div className="rounded-3xl bg-white p-6 shadow-sm">
          <h1 className="text-3xl font-bold text-slate-950">Диета</h1>
          <p className="mt-2 text-slate-600">Выберите день, назначьте план и отмечайте питание в формате списка задач.</p>
        </div>

        <div className="rounded-3xl bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <button onClick={() => setMonth(shiftMonth(month, -1))} className="rounded-xl border border-slate-300 px-3 py-2 hover:bg-slate-100">←</button>
            <h2 className="text-lg font-bold capitalize text-slate-950">{monthTitle(month)}</h2>
            <button onClick={() => setMonth(shiftMonth(month, 1))} className="rounded-xl border border-slate-300 px-3 py-2 hover:bg-slate-100">→</button>
          </div>

          <div className="mt-5 grid grid-cols-7 gap-2 text-center text-xs font-semibold text-slate-500">
            {weekDays.map((dayName) => <div key={dayName}>{dayName}</div>)}
          </div>
          <div className="mt-2 grid grid-cols-7 gap-2">
            {calendarDays(month).map((cell, index) => {
              const summary = cell.date ? summaryMap.get(cell.date) : null;
              const active = cell.date === selectedDate;
              return (
                <button
                  key={`${cell.date}-${index}`}
                  disabled={!cell.inMonth}
                  onClick={() => cell.date && setSelectedDate(cell.date)}
                  className={`min-h-20 rounded-2xl border p-2 text-left transition ${!cell.inMonth ? 'border-transparent bg-transparent' : active ? 'border-blue-600 bg-blue-50' : summary?.caloriesExceeded ? 'border-red-200 bg-red-50 hover:bg-red-100' : summary ? 'border-blue-100 bg-slate-50 hover:bg-slate-100' : 'border-slate-200 bg-white hover:bg-slate-50'}`}
                >
                  {cell.inMonth && (
                    <>
                      <span className="font-semibold text-slate-900">{cell.day}</span>
                      {summary && <span className="mt-1 block truncate text-[11px] text-slate-600">{summary.planTitle ?? 'Без плана'}</span>}
                      {summary && <span className={`mt-1 block text-[11px] ${summary.caloriesExceeded ? 'text-red-700' : 'text-blue-700'}`}>{numberText(summary.totals.calories)} ккал</span>}
                    </>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <section className="space-y-6">
        <div className="rounded-3xl bg-white p-6 shadow-sm">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <p className="text-sm font-semibold uppercase tracking-wide text-blue-600">{selectedDate}</p>
              <h2 className="mt-1 text-2xl font-bold text-slate-950">{day?.assignedPlan?.title ?? 'Диета не назначена'}</h2>
              <p className="mt-1 text-sm text-slate-600">{caloriesStatus(day)}</p>
            </div>
            <form onSubmit={assignPlan} className="flex flex-col gap-2 sm:flex-row">
              <select value={selectedPlanId} onChange={(event) => setSelectedPlanId(event.target.value)} className="rounded-xl border border-slate-300 px-4 py-3">
                <option value="">Без назначенной диеты</option>
                {plans.map((plan) => <option key={plan.id} value={plan.id}>{plan.title}</option>)}
              </select>
              <button disabled={isPending('assign-plan')} className="rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white hover:bg-blue-700 disabled:cursor-wait disabled:opacity-60">Назначить</button>
            </form>
          </div>

          <div className="mt-5 grid gap-4 md:grid-cols-2">
            <div>
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium text-slate-700">Выполнение</span>
                <span className="text-slate-500">{progressText(day?.totals.doneItems, day?.totals.totalItems)}</span>
              </div>
              <div className="mt-2 h-3 overflow-hidden rounded-full bg-slate-100">
                <div className="h-full rounded-full bg-blue-600" style={{ width: `${donePercent}%` }} />
              </div>
            </div>
            <div>
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium text-slate-700">Калории</span>
                <span className={overLimit ? 'text-red-700' : 'text-slate-500'}>{numberText(day?.totals.calories ?? 0)} из {numberText(day?.targetCalories ?? 0)} ккал</span>
              </div>
              <div className="mt-2 h-3 overflow-hidden rounded-full bg-slate-100">
                <div className={`h-full rounded-full ${overLimit ? 'bg-red-600' : 'bg-green-600'}`} style={{ width: `${caloriesPercent}%` }} />
              </div>
            </div>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-4">
            <div className="rounded-2xl bg-slate-50 p-4"><p className="text-sm text-slate-500">Ккал</p><p className="text-xl font-bold text-slate-950">{numberText(day?.totals.calories ?? 0)}</p></div>
            <div className="rounded-2xl bg-slate-50 p-4"><p className="text-sm text-slate-500">Белки</p><p className="text-xl font-bold text-slate-950">{numberText(day?.totals.proteins ?? 0)}</p></div>
            <div className="rounded-2xl bg-slate-50 p-4"><p className="text-sm text-slate-500">Жиры</p><p className="text-xl font-bold text-slate-950">{numberText(day?.totals.fats ?? 0)}</p></div>
            <div className="rounded-2xl bg-slate-50 p-4"><p className="text-sm text-slate-500">Углеводы</p><p className="text-xl font-bold text-slate-950">{numberText(day?.totals.carbohydrates ?? 0)}</p></div>
          </div>
        </div>

        {day?.assignedPlan ? (
          <div className="rounded-3xl bg-white p-6 shadow-sm">
            <h2 className="text-2xl font-bold text-slate-950">По назначенной диете</h2>
            <div className="mt-5 space-y-4">
              {day.assignedPlan.meals.map((meal) => (
                <div key={meal.id} className="rounded-2xl border border-slate-200 p-5">
                  <div className="mb-4 flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-xl font-bold text-slate-950">{meal.title}</h3>
                      <p className="text-sm text-slate-600">{numberText(meal.totals.calories)} ккал · {progressText(meal.totals.doneItems, meal.totals.totalItems)}</p>
                    </div>
                  </div>
                  <FoodRows meal={meal} onToggle={togglePlanItem} isPending={(item) => isPending(`plan-${item.id}`)} />
                </div>
              ))}
              {!day.assignedPlan.meals.length && <p className="rounded-2xl bg-slate-50 p-6 text-center text-slate-500">В назначенном плане пока нет приемов пищи</p>}
            </div>
          </div>
        ) : (
          <div className="rounded-3xl bg-white p-6 text-center text-slate-500 shadow-sm">Назначьте план, чтобы появились пункты диеты на выбранный день.</div>
        )}

        <div className="rounded-3xl bg-white p-6 shadow-sm">
          <h2 className="text-2xl font-bold text-slate-950">Дополнительные приемы</h2>
          <p className="mt-1 text-sm text-slate-600">Добавляйте продукты и блюда, которые съели вне назначенной диеты. Они учитываются в калориях и БЖУ.</p>
          <form onSubmit={addExtraMeal} className="mt-5 grid gap-3 sm:grid-cols-[1fr_auto]">
            <input value={extraMealTitle} onChange={(event) => setExtraMealTitle(event.target.value)} placeholder="Например: Перекус" className="rounded-xl border border-slate-300 px-4 py-3" required />
            <button disabled={isPending('add-extra-meal')} className="rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white hover:bg-blue-700 disabled:cursor-wait disabled:opacity-60">Добавить прием</button>
          </form>

          <div className="mt-5 space-y-4">
            {day?.extraMeals.map((meal) => {
              const form = extraForms[meal.id] ?? { foodItemId: '', grams: '100' };
              return (
                <div key={meal.id} className="rounded-2xl border border-slate-200 p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-xl font-bold text-slate-950">{meal.title}</h3>
                      <p className="text-sm text-slate-600">{numberText(meal.totals.calories)} ккал · {progressText(meal.totals.doneItems, meal.totals.totalItems)}</p>
                    </div>
                    <button type="button" disabled={isPending(`remove-meal-${meal.id}`)} onClick={() => removeExtraMeal(meal.id)} className="text-sm font-medium text-red-600 hover:text-red-700 disabled:cursor-wait disabled:opacity-50">Удалить прием</button>
                  </div>

                  <div className="mt-4">
                    <FoodRows meal={meal} onToggle={toggleExtraItem} onRemove={removeExtraItem} removable isPending={(item) => isPending(`extra-${item.id}`) || isPending(`remove-extra-${item.id}`)} />
                  </div>

                  <div className="mt-4 grid gap-3 md:grid-cols-[1fr_150px_auto]">
                    <select value={form.foodItemId} onChange={(event) => setExtraForms({ ...extraForms, [meal.id]: { ...form, foodItemId: event.target.value } })} className="rounded-xl border border-slate-300 px-4 py-3">
                      <option value="">Выберите продукт или блюдо</option>
                      {foods.map((food) => <option key={food.id} value={food.id}>{food.name}</option>)}
                    </select>
                    <input value={form.grams} onChange={(event) => setExtraForms({ ...extraForms, [meal.id]: { ...form, grams: event.target.value } })} type="number" min="1" step="1" className="rounded-xl border border-slate-300 px-4 py-3" />
                    <button type="button" disabled={isPending(`add-extra-item-${meal.id}`)} onClick={() => addExtraItem(meal.id)} className="rounded-xl border border-slate-300 px-5 py-3 font-semibold hover:bg-slate-100 disabled:cursor-wait disabled:opacity-50">Добавить</button>
                  </div>
                </div>
              );
            })}
            {!day?.extraMeals.length && <p className="rounded-2xl bg-slate-50 p-6 text-center text-slate-500">Дополнительных приемов пока нет</p>}
          </div>
        </div>

        {error && <div className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
      </section>
    </div>
  );
}
