import { afterEach, expect, test, vi } from "vitest";

const reads = vi.hoisted(() => ({
  context: vi.fn(),
  queue: vi.fn(),
  request: vi.fn(),
}));

vi.mock("@/frontend/context", () => ({ createContext: reads.context }));
vi.mock("@/frontend/trpc", () => ({
  coreClient: () => ({
    frontend: {
      workflowRequests: { query: reads.queue },
      workflowRequest: { query: reads.request },
    },
  }),
}));
vi.mock("@/features/workflows/v2/ui/WorkflowRequests", () => ({
  WorkflowRequestList: () => null,
  WorkflowRequestResponse: () => null,
}));

import WorkflowResponsePage from "./[waitId]/page";
import WorkflowRequestsPage from "./page";

const waitId = "f0e0a78d-057c-4370-8518-80c59e159b44";

afterEach(() => vi.resetAllMocks());

test("loads the pending requests through the read query during page rendering", async () => {
  reads.context.mockResolvedValue({ actor: { id: "member" } });
  const requests = [{ id: waitId, kind: "form", title: "Check lead", createdAt: "" }];
  reads.queue.mockResolvedValue({ ok: true, value: requests });

  expect(await WorkflowRequestsPage()).toMatchObject({ props: { requests, error: false } });
  expect(reads.queue).toHaveBeenCalledOnce();
});

test("lets the workspace layout redirect signed-out requests before either read", async () => {
  reads.context.mockResolvedValue({ actor: null });
  expect(await WorkflowRequestsPage()).toBeNull();
  expect(await WorkflowResponsePage({ params: Promise.resolve({ waitId }) })).toBeNull();
  expect(reads.queue).not.toHaveBeenCalled();
  expect(reads.request).not.toHaveBeenCalled();
});

test("loads only the requested valid form, treating a missing response as not found", async () => {
  reads.context.mockResolvedValue({ actor: { id: "member" } });
  const request = { id: waitId, kind: "form", config: { fields: [] } };
  reads.request.mockResolvedValueOnce(request).mockResolvedValueOnce(null);

  const props = { params: Promise.resolve({ waitId }) };
  expect(await WorkflowResponsePage(props)).toMatchObject({ props: { request } });
  expect(reads.request).toHaveBeenCalledWith({ id: waitId });
  await expect(WorkflowResponsePage(props)).rejects.toMatchObject({
    digest: "NEXT_HTTP_ERROR_FALLBACK;404",
  });
});

test("rejects malformed requests before reading form data", async () => {
  reads.context.mockResolvedValue({ actor: { id: "member" } });
  await expect(
    WorkflowResponsePage({ params: Promise.resolve({ waitId: "not-an-id" }) }),
  ).rejects.toMatchObject({ digest: "NEXT_HTTP_ERROR_FALLBACK;404" });
  expect(reads.request).not.toHaveBeenCalled();
});
