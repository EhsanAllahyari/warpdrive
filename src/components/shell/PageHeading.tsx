"use client";

import Link from "next/link";
import type React from "react";
import { useAppTranslations } from "@/features/i18n/LocaleProvider";

export interface Crumb {
  label: string;
  // A parent crumb links somewhere; the current (last) crumb omits href and renders as plain text.
  href?: string;
}

// The title and its actions wrap against the content width, including inside settings and drawers.
export function PageHeading({
  title,
  crumbs,
  description,
  actions,
}: {
  title: string;
  crumbs?: Crumb[];
  description?: React.ReactNode;
  actions?: React.ReactNode;
}): React.ReactNode {
  const t = useAppTranslations("utilities");
  return (
    <div className="mb-4">
      {crumbs !== undefined && crumbs.length > 0 ? (
        <nav aria-label={t("breadcrumb")} className="mb-1">
          <ol className="flex flex-wrap items-center gap-1 text-sm text-muted-foreground">
            {crumbs.map((crumb, i) => {
              const isLast = i === crumbs.length - 1;
              return (
                <li
                  key={`${crumb.label}-${crumb.href ?? "current"}`}
                  className="flex min-w-0 items-center gap-1 [overflow-wrap:anywhere]"
                >
                  {i > 0 ? (
                    <span aria-hidden="true" className="text-muted-foreground/60">
                      /
                    </span>
                  ) : null}
                  {crumb.href !== undefined && !isLast ? (
                    <Link
                      href={crumb.href}
                      className="rounded-sm underline-offset-4 hover:text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    >
                      <bdi dir="auto">{crumb.label}</bdi>
                    </Link>
                  ) : (
                    <span aria-current={isLast ? "page" : undefined} className="text-foreground">
                      <bdi dir="auto">{crumb.label}</bdi>
                    </span>
                  )}
                </li>
              );
            })}
          </ol>
        </nav>
      ) : null}
      <div className="flex flex-wrap items-start justify-between gap-x-5 gap-y-3">
        <div className="min-w-0 flex-1 basis-60">
          <h1 className="max-w-full hyphens-auto text-display font-[450] leading-tight tracking-tight [overflow-wrap:anywhere]">
            <bdi dir="auto">{title}</bdi>
          </h1>
          {description !== undefined ? (
            <p className="mt-1 max-w-prose text-sm text-muted-foreground">{description}</p>
          ) : null}
        </div>
        {actions !== undefined && <div className="min-w-0 max-w-full">{actions}</div>}
      </div>
    </div>
  );
}
