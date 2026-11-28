import type React from "react";
import { cn } from "@/lib/utils";

// Announce the result without putting an interactive action inside the live region.
export function EmptyState({
  title,
  body,
  action,
  className,
}: {
  title: string;
  body: string;
  action?: React.ReactNode;
  className?: string;
}): React.ReactNode {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-4 px-4 py-10 text-center sm:px-6 sm:py-14",
        className,
      )}
    >
      <div role="status" className="max-w-sm space-y-1.5">
        <p className="text-balance text-base font-semibold text-foreground">{title}</p>
        <p className="text-pretty text-sm leading-relaxed text-muted-foreground">{body}</p>
      </div>
      {action}
    </div>
  );
}
