CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  email VARCHAR(255) NOT NULL UNIQUE,
  name VARCHAR(120) NOT NULL,
  password_salt TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE food_items (
  id SERIAL PRIMARY KEY,
  name VARCHAR(160) NOT NULL,
  normalized_name VARCHAR(160) NOT NULL UNIQUE,
  type VARCHAR(20) NOT NULL CHECK (type IN ('PRODUCT', 'DISH')),
  category VARCHAR(80) NOT NULL,
  calories_per_100g NUMERIC(10,2) NOT NULL CHECK (calories_per_100g >= 0),
  proteins_per_100g NUMERIC(10,2) NOT NULL CHECK (proteins_per_100g >= 0),
  fats_per_100g NUMERIC(10,2) NOT NULL CHECK (fats_per_100g >= 0),
  carbohydrates_per_100g NUMERIC(10,2) NOT NULL CHECK (carbohydrates_per_100g >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE diet_plans (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title VARCHAR(160) NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  target_calories INTEGER NOT NULL DEFAULT 2000 CHECK (target_calories >= 0),
  status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE diet_plan_meals (
  id SERIAL PRIMARY KEY,
  plan_id INTEGER NOT NULL REFERENCES diet_plans(id) ON DELETE CASCADE,
  title VARCHAR(160) NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE diet_plan_items (
  id SERIAL PRIMARY KEY,
  meal_id INTEGER NOT NULL REFERENCES diet_plan_meals(id) ON DELETE CASCADE,
  food_item_id INTEGER NOT NULL REFERENCES food_items(id) ON DELETE RESTRICT,
  grams NUMERIC(10,2) NOT NULL CHECK (grams > 0),
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE diet_days (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  day_date DATE NOT NULL,
  diet_plan_id INTEGER REFERENCES diet_plans(id) ON DELETE SET NULL,
  note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, day_date)
);

CREATE TABLE diet_day_plan_item_statuses (
  id SERIAL PRIMARY KEY,
  diet_day_id INTEGER NOT NULL REFERENCES diet_days(id) ON DELETE CASCADE,
  diet_plan_item_id INTEGER NOT NULL REFERENCES diet_plan_items(id) ON DELETE CASCADE,
  is_done BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (diet_day_id, diet_plan_item_id)
);

CREATE TABLE diet_day_extra_meals (
  id SERIAL PRIMARY KEY,
  diet_day_id INTEGER NOT NULL REFERENCES diet_days(id) ON DELETE CASCADE,
  title VARCHAR(160) NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE diet_day_extra_items (
  id SERIAL PRIMARY KEY,
  meal_id INTEGER NOT NULL REFERENCES diet_day_extra_meals(id) ON DELETE CASCADE,
  food_item_id INTEGER NOT NULL REFERENCES food_items(id) ON DELETE RESTRICT,
  grams NUMERIC(10,2) NOT NULL CHECK (grams > 0),
  is_done BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_diet_plans_user_status ON diet_plans(user_id, status);
CREATE INDEX idx_plan_meals_plan ON diet_plan_meals(plan_id);
CREATE INDEX idx_plan_items_meal ON diet_plan_items(meal_id);
CREATE INDEX idx_diet_days_user_date ON diet_days(user_id, day_date);
CREATE INDEX idx_diet_day_plan_status_day ON diet_day_plan_item_statuses(diet_day_id);
CREATE INDEX idx_diet_day_extra_meals_day ON diet_day_extra_meals(diet_day_id);
CREATE INDEX idx_diet_day_extra_items_meal ON diet_day_extra_items(meal_id);
