import { useEffect, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { LayoutDashboard, LogOut, MapPin, ClipboardList, ScrollText, ShieldCheck, Users, Wallet } from "lucide-react";
import { toast } from "sonner";

import { useAuth } from "@/components/bookmyturf/auth-provider";
import { Button } from "@/components/ui/button";
import { friendlyError } from "@/lib/bookmyturf";

const IDLE_LIMIT_MS = 15 * 60 * 1000;

const ADMIN_NAV = [
  { to: "/admin", label: "Overview", exact: true, icon: LayoutDashboard },
  { to: "/admin/turfs", label: "Turfs", exact: false, icon: MapPin },
  { to: "/admin/bookings", label: "Bookings", exact: false, icon: ClipboardList },
  { to: "/admin/users", label: "Users", exact: false, icon: Users },
  { to: "/admin/wallets", label: "Wallets", exact: false, icon: Wallet },
  { to: "/admin/activity", label: "Activity", exact: false, icon: ScrollText },
] as const;

export function AdminShell({ children }: { children: ReactNode }) {
  const { profile, signOut } = useAuth();
  const handleSignOut = () => void signOut().catch((error: unknown) => toast.error(friendlyError(error)));

  // Admin sessions end after 15 minutes without any activity.
  useEffect(() => {
    let timer = window.setTimeout(expire, IDLE_LIMIT_MS);
    function expire() {
      void signOut()
        .then(() => toast.message("Signed out after 15 minutes of inactivity."))
        .catch(() => undefined);
    }
    const reset = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(expire, IDLE_LIMIT_MS);
    };
    const events = ["pointerdown", "keydown", "scroll", "touchstart"] as const;
    events.forEach((name) => window.addEventListener(name, reset, { passive: true }));
    return () => {
      window.clearTimeout(timer);
      events.forEach((name) => window.removeEventListener(name, reset));
    };
  }, [signOut]);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col bg-rail text-rail-foreground md:flex">
        <div className="flex h-16 items-center gap-2.5 px-5">
          <span className="flex size-9 items-center justify-center rounded-xl bg-lime text-lime-foreground">
            <ShieldCheck className="size-5" aria-hidden="true" />
          </span>
          <span className="leading-tight">
            <span className="block font-bold">BookMyTurf</span>
            <span className="block text-xs text-rail-muted">Admin console</span>
          </span>
        </div>
        <nav aria-label="Admin sections" className="mt-4 flex flex-1 flex-col gap-1 px-3">
          {ADMIN_NAV.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                activeOptions={{ exact: item.exact }}
                className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-rail-muted transition-colors hover:bg-rail-active/60 hover:text-rail-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                activeProps={{ className: "bg-rail-active text-rail-foreground" }}
              >
                <Icon className="size-[18px]" aria-hidden="true" />
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="space-y-3 border-t border-rail-border p-4">
          <p className="truncate text-xs text-rail-muted">{profile?.email}</p>
          <Button
            variant="ghost"
            size="sm"
            className="w-full justify-start text-rail-muted hover:bg-rail-active/60 hover:text-rail-foreground"
            onClick={handleSignOut}
          >
            <LogOut aria-hidden="true" />
            Sign out
          </Button>
        </div>
      </aside>

      <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-border bg-card px-4 md:hidden">
        <span className="flex items-center gap-2 font-bold">
          <ShieldCheck className="size-5 text-forest dark:text-primary" aria-hidden="true" />
          Admin console
        </span>
        <Button variant="outline" size="sm" onClick={handleSignOut}>
          <LogOut aria-hidden="true" />
          Sign out
        </Button>
      </header>

      <main className="px-4 pb-28 pt-6 sm:px-8 md:ml-60 md:pb-12 md:pt-9">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>

      <nav
        aria-label="Admin sections"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-6 border-t border-border bg-card pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {ADMIN_NAV.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.to}
              to={item.to}
              activeOptions={{ exact: item.exact }}
              className="flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary"
              activeProps={{ className: "text-primary" }}
            >
              <Icon className="size-5" aria-hidden="true" />
              {item.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
