import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { CalendarDays, CircleDot, ClipboardList, LayoutDashboard, LogOut, MapPin, UserRound } from "lucide-react";
import { toast } from "sonner";

import { useAuth } from "@/components/bookmyturf/auth-provider";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { friendlyError } from "@/lib/bookmyturf";

const OWNER_NAV = [
  { to: "/owner", label: "Today", exact: true, icon: LayoutDashboard },
  { to: "/owner/turfs", label: "Turfs", exact: false, icon: MapPin },
  { to: "/owner/calendar", label: "Calendar", exact: false, icon: CalendarDays },
  { to: "/owner/bookings", label: "Bookings", exact: false, icon: ClipboardList },
  { to: "/owner/profile", label: "Profile", exact: false, icon: UserRound },
] as const;

function Logo({ onRail = false }: { onRail?: boolean }) {
  return (
    <Link to="/owner" className="flex items-center gap-2.5" aria-label="Owner dashboard">
      <span className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
        <CircleDot className="size-5" aria-hidden="true" />
      </span>
      <span className="leading-tight">
        <span className="block font-bold">BookMyTurf</span>
        {onRail && <span className="block text-xs text-rail-muted">Owner workspace</span>}
      </span>
    </Link>
  );
}

export function OwnerShell({ children }: { children: ReactNode }) {
  const { profile, signOut } = useAuth();
  const handleSignOut = () => void signOut().catch((error: unknown) => toast.error(friendlyError(error)));

  return (
    <div className="min-h-screen bg-background text-foreground">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col bg-rail text-rail-foreground md:flex">
        <div className="flex h-16 items-center px-5">
          <Logo onRail />
        </div>
        <nav aria-label="Owner sections" className="mt-4 flex flex-1 flex-col gap-1 px-3">
          {OWNER_NAV.map((item) => {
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
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{profile?.full_name || "Owner"}</p>
            <p className="truncate text-xs text-rail-muted">{profile?.email}</p>
          </div>
          <div className="flex gap-2">
            <Button asChild variant="ghost" size="sm" className="flex-1 text-rail-muted hover:bg-rail-active/60 hover:text-rail-foreground">
              <Link to="/">Player view</Link>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="text-rail-muted hover:bg-rail-active/60 hover:text-rail-foreground"
              aria-label="Sign out"
              onClick={handleSignOut}
            >
              <LogOut aria-hidden="true" />
            </Button>
          </div>
        </div>
      </aside>

      <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-border bg-card px-4 md:hidden">
        <Logo />
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" aria-label="Owner account menu">
              <UserRound aria-hidden="true" />
              <span className="max-w-24 truncate">{profile?.full_name || "Owner"}</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuLabel>{profile?.email || "Owner account"}</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link to="/">Player view</Link>
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={(event) => {
                event.preventDefault();
                handleSignOut();
              }}
            >
              <LogOut aria-hidden="true" />
              Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </header>

      <main className="px-4 pb-28 pt-6 sm:px-8 md:ml-60 md:pb-12 md:pt-9">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>

      <nav
        aria-label="Owner sections"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-border bg-card pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {OWNER_NAV.map((item) => {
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
