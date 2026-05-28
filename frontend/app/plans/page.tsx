import { RequireAuth } from '@/components/RequireAuth';
import { PlanWorkspace } from '@/components/PlanWorkspace';

export default function PlansPage() {
  return (
    <RequireAuth>
      <PlanWorkspace status="active" />
    </RequireAuth>
  );
}
