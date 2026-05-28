import { MealCalculator } from '@/components/MealCalculator';
import { RequireAuth } from '@/components/RequireAuth';

export default function CalculatorPage() {
  return (
    <RequireAuth>
      <MealCalculator />
    </RequireAuth>
  );
}
