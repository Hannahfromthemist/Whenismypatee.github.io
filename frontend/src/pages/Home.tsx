import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { motion } from "motion/react";
import { toast } from "sonner";
import { Dices, Lock, Minus, Plus, RotateCcw, UtensilsCrossed, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Toaster } from "@/components/ui/sonner";
import { apiGet, apiPost, apiPut, ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { PlanState } from "@/lib/types";
import PetDialog, { FALLBACK_PET_IMG } from "@/components/PetDialog";
import ThemePicker, { applyTheme } from "@/components/ThemePicker";
import InstallBanner from "@/components/InstallBanner";

const DAYS = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];
const DAY_KEYS = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];
const MEALS = [
  { key: "matin", label: "Matin", time: "08h" },
  { key: "midi", label: "Midi", time: "12h30" },
  { key: "soir", label: "Soir", time: "19h30" },
];

function errDetail(e: unknown, fallback: string) {
  return e instanceof ApiError && e.body && typeof e.body === "object" && "detail" in e.body && typeof (e.body as { detail: unknown }).detail === "string"
    ? (e.body as { detail: string }).detail
    : fallback;
}

function parseDate(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function fmtDate(iso: string, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "long" }) {
  return parseDate(iso).toLocaleDateString("fr-FR", opts);
}

function dayDate(weekStart: string, offset: number) {
  const d = parseDate(weekStart);
  d.setDate(d.getDate() + offset);
  return d.toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
}

function nextPatee(plan: PlanState): string | null {
  if (!plan.schedule) return null;
  const idx = plan.schedule.findIndex((v, i) => v && i >= plan.current_slot);
  if (idx === -1) return null;
  const day = Math.floor(idx / 3);
  const meal = MEALS[idx % 3].label;
  const diff = day - plan.today_index;
  const when = diff === 0 ? "aujourd'hui" : diff === 1 ? "demain" : `dans ${diff} jours`;
  return `${DAYS[day]} ${meal} (${when})`;
}

