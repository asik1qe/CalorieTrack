import express from 'express';
import cors from 'cors';
import { query } from './db.js';
import { createToken, hashPassword, requireAuth, verifyPassword, type AuthUser } from './auth.js';

const app = express();
const port = Number(process.env.PORT ?? 4000);
const allowedOrigins = (process.env.CORS_ORIGIN ?? 'http://localhost:3000,http://127.0.0.1:3000')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
      return;
    }
    callback(new Error('CORS origin is not allowed'));
  }
}));
app.use(express.json());

type FoodInput = {
  name?: string;
  type?: 'PRODUCT' | 'DISH';
  category?: string;
  caloriesPer100g?: number;
  proteinsPer100g?: number;
  fatsPer100g?: number;
  carbohydratesPer100g?: number;
};

type CalculatorRequestItem = {
  foodItemId: number;
  grams: number;
};

type CalculatedMealItem = {
  foodItemId: number;
  name: string;
  type: string;
  category: string;
  grams: number;
  nutrition: Nutrition;
};

type Nutrition = {
  calories: number;
  proteins: number;
  fats: number;
  carbohydrates: number;
};

const emptyNutrition: Nutrition = { calories: 0, proteins: 0, fats: 0, carbohydrates: 0 };

function normalizeName(value: string) {
  return value.trim().replace(/\s+/g, ' ').toLowerCase();
}

