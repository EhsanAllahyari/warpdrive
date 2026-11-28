import { PanelsTopLeft, Settings2 } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { PageHeading } from "@/components/shell/PageHeading";
import { authScreensMessagesForLocale } from "@/features/auth/authScreensMessages";
import { getLocalePreferences } from "@/features/i18n/server";

async function copy() {
  return authScreensMessagesForLocale((await getLocalePreferences()).locale).flow;
}

export async function generateMetadata() {
  return { title: (await copy()).welcomeTitle };
}

export default async function WelcomePage(): Promise<ReactNode> {
  const L = await copy();
  return (
    <div className="mx-auto max-w-xl py-6 sm:py-12">
      <PageHeading title={L.welcomeTitle} description={L.welcomeDescription} />
      <div className="divide-y rounded-xl border bg-card px-4 sm:px-5">
        <div className="flex items-start gap-3 py-4">
          <PanelsTopLeft aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-action" />
          <div className="min-w-0">
            <h2 className="text-sm font-medium">{L.welcomeWorkspaceTitle}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{L.welcomeWorkspaceDescription}</p>
          </div>
        </div>
        <div className="flex items-start gap-3 py-4">
          <Settings2 aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-action" />
          <div className="min-w-0">
            <Link
              href="/settings/profile"
              className="text-sm font-medium text-action underline-offset-4 hover:underline"
            >
              {L.welcomeProfile}
            </Link>
            <p className="mt-1 text-sm text-muted-foreground">{L.welcomeProfileDescription}</p>
          </div>
        </div>
      </div>
      <Link
        href="/dashboard"
        className="mt-5 inline-flex min-h-11 w-full items-center justify-center rounded-md bg-action px-4 text-sm font-semibold text-action-foreground hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:w-auto"
      >
        {L.continueToWorkspace}
      </Link>
    </div>
  );
}
