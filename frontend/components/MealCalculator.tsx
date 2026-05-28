'use client';

import { FormEvent, useEffect, useMemo, useState } from 'react';
import { apiRequest } from '@/lib/api';
import { numberText } from '@/lib/format';
import { useAuth } from './AuthProvider';
import type { FoodItem, Nutrition } from '@/types';

type CalculatorRow = {
  localId: number;
  foodItemId: string;
  grams: string;
};

type CalculatedItem = {
  foodItemId: number;
  name: string;
  type: 'PRODUCT' | 'DISH';
  category: string;
  grams: number;
  nutrition: Nutrition;
};

type CalculatorResult = {
  items: CalculatedItem[];
  totals: Nutrition;
};

const initialRows: CalculatorRow[] = [{ localId: 1, foodItemId: '', grams: '100' }];

export function MealCalculator() {
  const { token } = useAuth();
  const [foods, setFoods] = useState<FoodItem[]>([]);
  const [rows, setRows] = useState<CalculatorRow[]>(initialRows);
  const [result, setResult] = useState<CalculatorResult | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState('');

  useEffect(() => {
    apiRequest<FoodItem[]>('/foods')
      .then(setFoods)
      .catch(() => setFoods([]));
  }, []);

  const filteredFoods = useMemo(() => {
    const text = filter.trim().toLowerCase();
    if (!text) return foods;
    return foods.filter((food) => `${food.name} ${food.category}`.toLowerCase().includes(text));
  }, [foods, filter]);

  function updateRow(localId: number, patch: Partial<CalculatorRow>) {
    setRows((current) => current.map((row) => (row.localId === localId ? { ...row, ...patch } : row)));
    setResult(null);
  }

  function addRow() {
    setRows((current) => [
      ...current,
      { localId: Date.now(), foodItemId: '', grams: '100' }
    ]);
    setResult(null);
  }

  function removeRow(localId: number) {
    setRows((current) => current.length === 1 ? current : current.filter((row) => row.localId !== localId));
    setResult(null);
  }

  async function calculate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token) return;
    setError('');
    setBusy(true);

    const payload = rows
      .map((row) => ({ foodItemId: Number(row.foodItemId), grams: Number(row.grams) }))
      .filter((row) => row.foodItemId > 0 && row.grams > 0);

    if (!payload.length) {
      setError('Добавьте хотя бы один продукт или блюдо');
      setBusy(false);
      return;
    }

    try {
      const calculated = await apiRequest<CalculatorResult>('/calculator/calculate', {
        method: 'POST',
        token,
        body: { items: payload }
      });
      setResult(calculated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось выполнить расчет');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
      <section className="rounded-3xl bg-white p-6 shadow-sm">
        <h1 className="text-3xl font-bold text-slate-950">Калькулятор приема пищи</h1>
        <p className="mt-2 text-slate-600">Добавьте продукты или блюда, укажите массу и получите расчет калорий, белков, жиров и углеводов.</p>

        <label className="mt-6 block">
          <span className="text-sm font-medium text-slate-700">Фильтр каталога</span>
          <input
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
            placeholder="Например: рис, банан, творог"
            className="mt-1 w-full rounded-xl border border-slate-300 px-4 py-3"
          />
        </label>

        <form onSubmit={calculate} className="mt-6 space-y-4">
          {rows.map((row, index) => (
            <div key={row.localId} className="rounded-2xl border border-slate-200 p-4">
              <div className="flex items-center justify-between gap-3">
                <p className="font-semibold text-slate-950">Позиция {index + 1}</p>
                {rows.length > 1 && (
                  <button type="button" onClick={() => removeRow(row.localId)} className="text-sm font-medium text-red-700">
                    Убрать
                  </button>
                )}
              </div>

              <div className="mt-3 grid gap-3 md:grid-cols-[1fr_130px]">
                <label className="block">
                  <span className="text-sm font-medium text-slate-700">Продукт или блюдо</span>
                  <select
                    value={row.foodItemId}
                    onChange={(event) => updateRow(row.localId, { foodItemId: event.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-4 py-3"
                    required
                  >
                    <option value="">Выберите из каталога</option>
                    {filteredFoods.map((food) => (
                      <option key={food.id} value={food.id}>
                        {food.name} · {food.caloriesPer100g} ккал / 100 г
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className="text-sm font-medium text-slate-700">Граммы</span>
                  <input
                    value={row.grams}
                    onChange={(event) => updateRow(row.localId, { grams: event.target.value })}
                    type="number"
                    min="1"
                    step="1"
                    className="mt-1 w-full rounded-xl border border-slate-300 px-4 py-3"
                    required
                  />
                </label>
              </div>
            </div>
          ))}

          {error && <div className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={addRow} className="rounded-xl border border-slate-300 px-5 py-3 font-semibold text-slate-700 hover:bg-slate-100">
              Добавить позицию
            </button>
            <button disabled={busy} className="rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white hover:bg-blue-700 disabled:opacity-60">
              {busy ? 'Расчет...' : 'Рассчитать'}
            </button>
          </div>
        </form>
      </section>

      <section className="rounded-3xl bg-white p-6 shadow-sm">
        <h2 className="text-2xl font-bold text-slate-950">Результат</h2>
        {!result ? (
          <div className="mt-6 rounded-2xl bg-slate-50 p-6 text-center text-slate-500">
            Расчет появится после добавления позиций.
          </div>
        ) : (
          <div className="mt-6 space-y-5">
            <div className="rounded-2xl bg-blue-50 p-5">
              <p className="text-sm font-medium text-blue-700">Итого за прием</p>
              <p className="mt-2 text-3xl font-bold text-slate-950">{numberText(result.totals.calories)} ккал</p>
              <p className="mt-2 text-slate-700">
                Б {numberText(result.totals.proteins)} · Ж {numberText(result.totals.fats)} · У {numberText(result.totals.carbohydrates)}
              </p>
            </div>

            <div className="overflow-hidden rounded-2xl border border-slate-200">
              {result.items.map((item) => (
                <div key={`${item.foodItemId}-${item.grams}-${item.name}`} className="border-b border-slate-200 p-4 last:border-b-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold text-slate-950">{item.name}</p>
                      <p className="text-sm text-slate-500">{numberText(item.grams)} г · {item.type === 'PRODUCT' ? 'Продукт' : 'Блюдо'}</p>
                    </div>
                    <p className="font-semibold text-slate-950">{numberText(item.nutrition.calories)} ккал</p>
                  </div>
                  <p className="mt-2 text-sm text-slate-600">
                    Б {numberText(item.nutrition.proteins)} · Ж {numberText(item.nutrition.fats)} · У {numberText(item.nutrition.carbohydrates)}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
