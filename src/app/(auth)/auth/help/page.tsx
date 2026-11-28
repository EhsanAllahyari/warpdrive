import { authPageMetadata } from "@/features/auth/ui/authPageMetadata";
import { SignInHelpScreen } from "@/features/auth/ui/SignInHelpScreen";
import { getFrontendConfig } from "@/frontend/context";

export default async function AuthPage({
  searchParams,
}: {
  searchParams?: Promise<{ returnTo?: string | string[] }>;
}) {
  const [query, config] = await Promise.all([searchParams, getFrontendConfig()]);
  return (
    <SignInHelpScreen
      config={config.AUTH_PROVIDERS}
      returnTo={typeof query?.returnTo === "string" ? query.returnTo : undefined}
    />
  );
}

export function generateMetadata() {
  return authPageMetadata("signInHelpTitle");
}