function readNumber(value: unknown, fallback = 0) {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function roundNutrition(value: number) {
  return Math.round(value * 10) / 10;
}

function addNutrition(left: Nutrition, right: Nutrition): Nutrition {
  return {
    calories: left.calories + right.calories,
    proteins: left.proteins + right.proteins,
    fats: left.fats + right.fats,
    carbohydrates: left.carbohydrates + right.carbohydrates
  };
}

function normalizeNutrition(value: Nutrition): Nutrition {
  return {
    calories: roundNutrition(value.calories),
    proteins: roundNutrition(value.proteins),
    fats: roundNutrition(value.fats),
    carbohydrates: roundNutrition(value.carbohydrates)
  };
}

function calcNutrition(food: any, grams: number): Nutrition {
  const ratio = grams / 100;
  return {
    calories: Number(food.calories_per_100g) * ratio,
    proteins: Number(food.proteins_per_100g) * ratio,
    fats: Number(food.fats_per_100g) * ratio,
    carbohydrates: Number(food.carbohydrates_per_100g) * ratio
  };
}

function mapFood(row: any) {
  return {
    id: Number(row.id),
    name: row.name,
    type: row.type,
    category: row.category,
    caloriesPer100g: Number(row.calories_per_100g),
    proteinsPer100g: Number(row.proteins_per_100g),
    fatsPer100g: Number(row.fats_per_100g),
    carbohydratesPer100g: Number(row.carbohydrates_per_100g),
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function validateRegistrationInput(name: string, email: string, password: string) {
  const errors: Record<string, string> = {};
  const cleanName = name.trim().replace(/\s+/g, ' ');
  const cleanEmail = email.trim().toLowerCase();
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const namePattern = /^[\p{L}\p{M}][\p{L}\p{M}\s'-]{1,59}$/u;

  if (!cleanName) errors.name = 'Введите имя';
  else if (cleanName.length < 2 || cleanName.length > 60) errors.name = 'Имя должно быть от 2 до 60 символов';
  else if (!namePattern.test(cleanName)) errors.name = 'Имя может содержать только буквы, пробелы, дефис и апостроф';

  if (!cleanEmail) errors.email = 'Введите email';
  else if (cleanEmail.length > 255 || !emailPattern.test(cleanEmail)) errors.email = 'Введите корректный email';

  if (!password) errors.password = 'Введите пароль';
  else if (password.length < 6 || password.length > 72) errors.password = 'Пароль должен быть от 6 до 72 символов';

  return { cleanName, cleanEmail, errors };
}

function hasErrors(errors: Record<string, string>) {
  return Object.keys(errors).length > 0;
}

function normalizeDate(value: unknown) {
  const raw = String(value ?? '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return null;
  return raw;
}

function normalizeMonth(value: unknown) {
  const raw = String(value ?? '').trim();
  if (!/^\d{4}-\d{2}$/.test(raw)) return null;
  return raw;
}

function nextMonth(month: string) {
  const [year, monthNumber] = month.split('-').map(Number);
  const date = new Date(Date.UTC(year, monthNumber, 1));
  return date.toISOString().slice(0, 7);
}

function formatPlanDetail(plan: any, mealRows: any[], itemRows: any[]) {
  const meals = mealRows.map((meal) => {
    const items = itemRows
      .filter((item) => Number(item.meal_id) === Number(meal.id))
      .map((item) => {
        const nutrition = normalizeNutrition(calcNutrition(item, Number(item.grams)));
        return {
          id: Number(item.id),
          foodItemId: Number(item.food_item_id),
          name: item.food_name,
          type: item.food_type,
          category: item.food_category,
          grams: Number(item.grams),
          nutrition
        };
      });

    const totals = items.reduce((sum, item) => addNutrition(sum, item.nutrition), emptyNutrition);

    return {
      id: Number(meal.id),
      title: meal.title,
      sortOrder: Number(meal.sort_order),
      items,
      totals: {
        ...normalizeNutrition(totals),
        totalItems: items.length
      }
    };
  });

  const totals = meals.reduce((sum, meal) => addNutrition(sum, meal.totals), emptyNutrition);
  const totalItems = meals.reduce((sum, meal) => sum + meal.totals.totalItems, 0);

  return {
    id: Number(plan.id),
    title: plan.title,
    note: plan.note,
    targetCalories: Number(plan.target_calories),
    status: plan.status,
    createdAt: plan.created_at,
    updatedAt: plan.updated_at,
    meals,
    totals: {
      ...normalizeNutrition(totals),
      totalItems
    }
  };
}

async function getPlanForUser(planId: number, userId: number) {
  const plan = await query('SELECT * FROM diet_plans WHERE id = $1 AND user_id = $2', [planId, userId]);
  return plan.rows[0] ?? null;
}

async function getMealForUser(mealId: number, userId: number) {
  const meal = await query(
    `SELECT m.* FROM diet_plan_meals m
     JOIN diet_plans p ON p.id = m.plan_id
     WHERE m.id = $1 AND p.user_id = $2`,
    [mealId, userId]
  );
  return meal.rows[0] ?? null;
}

async function ensureDietDay(userId: number, date: string) {
  const created = await query(
    `INSERT INTO diet_days (user_id, day_date)
     VALUES ($1, $2)
     ON CONFLICT (user_id, day_date) DO UPDATE SET updated_at = diet_days.updated_at
     RETURNING *`,
    [userId, date]
  );
  return created.rows[0];
}

async function loadDietDay(userId: number, date: string) {
  const dayResult = await query(
    `SELECT d.*, p.title AS plan_title, p.note AS plan_note, p.target_calories AS plan_target_calories, p.status AS plan_status
     FROM diet_days d
     LEFT JOIN diet_plans p ON p.id = d.diet_plan_id
     WHERE d.user_id = $1 AND d.day_date = $2`,
    [userId, date]
  );

  const day = dayResult.rows[0] ?? null;
  if (!day) {
    return {
      id: null,
      date,
      assignedPlan: null,
      extraMeals: [],
      totals: { ...emptyNutrition, doneItems: 0, totalItems: 0 },
      targetCalories: 0,
      caloriesExceeded: false
    };
  }

  let assignedPlan: any = null;
  let plannedTotals: Nutrition = { ...emptyNutrition };
  let plannedDoneItems = 0;
  let plannedTotalItems = 0;

  if (day.diet_plan_id) {
    const planMeals = await query('SELECT * FROM diet_plan_meals WHERE plan_id = $1 ORDER BY sort_order, id', [day.diet_plan_id]);
    const planItems = await query(
      `SELECT i.*, f.name AS food_name, f.type AS food_type, f.category AS food_category,
              f.calories_per_100g, f.proteins_per_100g, f.fats_per_100g, f.carbohydrates_per_100g,
              COALESCE(s.is_done, false) AS is_done
       FROM diet_plan_items i
       JOIN food_items f ON f.id = i.food_item_id
       JOIN diet_plan_meals m ON m.id = i.meal_id
       LEFT JOIN diet_day_plan_item_statuses s ON s.diet_plan_item_id = i.id AND s.diet_day_id = $2
       WHERE m.plan_id = $1
       ORDER BY m.sort_order, i.sort_order, i.id`,
      [day.diet_plan_id, day.id]
    );

    const meals = planMeals.rows.map((meal) => {
      const items = planItems.rows
        .filter((item) => Number(item.meal_id) === Number(meal.id))
        .map((item) => {
          const nutrition = normalizeNutrition(calcNutrition(item, Number(item.grams)));
          plannedTotals = addNutrition(plannedTotals, nutrition);
          plannedTotalItems += 1;
          if (item.is_done) plannedDoneItems += 1;
          return {
            id: Number(item.id),
            foodItemId: Number(item.food_item_id),
            name: item.food_name,
            type: item.food_type,
            category: item.food_category,
            grams: Number(item.grams),
            isDone: Boolean(item.is_done),
            nutrition
          };
        });
      const totals = items.reduce((sum, item) => addNutrition(sum, item.nutrition), emptyNutrition);
      return {
        id: Number(meal.id),
        title: meal.title,
        sortOrder: Number(meal.sort_order),
        items,
        totals: { ...normalizeNutrition(totals), totalItems: items.length, doneItems: items.filter((item) => item.isDone).length }
      };
    });

    assignedPlan = {
      id: Number(day.diet_plan_id),
      title: day.plan_title,
      note: day.plan_note,
      targetCalories: Number(day.plan_target_calories ?? 0),
      status: day.plan_status,
      meals,
      totals: { ...normalizeNutrition(plannedTotals), totalItems: plannedTotalItems, doneItems: plannedDoneItems }
    };
  }

  const extraMealsRows = await query('SELECT * FROM diet_day_extra_meals WHERE diet_day_id = $1 ORDER BY sort_order, id', [day.id]);
  const extraItemsRows = await query(
    `SELECT i.*, f.name AS food_name, f.type AS food_type, f.category AS food_category,
            f.calories_per_100g, f.proteins_per_100g, f.fats_per_100g, f.carbohydrates_per_100g
     FROM diet_day_extra_items i
     JOIN food_items f ON f.id = i.food_item_id
     WHERE i.meal_id = ANY($1::int[])
     ORDER BY i.sort_order, i.id`,
    [extraMealsRows.rows.map((meal) => Number(meal.id))]
  );

  let extraTotals: Nutrition = { ...emptyNutrition };
  let extraDoneItems = 0;
  let extraTotalItems = 0;

  const extraMeals = extraMealsRows.rows.map((meal) => {
    const items = extraItemsRows.rows
      .filter((item) => Number(item.meal_id) === Number(meal.id))
      .map((item) => {
        const nutrition = normalizeNutrition(calcNutrition(item, Number(item.grams)));
        extraTotals = addNutrition(extraTotals, nutrition);
        extraTotalItems += 1;
        if (item.is_done) extraDoneItems += 1;
        return {
          id: Number(item.id),
          foodItemId: Number(item.food_item_id),
          name: item.food_name,
          type: item.food_type,
          category: item.food_category,
          grams: Number(item.grams),
          isDone: Boolean(item.is_done),
          nutrition
        };
      });
    const totals = items.reduce((sum, item) => addNutrition(sum, item.nutrition), emptyNutrition);
    return {
      id: Number(meal.id),
      title: meal.title,
      sortOrder: Number(meal.sort_order),
      items,
      totals: { ...normalizeNutrition(totals), totalItems: items.length, doneItems: items.filter((item) => item.isDone).length }
    };
  });

  const combined = normalizeNutrition(addNutrition(plannedTotals, extraTotals));
  const targetCalories = Number(day.plan_target_calories ?? 0);

  return {
    id: Number(day.id),
    date: String(day.day_date).slice(0, 10),
    assignedPlan,
    extraMeals,
    totals: {
      ...combined,
      doneItems: plannedDoneItems + extraDoneItems,
      totalItems: plannedTotalItems + extraTotalItems
    },
    targetCalories,
    caloriesExceeded: targetCalories > 0 && combined.calories > targetCalories
  };
}

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'CalorieTrack API' });
});

app.post('/api/auth/register', async (req, res) => {
  const rawEmail = String(req.body.email ?? '');
  const rawName = String(req.body.name ?? '');
  const password = String(req.body.password ?? '');
  const { cleanName: name, cleanEmail: email, errors } = validateRegistrationInput(rawName, rawEmail, password);

  if (hasErrors(errors)) {
    res.status(400).json({ message: 'Проверьте поля регистрации', errors });
    return;
  }

  const exists = await query('SELECT id FROM users WHERE email = $1', [email]);
  if (exists.rows[0]) {
    res.status(409).json({ message: 'Аккаунт с таким email уже существует' });
    return;
  }

  const passwordData = await hashPassword(password);
  const created = await query<AuthUser>(
    `INSERT INTO users (email, name, password_salt, password_hash)
     VALUES ($1, $2, $3, $4)
     RETURNING id, email, name`,
    [email, name, passwordData.salt, passwordData.hash]
  );

  const user = created.rows[0];
  res.status(201).json({ user, token: createToken(user) });
});

app.post('/api/auth/login', async (req, res) => {
  const email = String(req.body.email ?? '').trim().toLowerCase();
  const password = String(req.body.password ?? '');

  const found = await query('SELECT * FROM users WHERE email = $1', [email]);
  const user = found.rows[0];
  if (!user || !(await verifyPassword(password, user.password_salt, user.password_hash))) {
    res.status(401).json({ message: 'Неверный email или пароль' });
    return;
  }

  const authUser = { id: user.id, email: user.email, name: user.name };
  res.json({ user: authUser, token: createToken(authUser) });
});

app.get('/api/auth/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});

app.get('/api/foods', async (_req, res) => {
  const foods = await query('SELECT * FROM food_items ORDER BY type, name');
  res.json(foods.rows.map(mapFood));
});

app.post('/api/foods', requireAuth, async (req, res) => {
  const input = req.body as FoodInput;
  const name = String(input.name ?? '').trim().replace(/\s+/g, ' ');
  const normalizedName = normalizeName(name);
  const type = input.type === 'DISH' ? 'DISH' : 'PRODUCT';
  const category = String(input.category ?? 'Другое').trim() || 'Другое';

  if (!name) {
    res.status(400).json({ message: 'Название обязательно' });
    return;
  }

  const exists = await query('SELECT id FROM food_items WHERE normalized_name = $1', [normalizedName]);
  if (exists.rows[0]) {
    res.status(409).json({ message: 'Продукт или блюдо с таким названием уже есть в каталоге' });
    return;
  }

  const created = await query(
    `INSERT INTO food_items
    (name, normalized_name, type, category, calories_per_100g, proteins_per_100g, fats_per_100g, carbohydrates_per_100g)
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
    RETURNING *`,
    [
      name,
      normalizedName,
      type,
      category,
      readNumber(input.caloriesPer100g),
      readNumber(input.proteinsPer100g),
      readNumber(input.fatsPer100g),
      readNumber(input.carbohydratesPer100g)
    ]
  );

  res.status(201).json(mapFood(created.rows[0]));
});

app.put('/api/foods/:id', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  const input = req.body as FoodInput;
  const name = String(input.name ?? '').trim().replace(/\s+/g, ' ');
  const normalizedName = normalizeName(name);
  const type = input.type === 'DISH' ? 'DISH' : 'PRODUCT';
  const category = String(input.category ?? 'Другое').trim() || 'Другое';

  if (!name) {
    res.status(400).json({ message: 'Название обязательно' });
    return;
  }

  const duplicate = await query('SELECT id FROM food_items WHERE normalized_name = $1 AND id <> $2', [normalizedName, id]);
  if (duplicate.rows[0]) {
    res.status(409).json({ message: 'Продукт или блюдо с таким названием уже есть в каталоге' });
    return;
  }

  const updated = await query(
    `UPDATE food_items
     SET name = $1, normalized_name = $2, type = $3, category = $4,
         calories_per_100g = $5, proteins_per_100g = $6, fats_per_100g = $7, carbohydrates_per_100g = $8,
         updated_at = NOW()
     WHERE id = $9
     RETURNING *`,
    [name, normalizedName, type, category, readNumber(input.caloriesPer100g), readNumber(input.proteinsPer100g), readNumber(input.fatsPer100g), readNumber(input.carbohydratesPer100g), id]
  );

  if (!updated.rows[0]) {
    res.status(404).json({ message: 'Запись не найдена' });
    return;
  }

  res.json(mapFood(updated.rows[0]));
});

app.delete('/api/foods/:id', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  const planUsage = await query('SELECT COUNT(*)::int AS count FROM diet_plan_items WHERE food_item_id = $1', [id]);
  const extraUsage = await query('SELECT COUNT(*)::int AS count FROM diet_day_extra_items WHERE food_item_id = $1', [id]);
  if (planUsage.rows[0]?.count > 0 || extraUsage.rows[0]?.count > 0) {
    res.status(409).json({ message: 'Нельзя удалить продукт или блюдо, которое используется в диете' });
    return;
  }
  await query('DELETE FROM food_items WHERE id = $1', [id]);
  res.status(204).end();
});

