import { authPageMetadata } from "@/features/auth/ui/authPageMetadata";
import { InvitationScreen } from "@/features/auth/ui/InvitationScreen";
import { getFrontendConfig } from "@/frontend/context";

export default async function AuthPage({
  searchParams,
}: {
  searchParams?: Promise<{ token?: string | string[]; returnTo?: string | string[] }>;
}) {
  const [query, config] = await Promise.all([searchParams, getFrontendConfig()]);
  return (
    <InvitationScreen
      config={config.AUTH_PROVIDERS}
      token={typeof query?.token === "string" ? query.token : ""}
    />
  );
}

export function generateMetadata() {
  return authPageMetadata("inviteTitle");
}
