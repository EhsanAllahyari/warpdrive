import { WorkflowRequestList } from "@/features/workflows/v2/ui/WorkflowRequests";
import { createContext } from "@/frontend/context";
import { coreClient } from "@/frontend/trpc";

export default async function WorkflowRequestsPage() {
  const { actor } = await createContext();
  if (actor === null) return null;
  const result = await coreClient().frontend.workflowRequests.query();
  return <WorkflowRequestList requests={result.ok ? result.value : []} error={!result.ok} />;
}