app.get('/api/plans', requireAuth, async (req, res) => {
  const status = req.query.status === 'archived' ? 'archived' : 'active';
  const plans = await query(
    `SELECT p.*,
      COUNT(i.id)::int AS total_items,
      COALESCE(SUM(f.calories_per_100g * i.grams / 100), 0)::float AS calories,
      COALESCE(SUM(f.proteins_per_100g * i.grams / 100), 0)::float AS proteins,
      COALESCE(SUM(f.fats_per_100g * i.grams / 100), 0)::float AS fats,
      COALESCE(SUM(f.carbohydrates_per_100g * i.grams / 100), 0)::float AS carbohydrates
     FROM diet_plans p
     LEFT JOIN diet_plan_meals m ON m.plan_id = p.id
     LEFT JOIN diet_plan_items i ON i.meal_id = m.id
     LEFT JOIN food_items f ON f.id = i.food_item_id
     WHERE p.user_id = $1 AND p.status = $2
     GROUP BY p.id
     ORDER BY p.updated_at DESC, p.id DESC`,
    [req.user!.id, status]
  );

  res.json(plans.rows.map((plan) => ({
    id: Number(plan.id),
    title: plan.title,
    note: plan.note,
    targetCalories: Number(plan.target_calories),
    status: plan.status,
    createdAt: plan.created_at,
    updatedAt: plan.updated_at,
    totals: {
      totalItems: Number(plan.total_items),
      calories: roundNutrition(Number(plan.calories)),
      proteins: roundNutrition(Number(plan.proteins)),
      fats: roundNutrition(Number(plan.fats)),
      carbohydrates: roundNutrition(Number(plan.carbohydrates))
    }
  })));
});

