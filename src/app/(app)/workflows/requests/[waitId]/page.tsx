import { notFound } from "next/navigation";
import { z } from "zod";
import { WorkflowRequestResponse } from "@/features/workflows/v2/ui/WorkflowRequests";
import { createContext } from "@/frontend/context";
import { coreClient } from "@/frontend/trpc";

export default async function WorkflowResponsePage({
  params,
}: {
  params: Promise<{ waitId: string }>;
}) {
  const { actor } = await createContext();
  if (actor === null) return null;
  const parsed = z.uuid().safeParse((await params).waitId);
  if (!parsed.success) notFound();
  const request = await coreClient().frontend.workflowRequest.query({ id: parsed.data });
  if (request === null) notFound();
  return <WorkflowRequestResponse request={request} />;
}
