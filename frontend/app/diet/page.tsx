import { DietWorkspace } from '@/components/DietWorkspace';
import { RequireAuth } from '@/components/RequireAuth';

export default function DietPage() {
  return (
    <RequireAuth>
      <DietWorkspace />
    </RequireAuth>
  );
}
