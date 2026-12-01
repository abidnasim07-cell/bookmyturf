import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { CircleDot, LogOut, UserRound } from "lucide-react";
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
  { to: "/owner", label: "Dashboard", exact: true },
  { to: "/owner/turfs", label: "Turfs", exact: false },
  { to: "/owner/calendar", label: "Calendar", exact: false },
  { to: "/owner/bookings", label: "Bookings", exact: false },
  { to: "/owner/profile", label: "Profile", exact: false },
] as const;

export function OwnerShell({ children }: { children: ReactNode }) {
  const { profile, signOut } = useAuth();
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-5 sm:px-8">
          <Link to="/owner" className="flex items-center gap-2.5 font-bold" aria-label="Owner dashboard">
            <span className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <CircleDot className="size-5" aria-hidden="true" />
            </span>
            BookMyTurf <span className="hidden font-normal text-muted-foreground sm:inline">Owner workspace</span>
          </Link>
          <div className="flex items-center gap-2">
            <Button asChild variant="ghost" size="sm"><Link to="/">Player home</Link></Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" aria-label="Owner account menu">
                  <UserRound aria-hidden="true" />
                  <span className="hidden sm:inline">{profile?.full_name || "Owner"}</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuLabel>{profile?.email || "Owner account"}</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onSelect={(event) => {
                    event.preventDefault();
                    void signOut().catch((error: unknown) => toast.error(friendlyError(error)));
                  }}
                >
                  <LogOut aria-hidden="true" />
                  Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
        <nav aria-label="Owner sections" className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-5 pb-2 sm:px-8">
          {OWNER_NAV.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              activeOptions={{ exact: item.exact }}
              className="shrink-0 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-accent hover:text-foreground"
              activeProps={{ className: "bg-accent text-primary", "aria-current": "page" }}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </header>
      <main className="mx-auto max-w-7xl px-5 py-7 pb-10 sm:px-8 sm:py-10">{children}</main>
    </div>
  );
}