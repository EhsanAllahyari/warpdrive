"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Button } from "@/components/ui/Button";
import { useLocale } from "@/features/i18n/LocaleProvider";
import { authScreensMessagesForLocale } from "../authScreensMessages";
import type { SecurityStatus } from "../better/contracts";
import { AssistedRecovery } from "./AssistedRecovery";
import { AuthFrame } from "./AuthFrame";
import { type AuthFlowMessages, authReturnQuery, safeAuthDestination } from "./authUiModel";
import { FreshVerification } from "./FreshVerification";
import { MfaPanel } from "./MfaPanel";
import { rememberSignInMethod } from "./signInMethod";
import { useAccountStatus, useAuthProviders } from "./useAccountStatus";

function continuationTitle(status: SecurityStatus | null, copy: AuthFlowMessages): string {
  if (status?.needsEnrollment === true) return copy.enrollTitle;
  if (status?.needsMfa === true) return copy.mfaTitle;
  if (status?.emailVerified === false) return copy.verifyTitle;
  return copy.openingWorkspace;
}

export function ContinueScreen({ returnTo }: { returnTo?: string }) {
  const L = authScreensMessagesForLocale(useLocale()).flow;
  const { status, error, refresh } = useAccountStatus();
  const router = useRouter();
  const { config, error: providerError, retry: retryProviders } = useAuthProviders();
  const destination = authReturnQuery(returnTo);
  const needsSecurityStep =
    status?.emailVerified === true && (status.needsMfa || status.needsEnrollment);
  useEffect(() => {
    if (status?.emailVerified === true && !status.needsMfa && !status.needsEnrollment) {
      rememberSignInMethod(status.authMethod, config ?? undefined);
      router.replace(safeAuthDestination(returnTo));
    }
  }, [status, config, returnTo, router]);
  const title = continuationTitle(status, L);
  return (
    <AuthFrame title={title}>
      {providerError && needsSecurityStep && (
        <div className="space-y-2">
          <p role="alert" className="text-sm text-destructive">
            {L.networkError}
          </p>
          <Button variant="outline" onClick={retryProviders}>
            {L.retry}
          </Button>
        </div>
      )}
      {status?.needsEnrollment === true && !status.fresh && (
        <FreshVerification
          status={status}
          refresh={() => void refresh(new AbortController().signal)}
        />
      )}
      {error !== null && (
        <>
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
          <Button variant="outline" onClick={() => void refresh(new AbortController().signal)}>
            {L.retryStatus}
          </Button>
          <a href={`/login${destination}`} className="block text-sm text-action">
            {L.backToLogin}
          </a>
        </>
      )}
      {status === null && error === null && (
        <p role="status" className="text-sm text-muted-foreground">
          {L.loading}
        </p>
      )}
      {status !== null && !status.emailVerified ? (
        <>
          <p>{L.verifyEmailRequired}</p>
          <a href={`/auth/verify-email${destination}`} className="text-action">
            {L.sendVerification}
          </a>
        </>
      ) : status !== null && (status.needsEnrollment || status.needsMfa) ? (
        <MfaPanel
          mode={status.needsEnrollment ? "enroll" : "challenge"}
          hasPassword={status.hasPassword}
          allowPasskeys={config?.passkeys === true}
          onComplete={() => void refresh(new AbortController().signal)}
        />
      ) : status ? (
        <p role="status" className="text-sm text-muted-foreground">
          {L.openingWorkspace}
        </p>
      ) : null}
      <a href={`/auth/recovery${destination}`} className="block text-sm text-action">
        {L.accountRecovery}
      </a>
    </AuthFrame>
  );
}

export function MfaScreen({
  recovery = false,
  returnTo,
}: {
  recovery?: boolean;
  returnTo?: string;
}) {
  const L = authScreensMessagesForLocale(useLocale()).flow;
  const router = useRouter();
  const destination = authReturnQuery(returnTo);
  const { config, error: providerError, retry: retryProviders } = useAuthProviders();
  return (
    <AuthFrame title={recovery ? L.recoveryCodes : L.mfaTitle}>
      {providerError && (
        <div className="space-y-2">
          <p role="alert" className="text-sm text-destructive">
            {L.networkError}
          </p>
          <Button variant="outline" onClick={retryProviders}>
            {L.retry}
          </Button>
        </div>
      )}
      <MfaPanel
        initialRecovery={recovery}
        allowPasskeys={config?.passkeys === true}
        mode="challenge"
        onComplete={() => router.replace(`/auth/continue${destination}`)}
      />
      {recovery && <AssistedRecovery />}
      <p className="text-xs text-muted-foreground">{L.supportRecovery}</p>
      {!recovery && (
        <a href={`/auth/recovery${destination}`} className="block text-sm text-action">
          {L.accountRecovery}
        </a>
      )}
      <a href={`/login${destination}`} className="text-sm text-action">
        {L.backToLogin}
      </a>
    </AuthFrame>
  );
}
