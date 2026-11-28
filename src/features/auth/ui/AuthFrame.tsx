"use client";

import type { ReactNode } from "react";
import { APP_NAME } from "@/constants/app";
import { LanguageSwitcher } from "@/features/i18n/LanguageSwitcher";
import { useLocale } from "@/features/i18n/LocaleProvider";
import { directionForLocale } from "@/features/i18n/registry";
import styles from "./authFrame.module.css";

export function AuthFrame({
  title,
  description,
  children,
  variant,
}: {
  title: ReactNode;
  description?: string;
  children: ReactNode;
  variant?: "invitation";
}): ReactNode {
  const locale = useLocale();
  return (
    <main
      dir={directionForLocale(locale)}
      className={
        variant === "invitation" ? `${styles.frame} ${styles.frameInvitation}` : styles.frame
      }
    >
      <div className={styles.brandPanel} aria-hidden="true">
        <div className={styles.brandArtwork}>
          <i />
          <i />
          <i />
        </div>
      </div>
      <div className={styles.content}>
        <div className={styles.masthead}>
          <span dir="ltr" className={styles.wordmark}>
            <span aria-hidden="true" className={styles.mark}>
              <i />
              <i />
              <i />
            </span>
            {APP_NAME}
          </span>
          <LanguageSwitcher />
        </div>
        <header className={styles.heading}>
          <h1 className="text-balance text-display font-semibold leading-tight tracking-tight">
            {title}
          </h1>
          {description !== undefined && (
            <p className="text-pretty text-sm leading-relaxed text-muted-foreground">
              {description}
            </p>
          )}
        </header>
        <div className={styles.body}>{children}</div>
      </div>
    </main>
  );
}
