export type User = {
  id: number;
  email: string;
  name: string;
};

export type FoodItem = {
  id: number;
  name: string;
  type: 'PRODUCT' | 'DISH';
  category: string;
  caloriesPer100g: number;
  proteinsPer100g: number;
  fatsPer100g: number;
  carbohydratesPer100g: number;
};

export type Nutrition = {
  calories: number;
  proteins: number;
  fats: number;
  carbohydrates: number;
};

export type DietPlanItem = {
  id: number;
  foodItemId: number;
  name: string;
  type: 'PRODUCT' | 'DISH';
  category: string;
  grams: number;
  nutrition: Nutrition;
};

export type DietPlanMeal = {
  id: number;
  title: string;
  sortOrder: number;
  items: DietPlanItem[];
  totals: Nutrition & { totalItems: number };
};

export type DietPlan = {
  id: number;
  title: string;
  note: string;
  targetCalories: number;
  status: 'active' | 'archived';
  createdAt: string;
  updatedAt: string;
  meals?: DietPlanMeal[];
  totals: Nutrition & { totalItems: number };
};

export type DietDayItem = DietPlanItem & {
  isDone: boolean;
};

export type DietDayMeal = {
  id: number;
  title: string;
  sortOrder: number;
  items: DietDayItem[];
  totals: Nutrition & { totalItems: number; doneItems: number };
};

export type AssignedDietPlan = {
  id: number;
  title: string;
  note: string;
  targetCalories: number;
  status: 'active' | 'archived';
  meals: DietDayMeal[];
  totals: Nutrition & { totalItems: number; doneItems: number };
};

export type DietDay = {
  id: number | null;
  date: string;
  assignedPlan: AssignedDietPlan | null;
  extraMeals: DietDayMeal[];
  totals: Nutrition & { totalItems: number; doneItems: number };
  targetCalories: number;
  caloriesExceeded: boolean;
};

export type DietDaySummary = {
  date: string;
  planTitle: string | null;
  targetCalories: number;
  totals: Nutrition & { totalItems: number; doneItems: number };
  caloriesExceeded: boolean;
};