app.post('/api/plans', requireAuth, async (req, res) => {
  const title = String(req.body.title ?? '').trim();
  const note = String(req.body.note ?? '').trim();
  const targetCalories = Math.max(0, Math.round(readNumber(req.body.targetCalories, 2000)));
  if (!title) {
    res.status(400).json({ message: 'Название плана обязательно' });
    return;
  }

  const created = await query(
    `INSERT INTO diet_plans (user_id, title, note, target_calories)
     VALUES ($1, $2, $3, $4)
     RETURNING *`,
    [req.user!.id, title, note, targetCalories]
  );

  res.status(201).json(formatPlanDetail(created.rows[0], [], []));
});

app.get('/api/plans/:id', requireAuth, async (req, res) => {
  const planId = Number(req.params.id);
  const plan = await getPlanForUser(planId, req.user!.id);
  if (!plan) {
    res.status(404).json({ message: 'План не найден' });
    return;
  }

  const meals = await query('SELECT * FROM diet_plan_meals WHERE plan_id = $1 ORDER BY sort_order, id', [planId]);
  const items = await query(
    `SELECT i.*, f.name AS food_name, f.type AS food_type, f.category AS food_category,
            f.calories_per_100g, f.proteins_per_100g, f.fats_per_100g, f.carbohydrates_per_100g
     FROM diet_plan_items i
     JOIN food_items f ON f.id = i.food_item_id
     JOIN diet_plan_meals m ON m.id = i.meal_id
     WHERE m.plan_id = $1
     ORDER BY i.sort_order, i.id`,
    [planId]
  );

  res.json(formatPlanDetail(plan, meals.rows, items.rows));
});