export default function Home() {
  const qc = useQueryClient();
  const { data: plan, isError } = useQuery({
    queryKey: ["plan"],
    queryFn: () => apiGet<PlanState>("/plan"),
  });

  const [count, setCount] = useState<number>(4);
  useEffect(() => {
    if (plan) setCount(plan.patee_count);
  }, [plan?.patee_count]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (plan?.theme) applyTheme(plan.theme);
  }, [plan?.theme]);

  const [selectedDay, setSelectedDay] = useState<number>(0);
  useEffect(() => {
    if (plan) setSelectedDay(plan.today_index);
  }, [plan?.today_index]); // eslint-disable-line react-hooks/exhaustive-deps

  const setPlan = (p: PlanState) => qc.setQueryData(["plan"], p);

  const countMut = useMutation({
    mutationFn: (n: number) => apiPut<PlanState>("/plan/count", { patee_count: n }),
    onSuccess: setPlan,
    onError: (e) => {
      toast.error(errDetail(e, "Impossible d'enregistrer le nombre de patées"));
      qc.invalidateQueries({ queryKey: ["plan"] });
    },
  });

  const maxMut = useMutation({
    mutationFn: (n: number) => apiPut<PlanState>("/plan/max-per-day", { max_per_day: n }),
    onSuccess: (p) => {
      setPlan(p);
      setCount(p.patee_count);
    },
    onError: (e) => toast.error(errDetail(e, "Impossible d'enregistrer la limite par jour")),
  });

  const drawMut = useMutation({
    mutationFn: async () => {
      if (plan && count !== plan.patee_count) await apiPut<PlanState>("/plan/count", { patee_count: count });
      const [res] = await Promise.all([
        apiPost<PlanState>("/plan/draw"),
        new Promise((r) => setTimeout(r, 900)),
      ]);
      return res;
    },
    onSuccess: (p) => {
      setPlan(p);
      toast.success(`Tirage effectué : ${p.patee_count} patée${p.patee_count > 1 ? "s" : ""} pour ${p.pet_name} cette semaine !`);
    },
    onError: (e) => {
      toast.error(errDetail(e, "Le tirage a échoué"));
      qc.invalidateQueries({ queryKey: ["plan"] });
    },
  });

  const resetMut = useMutation({
    mutationFn: () => apiPost<PlanState>("/plan/reset"),
    onSuccess: (p) => {
      setPlan(p);
      toast("Tirage débloqué (mode test)");
    },
  });

  const maxPerDay = plan && !isError ? plan.max_per_day : 3;
  const maxTotal = maxPerDay * 7;

  const changeCount = (n: number) => {
    const v = Math.max(0, Math.min(maxTotal, n));
    setCount(v);
    countMut.mutate(v);
  };

  const locked = !!plan?.locked && !isError;
  const schedule = !isError ? plan?.schedule ?? null : null;
  const drawing = drawMut.isPending;
  const next = plan && !isError ? nextPatee(plan) : null;

  return (
    <div className="min-h-screen bg-linen paper-grain text-ink">
      <Toaster richColors />
      <main className="mx-auto max-w-5xl space-y-5 px-4 pt-[max(1.25rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:space-y-8 sm:px-6 sm:py-10">
        <InstallBanner />
        {/* Header */}
        <header
          data-testid="app-header"
          className="relative flex flex-wrap items-center gap-4 overflow-hidden rounded-3xl border border-[#E8E2D2] bg-white p-4 shadow-sm sm:flex-nowrap sm:gap-5 sm:p-7"
        >
          <img
            src={plan?.pet_photo ?? FALLBACK_PET_IMG}
            alt={plan ? `Photo de ${plan.pet_name}` : "Chat affamé attendant son repas"}
            data-testid="pet-photo"
            className="size-16 shrink-0 rounded-2xl object-cover ring-4 ring-sand sm:size-24"
          />
          <div className="min-w-0 flex-1 space-y-1">
            <h1 className="font-heading text-2xl font-semibold tracking-tight text-navy sm:text-4xl" data-testid="app-title">
              When is my patée ?
            </h1>
            <p className="text-sm text-[#56687F] sm:text-base">
              Les repas gourmands de{" "}
              <strong className="font-heading text-lg text-ink" data-testid="pet-name">
                {plan && !isError ? plan.pet_name : "votre compagnon"}
              </strong>
              , tirés au sort chaque semaine.
            </p>
          </div>
          <div className="flex w-full flex-col items-start gap-2 sm:w-auto sm:items-end">
            <div
              data-testid="current-week-badge"
              className="rounded-full bg-sand px-4 py-1.5 text-xs font-semibold text-ink"
            >
              {plan && !isError ? `Semaine du ${fmtDate(plan.week_start)} au ${fmtDate(plan.week_end)}` : "Semaine en cours"}
            </div>
            <div className="flex gap-2">
              <ThemePicker plan={isError ? undefined : plan} />
              <PetDialog plan={isError ? undefined : plan} />
            </div>
          </div>
        </header>

        <div className="grid gap-6 md:grid-cols-[1.3fr_1fr]">
          {/* Selector */}
          <section className="space-y-5 rounded-3xl border border-sand-border bg-sand p-6 shadow-sm sm:p-8">
            <div>
              <h2 className="font-heading text-xl font-semibold sm:text-2xl">Nombre de patées par semaine</h2>
              <p className="mt-1 text-sm text-[#5C6B7E]">Entre 0 et {maxTotal} repas ({maxPerDay} patée{maxPerDay > 1 ? "s" : ""} max / jour × 7 jours)</p>
            </div>
            <div className="space-y-2">
              <div className="text-xs font-semibold uppercase tracking-widest text-[#5C6B7E]">Patées maximum par jour</div>
              <div className="inline-flex rounded-full border border-sand-border bg-white p-1" role="radiogroup" data-testid="max-per-day-selector">
                {[1, 2, 3].map((n) => (
                  <button
                    key={n}
                    type="button"
                    role="radio"
                    aria-checked={maxPerDay === n}
                    data-testid={`max-per-day-${n}`}
                    disabled={locked || maxMut.isPending || !plan || isError}
                    onClick={() => maxMut.mutate(n)}
                    className={cn(
                      "min-w-12 rounded-full px-4 py-1.5 text-sm font-semibold transition-colors duration-200 disabled:cursor-not-allowed",
                      maxPerDay === n ? "bg-navy text-white" : "text-ink hover:bg-sand",
                      locked && maxPerDay !== n && "opacity-50",
                    )}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex items-center gap-4">
              <Button
                variant="outline"
                size="icon-lg"
                data-testid="btn-decrease-patee"
                aria-label="Diminuer"
                disabled={count <= 0 || locked}
                onClick={() => changeCount(count - 1)}
                className="rounded-full border-sand-border bg-white transition-transform active:scale-90"
              >
                <Minus />
              </Button>
              <div className="flex-1 text-center">
                <motion.div
                  key={count}
                  initial={{ scale: 0.8, opacity: 0.4 }}
                  animate={{ scale: 1, opacity: 1 }}
                  className="font-heading text-6xl font-bold text-navy"
                  data-testid="patee-count-display"
                >
                  {count}
                </motion.div>
                <div className="text-xs font-medium uppercase tracking-widest text-[#5C6B7E]">patée{count > 1 ? "s" : ""} / semaine (max {maxTotal})</div>
              </div>
              <Button
                variant="outline"
                size="icon-lg"
                data-testid="btn-increase-patee"
                aria-label="Augmenter"
                disabled={count >= maxTotal || locked}
                onClick={() => changeCount(count + 1)}
                className="rounded-full border-sand-border bg-white transition-transform active:scale-90"
              >
                <Plus />
              </Button>
            </div>
            <input
              type="range"
              min={0}
              max={maxTotal}
              value={count}
              disabled={locked}
              onChange={(e) => setCount(Number(e.target.value))}
              onPointerUp={(e) => changeCount(Number((e.target as HTMLInputElement).value))}
              onKeyUp={(e) => changeCount(Number((e.target as HTMLInputElement).value))}
              data-testid="patee-slider"
              aria-label="Nombre de patées par semaine"
              className="patee-range w-full cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
            />
            {locked && (
              <p className="text-xs text-[#5C6B7E]" data-testid="count-locked-hint">
                Le nombre sera modifiable au prochain tirage.
              </p>
            )}
          </section>

          {/* Draw CTA */}
          <section className="flex flex-col items-center justify-center space-y-4 rounded-3xl border border-[#E8E2D2] bg-white p-6 text-center shadow-sm">
            <Button
              data-testid="btn-random-draw"
              disabled={locked || drawing || !plan || isError}
              onClick={() => drawMut.mutate()}
              className={cn(
                "h-auto w-full gap-3 rounded-2xl px-6 py-5 text-base font-semibold shadow-lg transition-[transform,box-shadow,background-color] duration-200",
                locked
                  ? "bg-[#EAE3D2] text-[#1B3354] shadow-none"
                  : "bg-navy text-white shadow-navy/30 hover:-translate-y-0.5 hover:bg-navy-hover hover:shadow-xl active:translate-y-0",
              )}
            >
              {locked ? (
                <Lock className="size-5" />
              ) : (
                <Dices className={cn("size-6 text-honey", drawing && "animate-dice-shake")} />
              )}
              {locked ? "Tirage de la semaine effectué" : drawing ? "Tirage en cours…" : "Tirer au sort la semaine"}
            </Button>
            <div aria-live="polite" data-testid="draw-lock-status" className="text-sm text-[#55677C]">
              {locked && plan ? (
                <span data-testid="next-unlock-timer">
                  Prochain tirage disponible : <strong className="text-ink">lundi {fmtDate(plan.next_unlock)}</strong>
                </span>
              ) : (
                "Un seul tirage par semaine — choisissez bien !"
              )}
            </div>
          </section>
        </div>

        {/* Next patée */}
        {schedule && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            data-testid="next-patee-hero-card"
            className="flex items-center gap-4 rounded-2xl bg-navy p-5 text-white shadow-md"
          >
            <div className="grid size-11 shrink-0 place-items-center rounded-full bg-honey text-ink">
              <Sparkles className="size-5" />
            </div>
            <div>
              <div className="text-xs uppercase tracking-widest text-navy-soft">Prochaine patée</div>
              <div className="font-heading text-lg font-semibold" data-testid="next-patee-text">
                {next ?? "Plus de patée cette semaine… rendez-vous lundi !"}
              </div>
            </div>
            <div className="ml-auto hidden text-right text-sm text-navy-soft sm:block" data-testid="patee-summary">
              {schedule.filter(Boolean).length} patée(s) sur 21 repas
            </div>
          </motion.div>
        )}

        {/* Calendar */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <h2 className="font-heading text-2xl font-semibold">Planning de la semaine</h2>
            <div className="flex items-center gap-4 text-xs text-[#56687F]">
              <span className="flex items-center gap-1.5"><span className="size-3 rounded bg-navy" /> Patée</span>
              <span className="flex items-center gap-1.5"><span className="size-3 rounded border border-sand-border bg-[#F2ECE0]" /> Croquettes</span>
            </div>
          </div>

          {!schedule && (
            <div data-testid="calendar-empty" className="rounded-2xl border border-dashed border-sand-border bg-white/60 p-4 text-sm text-[#56687F]">
              Aucun tirage pour cette semaine. Lancez le tirage pour découvrir les repas patée !
            </div>
          )}

          <div className="flex gap-1.5 overflow-x-auto pb-1 md:hidden" role="tablist" data-testid="mobile-day-tabs">
            {DAYS.map((day, d) => {
              const active = selectedDay === d;
              const hasPatee = !!schedule?.slice(d * 3, d * 3 + 3).some(Boolean);
              const isToday = plan && !isError && plan.today_index === d;
              return (
                <button
                  key={day}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-testid={`day-tab-${DAY_KEYS[d]}`}
                  onClick={() => setSelectedDay(d)}
                  className={cn(
                    "relative flex min-w-0 flex-1 flex-col items-center rounded-2xl border px-1 py-2 transition-colors duration-200",
                    active ? "border-navy bg-navy text-white" : "border-[#E8E2D2] bg-white text-ink",
                    isToday && !active && "border-honey",
                  )}
                >
                  <span className="text-[11px] font-semibold uppercase">{day.slice(0, 3)}</span>
                  <span className="font-heading text-lg font-semibold leading-tight">
                    {plan && !isError ? dayDate(plan.week_start, d).split(" ")[0] : "\u00a0"}
                  </span>
                  <span className={cn("mt-0.5 size-1.5 rounded-full", hasPatee ? (active ? "bg-white" : "bg-navy") : "bg-transparent")} />
                </button>
              );
            })}
          </div>

          <div role="grid" data-testid="calendar-weekly-grid" className="grid grid-cols-1 gap-3 md:grid-cols-7">
            {DAYS.map((day, d) => {
              const isToday = plan && !isError && plan.today_index === d;
              return (
                <div
                  key={day}
                  role="row"
                  data-testid={`day-column-${DAY_KEYS[d]}`}
                  className={cn(
                    "rounded-2xl border bg-white p-3 shadow-sm",
                    isToday ? "border-honey ring-2 ring-honey/40" : "border-[#E8E2D2]",
                    selectedDay !== d && "hidden md:block",
                  )}
                >
                  <div className="mb-2 flex items-center justify-between md:flex-col md:items-start md:gap-0.5">
                    <div className="font-heading text-base font-semibold">{day}</div>
                    <div className="flex items-center gap-2">
                      {plan && !isError && <span className="text-xs text-[#56687F]">{dayDate(plan.week_start, d)}</span>}
                      {isToday && (
                        <span data-testid="today-badge" className="rounded-full bg-[#FEF3C7] px-2 py-0.5 text-[10px] font-bold uppercase text-[#78350F]">
                          Aujourd'hui
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-2">
                    {MEALS.map((meal, m) => {
                      const idx = d * 3 + m;
                      const isPatee = !!schedule?.[idx];
                      const past = plan && !isError && idx < plan.current_slot;
                      return (
                        <motion.div
                          key={`${meal.key}-${schedule ? "s" : "e"}`}
                          role="gridcell"
                          data-testid={`meal-slot-${DAY_KEYS[d]}-${meal.key}`}
                          data-patee={isPatee ? "true" : "false"}
                          initial={schedule ? { opacity: 0, rotateX: -70 } : false}
                          animate={{ opacity: 1, rotateX: 0 }}
                          transition={{ delay: schedule ? idx * 0.035 : 0, duration: 0.35 }}
                          className={cn(
                            "flex min-h-[72px] flex-col justify-between rounded-xl border p-3.5 transition-colors duration-200 md:min-h-[78px] md:p-2.5",
                            isPatee
                              ? "border-navy bg-navy text-white shadow-md shadow-navy/25"
                              : "border-sand-border/70 bg-[#F2ECE0] text-[#2C3E55]",
                            past && "opacity-55",
                          )}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-base font-semibold md:text-xs">{meal.label}</span>
                            <span className={cn("text-xs md:text-[10px]", isPatee ? "text-navy-soft" : "text-[#6E7F94]")}>{meal.time}</span>
                          </div>
                          {schedule ? (
                            isPatee ? (
                              <div className="flex items-center gap-1.5 text-sm font-bold text-white md:gap-1 md:text-xs">
                                <UtensilsCrossed className="size-4 md:size-3.5" /> Patée
                              </div>
                            ) : (
                              <div className="text-sm text-[#6E7F94] md:text-[11px]">Croquettes</div>
                            )
                          ) : (
                            <div className="text-sm text-[#6E7F94] md:text-[11px]">—</div>
                          )}
                        </motion.div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <footer className="flex justify-end pt-2">
          <Button
            variant="ghost"
            size="sm"
            data-testid="btn-reset-demo"
            disabled={!locked || resetMut.isPending}
            onClick={() => resetMut.mutate()}
            className="gap-1.5 text-xs text-[#56687F]"
          >
            <RotateCcw className="size-3.5" /> Débloquer le tirage (mode test)
          </Button>
        </footer>
      </main>
    </div>
  );
}
