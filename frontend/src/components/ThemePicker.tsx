import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Check, Palette } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { apiPut } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { PlanState, ThemeKey } from "@/lib/types";

export const THEMES: { key: ThemeKey; label: string; color: string }[] = [
  { key: "ciel", label: "Bleu ciel", color: "#3B9BDB" },
  { key: "sauge", label: "Vert sauge", color: "#6FA383" },
  { key: "rose", label: "Rose poudré", color: "#D9849B" },
  { key: "lavande", label: "Lavande", color: "#9C8FD6" },
  { key: "peche", label: "Pêche", color: "#E5946A" },
  { key: "menthe", label: "Menthe", color: "#4FB3A9" },
];

export const THEME_STORAGE_KEY = "patee-theme";

export function applyTheme(theme: ThemeKey) {
  const root = document.documentElement;
  if (theme === "ciel") delete root.dataset.theme;
  else root.dataset.theme = theme;
  localStorage.setItem(THEME_STORAGE_KEY, theme);
}

export default function ThemePicker({ plan }: { plan: PlanState | undefined }) {
  const qc = useQueryClient();
  const current = plan?.theme ?? "ciel";

  const mut = useMutation({
    mutationFn: (theme: ThemeKey) => apiPut<PlanState>("/plan/theme", { theme }),
    onMutate: (theme) => {
      const prev = qc.getQueryData<PlanState>(["plan"]);
      if (prev) qc.setQueryData(["plan"], { ...prev, theme });
      applyTheme(theme);
      return { prev };
    },
    onSuccess: (p) => qc.setQueryData(["plan"], p),
    onError: (_e, _t, ctx) => {
      if (ctx?.prev) {
        qc.setQueryData(["plan"], ctx.prev);
        applyTheme(ctx.prev.theme);
      }
      toast.error("Impossible d'enregistrer la couleur");
    },
  });

  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            variant="outline"
            size="sm"
            data-testid="btn-theme-picker"
            disabled={!plan}
            className="gap-1.5 rounded-full border-sand-border bg-white"
          />
        }
      >
        <Palette className="size-3.5" /> Couleur
      </PopoverTrigger>
      <PopoverContent align="end" className="w-64 bg-white" data-testid="theme-picker-panel">
        <div className="mb-3 font-heading text-base font-semibold text-ink">Choisir une teinte</div>
        <div className="grid grid-cols-3 gap-3">
          {THEMES.map((t) => {
            const active = current === t.key;
            return (
              <button
                key={t.key}
                type="button"
                data-testid={`theme-option-${t.key}`}
                aria-pressed={active}
                onClick={() => !active && mut.mutate(t.key)}
                className="group flex flex-col items-center gap-1.5"
              >
                <span
                  style={{ backgroundColor: t.color }}
                  className={cn(
                    "grid size-10 place-items-center rounded-full shadow-sm ring-offset-2 transition-transform duration-200 group-hover:scale-110",
                    active && "ring-2 ring-ink/70",
                  )}
                >
                  {active && <Check className="size-4 text-white" />}
                </span>
                <span className="text-[11px] text-[#56687F]">{t.label}</span>
              </button>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
}