app.put('/api/plans/:id', requireAuth, async (req, res) => {
  const planId = Number(req.params.id);
  const title = String(req.body.title ?? '').trim();
  const note = String(req.body.note ?? '').trim();
  const targetCalories = Math.max(0, Math.round(readNumber(req.body.targetCalories, 2000)));
  if (!title) {
    res.status(400).json({ message: 'Название плана обязательно' });
    return;
  }

  const updated = await query(
    `UPDATE diet_plans
     SET title = $1, note = $2, target_calories = $3, updated_at = NOW()
     WHERE id = $4 AND user_id = $5
     RETURNING *`,
    [title, note, targetCalories, planId, req.user!.id]
  );

  if (!updated.rows[0]) {
    res.status(404).json({ message: 'План не найден' });
    return;
  }

  res.json(updated.rows[0]);
});

app.patch('/api/plans/:id/archive', requireAuth, async (req, res) => {
  const result = await query(
    `UPDATE diet_plans SET status = 'archived', updated_at = NOW()
     WHERE id = $1 AND user_id = $2
     RETURNING id`,
    [Number(req.params.id), req.user!.id]
  );
  if (!result.rows[0]) {
    res.status(404).json({ message: 'План не найден' });
    return;
  }
  res.json({ ok: true });
});

app.patch('/api/plans/:id/restore', requireAuth, async (req, res) => {
  const result = await query(
    `UPDATE diet_plans SET status = 'active', updated_at = NOW()
     WHERE id = $1 AND user_id = $2
     RETURNING id`,
    [Number(req.params.id), req.user!.id]
  );
  if (!result.rows[0]) {
    res.status(404).json({ message: 'План не найден' });
    return;
  }
  res.json({ ok: true });
});

app.delete('/api/plans/:id', requireAuth, async (req, res) => {
  await query('DELETE FROM diet_plans WHERE id = $1 AND user_id = $2', [Number(req.params.id), req.user!.id]);
  res.status(204).end();
});

app.post('/api/plans/:id/meals', requireAuth, async (req, res) => {
  const planId = Number(req.params.id);
  const plan = await getPlanForUser(planId, req.user!.id);
  if (!plan) {
    res.status(404).json({ message: 'План не найден' });
    return;
  }

  const title = String(req.body.title ?? '').trim();
  if (!title) {
    res.status(400).json({ message: 'Название приема пищи обязательно' });
    return;
  }

  const created = await query(
    `INSERT INTO diet_plan_meals (plan_id, title, sort_order)
     VALUES ($1, $2, COALESCE((SELECT MAX(sort_order) + 1 FROM diet_plan_meals WHERE plan_id = $1), 1))
     RETURNING *`,
    [planId, title]
  );

  await query('UPDATE diet_plans SET updated_at = NOW() WHERE id = $1', [planId]);
  res.status(201).json(created.rows[0]);
});

