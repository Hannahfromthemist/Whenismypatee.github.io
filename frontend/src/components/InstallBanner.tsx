import { useEffect, useState } from "react";
import { Download, Share, X } from "lucide-react";
import { Button } from "@/components/ui/button";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DISMISS_KEY = "patee-install-dismissed";

function isStandalone() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function isIos() {
  return /iphone|ipad|ipod/i.test(navigator.userAgent);
}

// Shows an "install" banner: native prompt on Android/Chrome, instructions on iOS Safari.
export default function InstallBanner() {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [hidden, setHidden] = useState(() => isStandalone() || localStorage.getItem(DISMISS_KEY) === "1");

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => setHidden(true);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const ios = isIos();
  if (hidden || (!deferred && !ios)) return null;

  const dismiss = () => {
    localStorage.setItem(DISMISS_KEY, "1");
    setHidden(true);
  };

  const install = async () => {
    if (!deferred) return;
    await deferred.prompt();
    const { outcome } = await deferred.userChoice;
    if (outcome === "accepted") setHidden(true);
    setDeferred(null);
  };

  return (
    <div
      data-testid="install-banner"
      className="flex items-center gap-3 rounded-2xl border border-[#E8E2D2] bg-white p-3 pr-2 shadow-sm"
    >
      <img src="/icon-192.png" alt="" className="size-11 shrink-0 rounded-xl" />
      <div className="min-w-0 flex-1 text-sm">
        <div className="font-semibold text-ink">Installer l'appli sur votre téléphone</div>
        {ios && !deferred ? (
          <div className="text-xs text-[#56687F]" data-testid="install-ios-hint">
            Touchez <Share className="inline size-3.5 align-text-bottom" /> Partager puis « Sur l'écran d'accueil ».
          </div>
        ) : (
          <div className="text-xs text-[#56687F]">Accès en un geste, en plein écran.</div>
        )}
      </div>
      {deferred && (
        <Button size="sm" data-testid="btn-install-app" onClick={install} className="gap-1.5 bg-navy text-white hover:bg-navy-hover">
          <Download className="size-3.5" /> Installer
        </Button>
      )}
      <Button variant="ghost" size="icon-sm" aria-label="Fermer" data-testid="btn-dismiss-install" onClick={dismiss}>
        <X />
      </Button>
    </div>
  );
}
