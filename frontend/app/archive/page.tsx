import { RequireAuth } from '@/components/RequireAuth';
import { PlanWorkspace } from '@/components/PlanWorkspace';

export default function ArchivePage() {
  return (
    <RequireAuth>
      <PlanWorkspace status="archived" />
    </RequireAuth>
  );
}
