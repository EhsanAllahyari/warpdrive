"use client";
import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useState } from "react";
import type { z } from "zod";
import { Button } from "@/components/ui/Button";
import {
  useAppTranslations,
  useLocale,
  useLocalePreferences,
} from "@/features/i18n/LocaleProvider";
import { authScreensMessagesForLocale } from "../authScreensMessages";
import { authClient } from "../better/client";
import type { AuthProviders } from "../better/contracts";
import { WORKSPACE_WELCOME_PATH } from "../loginReturn";
import { AuthField } from "./AuthField";
import { AuthFrame } from "./AuthFrame";
import { authErrorMessage, authReturnQuery, formatAuthDate } from "./authUiModel";
import { useAuthProviders } from "./useAccountStatus";
import { AuthFeedback, useAuthAction } from "./useAuthAction";
import { invitationSchema, workflowRequest } from "./workflowRequest";

export function InvitationScreen({
  token,
  config: initial,
}: {
  token: string;
  config?: AuthProviders;
}) {
  const locale = useLocale();
  const t = useAppTranslations("authScreens");
  const preferences = useLocalePreferences();
  const L = authScreensMessagesForLocale(locale).flow;
  const task = useAuthAction();
  const router = useRouter();
  const [invitation, setInvitation] = useState<z.infer<typeof invitationSchema> | null>(null);
  const [error, setError] = useState<string | null>(
    token.length === 0 ? L.invalidInvitation : null,
  );
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const { config, error: providerError, retry } = useAuthProviders(initial);
  const destination = authReturnQuery(WORKSPACE_WELCOME_PATH);
  useEffect(() => {
    if (token.length === 0) return;
    const c = new AbortController();
    void workflowRequest("invitation", invitationSchema, c.signal, { token })
      .then((result) => {
        if (c.signal.aborted) return;
        if (result.ok) {
          setInvitation(result.data);
          setName(result.data.name);
          setError(null);
        } else setError(authErrorMessage(result.error, L));
      })
      .catch(() => {
        if (!c.signal.aborted) setError(L.networkError);
      });
    return () => c.abort();
  }, [token, L]);
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!invitation) return;
    if (password !== confirmation) {
      task.setError(L.passwordMismatch);
      return;
    }
    void task.run(
      () =>
        authClient.signUp.email({
          email: invitation.email,
          name: name.trim(),
          password,
          callbackURL: `/auth/continue${destination}`,
        }),
      () => router.replace(`/auth/verify-email${destination}`),
    );
  }
  return (
    <AuthFrame title={L.inviteTitle} variant="invitation">
      {error !== null && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {invitation === null && error === null && (
        <p role="status" className="text-sm text-muted-foreground">
          {L.checkingInvitation}
        </p>
      )}
      {invitation && (
        <>
          <div className="min-w-0 border-s-2 border-action ps-3">
            <dl>
              <dt className="text-xs font-medium text-muted-foreground">{L.invitedEmail}</dt>
              <dd className="mt-0.5 text-base font-semibold leading-snug">
                <bdi dir="ltr" className="[overflow-wrap:anywhere]">
                  {invitation.email}
                </bdi>
              </dd>
            </dl>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              {L.invitationExpires}{" "}
              <time dateTime={invitation.expiresAt}>
                {formatAuthDate(invitation.expiresAt, preferences)}
              </time>
            </p>
          </div>
          {providerError && (
            <div className="space-y-2">
              <p role="alert" className="text-sm text-destructive">
                {L.networkError}
              </p>
              <Button variant="outline" onClick={retry}>
                {L.retry}
              </Button>
            </div>
          )}
          {config === null && !providerError && (
            <p role="status" className="text-sm text-muted-foreground">
              {L.working}
            </p>
          )}
          {config !== null && !config.emailPassword && config.providers.length === 0 && (
            <p role="status" className="text-sm text-muted-foreground">
              {L.providerUnavailable}
            </p>
          )}
          {config?.emailPassword === true && (
            <form method="post" onSubmit={submit} aria-busy={task.busy} className="space-y-4">
              <input type="hidden" name="email" autoComplete="username" value={invitation.email} />
              <AuthField
                label={L.name}
                autoComplete="name"
                name="name"
                disabled={task.busy}
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <AuthField
                label={L.newPassword}
                type="password"
                autoComplete="new-password"
                help={L.passwordHelp}
                name="password"
                minLength={12}
                maxLength={128}
                disabled={task.busy}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <AuthField
                label={L.confirmPassword}
                type="password"
                autoComplete="new-password"
                minLength={12}
                required
                maxLength={128}
                disabled={task.busy}
                value={confirmation}
                onChange={(e) => setConfirmation(e.target.value)}
              />
              <AuthFeedback error={task.error} notice={task.notice} />
              <div className="space-y-2">
                <Button type="submit" className="w-full" disabled={task.busy}>
                  {task.busy ? L.working : L.createAccount}
                </Button>
                <p className="text-pretty text-center text-xs leading-relaxed text-muted-foreground">
                  {L.inviteVerificationNext}
                </p>
              </div>
            </form>
          )}
          {config !== null && config.providers.length > 0 && (
            <div className="space-y-2">
              {config.providers.map((provider) => (
                <Button
                  key={provider.id}
                  className="w-full"
                  variant="outline"
                  disabled={task.busy}
                  onClick={() =>
                    void task.run(() =>
                      authClient.signIn.social({
                        provider: provider.id,
                        callbackURL: `/auth/continue${destination}`,
                      }),
                    )
                  }
                >
                  {t("flow.signInWithProvider", { provider: provider.name })}
                </Button>
              ))}
            </div>
          )}
        </>
      )}
      {config?.emailPassword !== true && <AuthFeedback error={task.error} notice={task.notice} />}
      <a
        href="/login"
        className="inline-flex min-h-11 items-center self-start text-sm text-action underline-offset-4 hover:underline"
      >
        {L.backToLogin}
      </a>
    </AuthFrame>
  );
}
