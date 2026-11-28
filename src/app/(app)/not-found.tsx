import Link from "next/link";
import type React from "react";
import { getAppTranslations } from "@/features/i18n/server";
import { NotFoundTelemetry } from "@/features/observability/NotFoundTelemetry";

// Rendered when an authenticated page calls notFound(): a deal, person or org that does not exist,
// or that the actor may not see. Those two cases are deliberately indistinguishable here, because
// the repos return the same "not found" for a hidden record so existence itself does not leak.
// The failed route IS reported to telemetry, so a dead link surfaces without a human hitting it.
export default async function AppNotFound(): Promise<React.ReactNode> {
  const t = await getAppTranslations("boundaries");
  return (
    <div className="flex min-h-[min(24rem,70dvh)] flex-col items-center justify-center gap-3 px-4 py-8 text-center">
      <NotFoundTelemetry />
      <h1 className="text-display font-[450] leading-tight tracking-tight">{t("notFound")}</h1>
      <p className="max-w-sm text-pretty text-sm leading-relaxed text-muted-foreground">
        {t("notFoundBody")}
      </p>
      <Link
        href="/pipeline"
        className="mt-1 inline-flex min-h-11 items-center rounded-md border bg-card px-4 text-sm font-semibold hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        {t("backToPipeline")}
      </Link>
    </div>
  );
}