app.put('/api/meals/:mealId', requireAuth, async (req, res) => {
  const mealId = Number(req.params.mealId);
  const title = String(req.body.title ?? '').trim();
  if (!title) {
    res.status(400).json({ message: 'Название приема пищи обязательно' });
    return;
  }

  const meal = await getMealForUser(mealId, req.user!.id);
  if (!meal) {
    res.status(404).json({ message: 'Прием пищи не найден' });
    return;
  }

  const result = await query('UPDATE diet_plan_meals SET title = $1 WHERE id = $2 RETURNING *', [title, mealId]);
  await query('UPDATE diet_plans SET updated_at = NOW() WHERE id = $1', [meal.plan_id]);
  res.json(result.rows[0]);
});

app.delete('/api/meals/:mealId', requireAuth, async (req, res) => {
  const meal = await getMealForUser(Number(req.params.mealId), req.user!.id);
  if (!meal) {
    res.status(404).json({ message: 'Прием пищи не найден' });
    return;
  }
  await query('DELETE FROM diet_plan_meals WHERE id = $1', [Number(req.params.mealId)]);
  await query('UPDATE diet_plans SET updated_at = NOW() WHERE id = $1', [meal.plan_id]);
  res.status(204).end();
});

app.post('/api/meals/:mealId/items', requireAuth, async (req, res) => {
  const mealId = Number(req.params.mealId);
  const foodItemId = Number(req.body.foodItemId);
  const grams = readNumber(req.body.grams, 0);

  if (!foodItemId || grams <= 0) {
    res.status(400).json({ message: 'Выберите продукт и укажите массу больше 0' });
    return;
  }

  const meal = await getMealForUser(mealId, req.user!.id);
  if (!meal) {
    res.status(404).json({ message: 'Прием пищи не найден' });
    return;
  }

  const created = await query(
    `INSERT INTO diet_plan_items (meal_id, food_item_id, grams, sort_order)
     VALUES ($1, $2, $3, COALESCE((SELECT MAX(sort_order) + 1 FROM diet_plan_items WHERE meal_id = $1), 1))
     RETURNING *`,
    [mealId, foodItemId, grams]
  );

  await query('UPDATE diet_plans SET updated_at = NOW() WHERE id = $1', [meal.plan_id]);
  res.status(201).json(created.rows[0]);
});

app.put('/api/items/:itemId', requireAuth, async (req, res) => {
  const itemId = Number(req.params.itemId);
  const grams = readNumber(req.body.grams, 0);
  if (grams <= 0) {
    res.status(400).json({ message: 'Масса должна быть больше 0' });
    return;
  }

  const result = await query(
    `UPDATE diet_plan_items i
     SET grams = $1
     FROM diet_plan_meals m
     JOIN diet_plans p ON p.id = m.plan_id
     WHERE i.meal_id = m.id AND p.user_id = $2 AND i.id = $3
     RETURNING i.*, m.plan_id`,
    [grams, req.user!.id, itemId]
  );

  if (!result.rows[0]) {
    res.status(404).json({ message: 'Пункт плана не найден' });
    return;
  }
  await query('UPDATE diet_plans SET updated_at = NOW() WHERE id = $1', [result.rows[0].plan_id]);
  res.json(result.rows[0]);
});

app.delete('/api/items/:itemId', requireAuth, async (req, res) => {
  const result = await query(
    `DELETE FROM diet_plan_items i
     USING diet_plan_meals m, diet_plans p
     WHERE i.meal_id = m.id AND m.plan_id = p.id AND p.user_id = $1 AND i.id = $2
     RETURNING p.id AS plan_id`,
    [req.user!.id, Number(req.params.itemId)]
  );
  if (result.rows[0]) await query('UPDATE diet_plans SET updated_at = NOW() WHERE id = $1', [result.rows[0].plan_id]);
  res.status(204).end();
});

app.get('/api/diet/days', requireAuth, async (req, res) => {
  const month = normalizeMonth(req.query.month);
  if (!month) {
    res.status(400).json({ message: 'Укажите месяц в формате YYYY-MM' });
    return;
  }
  const start = `${month}-01`;
  const end = `${nextMonth(month)}-01`;
  const rows = await query('SELECT day_date FROM diet_days WHERE user_id = $1 AND day_date >= $2 AND day_date < $3 ORDER BY day_date', [req.user!.id, start, end]);
  const summaries = [];
  for (const row of rows.rows) {
    const date = String(row.day_date).slice(0, 10);
    const detail = await loadDietDay(req.user!.id, date);
    summaries.push({
      date,
      planTitle: detail.assignedPlan?.title ?? null,
      targetCalories: detail.targetCalories,
      totals: detail.totals,
      caloriesExceeded: detail.caloriesExceeded
    });
  }
  res.json(summaries);
});

