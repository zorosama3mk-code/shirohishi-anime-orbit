import { Link } from "@tanstack/react-router";
import { Compass, Home, Library, Puzzle } from "lucide-react";
import { InstallButton } from "./InstallButton";

const items = [
  { to: "/", label: "الرئيسية", icon: Home },
  { to: "/explore", label: "اكسبلور", icon: Compass },
  { to: "/library", label: "مكتبتي", icon: Library },
  { to: "/addons", label: "الإضافات", icon: Puzzle },
] as const;

export function Header() {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-6 px-4">
        <Link to="/" className="font-display text-3xl text-gradient">شيروهيشي</Link>
        <nav className="flex min-w-0 gap-1 overflow-x-auto">
          {items.map(({ to, label, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              activeOptions={{ exact: to === "/" }}
              className="flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-sm text-muted-foreground transition hover:text-foreground"
              activeProps={{ className: "bg-secondary !text-foreground" }}
            >
              <Icon className="h-4 w-4" /> <span className="hidden sm:inline">{label}</span>
            </Link>
          ))}
        </nav>
        <InstallButton />
      </div>
    </header>
  );
}
