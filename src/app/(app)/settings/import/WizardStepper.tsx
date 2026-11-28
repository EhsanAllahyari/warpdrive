"use client";
import { Check } from "lucide-react";
import { useAppTranslations } from "@/features/i18n/LocaleProvider";
import type { WizardStep } from "@/features/import/wizardState";
import { activeDisplayStep, WIZARD_DISPLAY_STEPS } from "@/features/import/wizardSteps";
import { useFormatters } from "@/lib/useFormatters";
import { cn } from "@/lib/utils";

type StepState = "complete" | "current" | "upcoming";

function stateFor(index: number, active: number): StepState {
  if (index < active) return "complete";
  if (index === active) return "current";
  return "upcoming";
}

// Keep the complete sequence visible at widths where Settings also owns a navigation rail.
export function WizardStepper({ step }: { step: WizardStep }): React.ReactNode {
  const t = useAppTranslations("settings.importer");
  const format = useFormatters();
  const active = activeDisplayStep(step);

  return (
    <div className="@container">
      <ol className="grid grid-cols-2 gap-2 text-sm @xl:grid-cols-4">
        {WIZARD_DISPLAY_STEPS.map((item, index) => {
          const state = stateFor(index, active);
          return (
            <li
              key={item.key}
              data-state={state}
              aria-current={state === "current" ? "step" : undefined}
              className={cn(
                "flex min-w-0 items-center gap-2 rounded-md px-2.5 py-2",
                state === "current" && "bg-accent",
              )}
            >
              <span
                className={cn(
                  "flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold tabular-nums",
                  state === "upcoming"
                    ? "border border-border bg-card text-muted-foreground"
                    : "bg-primary text-primary-foreground",
                )}
              >
                {state === "complete" ? (
                  <Check aria-hidden="true" className="size-3.5" />
                ) : (
                  format.number(index + 1)
                )}
              </span>
              <span
                className={cn(
                  "font-medium leading-snug [overflow-wrap:anywhere]",
                  state === "upcoming" ? "text-muted-foreground" : "text-foreground",
                )}
              >
                {t(item.labelKey)}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
