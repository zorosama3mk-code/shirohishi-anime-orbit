import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { toast } from "sonner";

type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

/** Offers to install the site as an app; hidden once it already runs installed. */
export function InstallButton() {
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);
  const [installed, setInstalled] = useState(true);

  useEffect(() => {
    setInstalled(window.matchMedia("(display-mode: standalone)").matches || navigator.userAgent.includes("Electron"));
    const onPrompt = (e: Event) => { e.preventDefault(); setPrompt(e as InstallPrompt); };
    const onInstalled = () => { setInstalled(true); setPrompt(null); toast.success("تم تثبيت التطبيق"); };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => { window.removeEventListener("beforeinstallprompt", onPrompt); window.removeEventListener("appinstalled", onInstalled); };
  }, []);

  if (installed) return null;

  async function install() {
    if (!prompt) {
      toast("لتثبيت التطبيق: افتح قائمة المتصفح واختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».");
      return;
    }
    await prompt.prompt();
    const { outcome } = await prompt.userChoice;
    if (outcome === "accepted") setPrompt(null);
  }

  return (
    <button onClick={() => void install()} aria-label="تثبيت التطبيق" title="تثبيت التطبيق"
      className="ms-auto flex shrink-0 items-center gap-1.5 rounded-lg bg-gradient-primary px-3 py-2 text-sm font-semibold text-primary-foreground">
      <Download className="h-4 w-4" /> <span className="hidden md:inline">تثبيت التطبيق</span>
    </button>
  );
}
