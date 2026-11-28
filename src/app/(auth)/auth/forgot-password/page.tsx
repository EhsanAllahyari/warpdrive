import { authPageMetadata } from "@/features/auth/ui/authPageMetadata";
import { PasswordFlow } from "@/features/auth/ui/PasswordFlow";
export default async function AuthPage({
  searchParams,
}: {
  searchParams?: Promise<{ returnTo?: string | string[] }>;
}) {
  const { returnTo } = (await searchParams) ?? {};
  return (
    <PasswordFlow mode="forgot" returnTo={typeof returnTo === "string" ? returnTo : undefined} />
  );
}

export function generateMetadata() {
  return authPageMetadata("resetTitle");
}