app.get('/api/diet/day', requireAuth, async (req, res) => {
  const date = normalizeDate(req.query.date);
  if (!date) {
    res.status(400).json({ message: 'Укажите дату в формате YYYY-MM-DD' });
    return;
  }
  res.json(await loadDietDay(req.user!.id, date));
});

app.put('/api/diet/day', requireAuth, async (req, res) => {
  const date = normalizeDate(req.body.date);
  const planId = req.body.planId === null || req.body.planId === '' ? null : Number(req.body.planId);
  if (!date) {
    res.status(400).json({ message: 'Укажите дату в формате YYYY-MM-DD' });
    return;
  }
  if (planId) {
    const plan = await getPlanForUser(planId, req.user!.id);
    if (!plan || plan.status !== 'active') {
      res.status(404).json({ message: 'Активный план не найден' });
      return;
    }
  }
  const day = await ensureDietDay(req.user!.id, date);
  await query('UPDATE diet_days SET diet_plan_id = $1, updated_at = NOW() WHERE id = $2', [planId, day.id]);
  await query('DELETE FROM diet_day_plan_item_statuses WHERE diet_day_id = $1', [day.id]);
  res.json(await loadDietDay(req.user!.id, date));
});

app.put('/api/diet/day/plan-items/:itemId', requireAuth, async (req, res) => {
  const date = normalizeDate(req.body.date);
  const itemId = Number(req.params.itemId);
  const isDone = Boolean(req.body.isDone);
  if (!date) {
    res.status(400).json({ message: 'Укажите дату' });
    return;
  }
  const day = await ensureDietDay(req.user!.id, date);
  const belongs = await query(
    `SELECT i.id FROM diet_plan_items i
     JOIN diet_plan_meals m ON m.id = i.meal_id
     JOIN diet_plans p ON p.id = m.plan_id
     WHERE i.id = $1 AND p.user_id = $2 AND p.id = $3`,
    [itemId, req.user!.id, day.diet_plan_id]
  );
  if (!belongs.rows[0]) {
    res.status(404).json({ message: 'Пункт назначенной диеты не найден' });
    return;
  }
  await query(
    `INSERT INTO diet_day_plan_item_statuses (diet_day_id, diet_plan_item_id, is_done, updated_at)
     VALUES ($1, $2, $3, NOW())
     ON CONFLICT (diet_day_id, diet_plan_item_id)
     DO UPDATE SET is_done = EXCLUDED.is_done, updated_at = NOW()`,
    [day.id, itemId, isDone]
  );
  await query('UPDATE diet_days SET updated_at = NOW() WHERE id = $1', [day.id]);
  res.json(await loadDietDay(req.user!.id, date));
});

app.post('/api/diet/day/meals', requireAuth, async (req, res) => {
  const date = normalizeDate(req.body.date);
  const title = String(req.body.title ?? '').trim();
  if (!date || !title) {
    res.status(400).json({ message: 'Укажите дату и название приема' });
    return;
  }
  const day = await ensureDietDay(req.user!.id, date);
  await query(
    `INSERT INTO diet_day_extra_meals (diet_day_id, title, sort_order)
     VALUES ($1, $2, COALESCE((SELECT MAX(sort_order) + 1 FROM diet_day_extra_meals WHERE diet_day_id = $1), 1))`,
    [day.id, title]
  );
  await query('UPDATE diet_days SET updated_at = NOW() WHERE id = $1', [day.id]);
  res.status(201).json(await loadDietDay(req.user!.id, date));
});

app.delete('/api/diet/day/meals/:mealId', requireAuth, async (req, res) => {
  const date = normalizeDate(req.body.date);
  if (!date) {
    res.status(400).json({ message: 'Укажите дату' });
    return;
  }
  const day = await ensureDietDay(req.user!.id, date);
  await query('DELETE FROM diet_day_extra_meals WHERE id = $1 AND diet_day_id = $2', [Number(req.params.mealId), day.id]);
  await query('UPDATE diet_days SET updated_at = NOW() WHERE id = $1', [day.id]);
  res.json(await loadDietDay(req.user!.id, date));
});

