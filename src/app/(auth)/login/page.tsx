import type { ReactNode } from "react";
import { authScreensMessagesForLocale } from "@/features/auth/authScreensMessages";
import { LoginScreen } from "@/features/auth/LoginScreen";
import { getLocalePreferences } from "@/features/i18n/server";
import { getFrontendConfig } from "@/frontend/context";
export async function generateMetadata() {
  return { title: authScreensMessagesForLocale((await getLocalePreferences()).locale).pageTitle };
}
export default async function LoginPage({
  searchParams,
}: {
  searchParams?: Promise<{
    error?: string | string[];
    signedOut?: string | string[];
    returnTo?: string | string[];
    next?: string | string[];
  }>;
}): Promise<ReactNode> {
  const [query, providers] = await Promise.all([
    searchParams,
    getFrontendConfig()
      .then((config) => config.AUTH_PROVIDERS)
      .catch(() => undefined),
  ]);
  // Only the callback's allow-listed display flag is interpreted; arbitrary URL values are never rendered.
  const returnTo =
    typeof query?.returnTo === "string"
      ? query.returnTo
      : typeof query?.next === "string"
        ? query.next
        : undefined;
  return (
    <LoginScreen
      config={providers}
      failed={query?.error === "auth_failed"}
      signedOut={query?.signedOut === "1"}
      returnTo={returnTo}
    />
  );
}