app.post('/api/diet/day/meals/:mealId/items', requireAuth, async (req, res) => {
  const date = normalizeDate(req.body.date);
  const mealId = Number(req.params.mealId);
  const foodItemId = Number(req.body.foodItemId);
  const grams = readNumber(req.body.grams, 0);
  if (!date || !foodItemId || grams <= 0) {
    res.status(400).json({ message: 'Выберите продукт и укажите массу больше 0' });
    return;
  }
  const day = await ensureDietDay(req.user!.id, date);
  const meal = await query('SELECT id FROM diet_day_extra_meals WHERE id = $1 AND diet_day_id = $2', [mealId, day.id]);
  if (!meal.rows[0]) {
    res.status(404).json({ message: 'Прием пищи не найден' });
    return;
  }
  await query(
    `INSERT INTO diet_day_extra_items (meal_id, food_item_id, grams, sort_order)
     VALUES ($1, $2, $3, COALESCE((SELECT MAX(sort_order) + 1 FROM diet_day_extra_items WHERE meal_id = $1), 1))`,
    [mealId, foodItemId, grams]
  );
  await query('UPDATE diet_days SET updated_at = NOW() WHERE id = $1', [day.id]);
  res.status(201).json(await loadDietDay(req.user!.id, date));
});

app.put('/api/diet/day/extra-items/:itemId', requireAuth, async (req, res) => {
  const date = normalizeDate(req.body.date);
  const isDone = Boolean(req.body.isDone);
  if (!date) {
    res.status(400).json({ message: 'Укажите дату' });
    return;
  }
  const day = await ensureDietDay(req.user!.id, date);
  const updated = await query(
    `UPDATE diet_day_extra_items i
     SET is_done = $1, updated_at = NOW()
     FROM diet_day_extra_meals m
     WHERE i.meal_id = m.id AND m.diet_day_id = $2 AND i.id = $3
     RETURNING i.id`,
    [isDone, day.id, Number(req.params.itemId)]
  );
  if (!updated.rows[0]) {
    res.status(404).json({ message: 'Пункт не найден' });
    return;
  }
  await query('UPDATE diet_days SET updated_at = NOW() WHERE id = $1', [day.id]);
  res.json(await loadDietDay(req.user!.id, date));
});

app.delete('/api/diet/day/extra-items/:itemId', requireAuth, async (req, res) => {
  const date = normalizeDate(req.body.date);
  if (!date) {
    res.status(400).json({ message: 'Укажите дату' });
    return;
  }
  const day = await ensureDietDay(req.user!.id, date);
  await query(
    `DELETE FROM diet_day_extra_items i
     USING diet_day_extra_meals m
     WHERE i.meal_id = m.id AND m.diet_day_id = $1 AND i.id = $2`,
    [day.id, Number(req.params.itemId)]
  );
  await query('UPDATE diet_days SET updated_at = NOW() WHERE id = $1', [day.id]);
  res.json(await loadDietDay(req.user!.id, date));
});

app.post('/api/calculator/calculate', requireAuth, async (req, res) => {
  const rawItems = Array.isArray(req.body.items) ? req.body.items : [];
  const items: CalculatorRequestItem[] = rawItems
    .map((item: any) => ({ foodItemId: Number(item.foodItemId), grams: readNumber(item.grams, 0) }))
    .filter((item: CalculatorRequestItem) => item.foodItemId > 0 && item.grams > 0);

  if (!items.length) {
    res.status(400).json({ message: 'Добавьте хотя бы один продукт или блюдо' });
    return;
  }

  if (items.length > 40) {
    res.status(400).json({ message: 'В одном расчете можно использовать не больше 40 позиций' });
    return;
  }

  const ids = [...new Set(items.map((item) => item.foodItemId))];
  const foods = await query('SELECT * FROM food_items WHERE id = ANY($1::int[])', [ids]);
  const foodMap = new Map(foods.rows.map((food) => [Number(food.id), food]));

  const calculatedItems = items.reduce<CalculatedMealItem[]>((result, item) => {
    const food = foodMap.get(item.foodItemId);
    if (!food) return result;
    const nutrition = normalizeNutrition(calcNutrition(food, item.grams));
    result.push({
      foodItemId: item.foodItemId,
      name: String(food.name),
      type: String(food.type),
      category: String(food.category),
      grams: item.grams,
      nutrition
    });
    return result;
  }, []);

  if (calculatedItems.length !== items.length) {
    res.status(400).json({ message: 'Один или несколько продуктов не найдены' });
    return;
  }

  const totals = calculatedItems.reduce((sum, item) => addNutrition(sum, item.nutrition), emptyNutrition);
  res.json({ items: calculatedItems, totals: normalizeNutrition(totals) });
});

app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(error);
  res.status(500).json({ message: 'Внутренняя ошибка сервера' });
});

app.listen(port, '0.0.0.0', () => {
  console.log(`CalorieTrack API started on port ${port}`);
});
