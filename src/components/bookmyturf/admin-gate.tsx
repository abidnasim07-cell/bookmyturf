import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ShieldCheck } from "lucide-react";
import { toast } from "sonner";

import { useAuth } from "@/components/bookmyturf/auth-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

type Phase =
  | { kind: "loading" }
  | { kind: "ready" }
  | { kind: "verify"; factorId: string }
  | { kind: "enroll"; factorId: string; qr: string; secret: string }
  | { kind: "error"; message: string };

function Frame({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-mist px-5 py-10">
      <section className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-8">
        <span className="flex size-11 items-center justify-center rounded-xl bg-forest text-lime">
          <ShieldCheck className="size-6" aria-hidden="true" />
        </span>
        <h1 className="mt-6 text-2xl font-bold">{title}</h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">{description}</p>
        {children}
      </section>
    </main>
  );
}

/**
 * Admin pages stay hidden until the session has passed a one-time code (2FA).
 * The database enforces the same rule, so skipping this screen only shows empty pages.
 */
export function AdminGate({ children }: { children: ReactNode }) {
  const { signOut } = useAuth();
  const queryClient = useQueryClient();
  const [phase, setPhase] = useState<Phase>({ kind: "loading" });
  const [code, setCode] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setPhase({ kind: "loading" });
    const { data: level, error: levelError } =
      await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (levelError) {
      setPhase({
        kind: "error",
        message: "Could not check your security level. Reload and try again.",
      });
      return;
    }
    if (level.currentLevel === "aal2") {
      setPhase({ kind: "ready" });
      return;
    }
    const { data: factors, error: factorError } = await supabase.auth.mfa.listFactors();
    if (factorError) {
      setPhase({
        kind: "error",
        message: "Could not load your authenticator. Reload and try again.",
      });
      return;
    }
    const verified = factors.totp.find((factor) => factor.status === "verified");
    if (verified) {
      setPhase({ kind: "verify", factorId: verified.id });
      return;
    }
    // First sign-in: clear half-finished setups, then start a fresh one.
    for (const factor of factors.all) {
      if (factor.factor_type === "totp" && factor.status === "unverified") {
        await supabase.auth.mfa.unenroll({ factorId: factor.id });
      }
    }
    const { data: enrolled, error: enrollError } = await supabase.auth.mfa.enroll({
      factorType: "totp",
      issuer: "BookMyTurf Admin",
      friendlyName: "Admin authenticator",
    });
    if (enrollError || !enrolled) {
      setPhase({
        kind: "error",
        message: "Could not start authenticator setup. Reload and try again.",
      });
      return;
    }
    setPhase({
      kind: "enroll",
      factorId: enrolled.id,
      qr: enrolled.totp.qr_code,
      secret: enrolled.totp.secret,
    });
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (phase.kind !== "verify" && phase.kind !== "enroll") return;
    setMessage("");
    setBusy(true);
    try {
      const { data: challenge, error: challengeError } = await supabase.auth.mfa.challenge({
        factorId: phase.factorId,
      });
      if (challengeError || !challenge) throw challengeError ?? new Error("challenge");
      const { error: verifyError } = await supabase.auth.mfa.verify({
        factorId: phase.factorId,
        challengeId: challenge.id,
        code: code.trim(),
      });
      if (verifyError) throw verifyError;
      queryClient.clear();
      setCode("");
      setPhase({ kind: "ready" });
    } catch {
      setMessage(
        "That code did not work. Check the 6 digits in your authenticator app and try again.",
      );
    } finally {
      setBusy(false);
    }
  };

  const leave = () => void signOut().catch(() => toast.error("Could not sign out. Try again."));

  if (phase.kind === "ready") return <>{children}</>;

  if (phase.kind === "loading") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-mist">
        <p className="text-sm text-muted-foreground">Checking security…</p>
      </main>
    );
  }

  if (phase.kind === "error") {
    return (
      <Frame title="Security check failed" description={phase.message}>
        <div className="mt-6 flex gap-2">
          <Button onClick={() => void load()}>Try again</Button>
          <Button variant="outline" onClick={leave}>
            Sign out
          </Button>
        </div>
      </Frame>
    );
  }

  const enrolling = phase.kind === "enroll";
  return (
    <Frame
      title={enrolling ? "Set up two-step verification" : "Enter your verification code"}
      description={
        enrolling
          ? "Admin access needs an authenticator app. Scan the QR code with Google Authenticator, Authy or 1Password, then enter the 6-digit code."
          : "Open your authenticator app and enter the 6-digit code for BookMyTurf Admin."
      }
    >
      {enrolling && (
        <div className="mt-6 space-y-3">
          <img
            src={phase.qr}
            alt="QR code for your authenticator app"
            className="mx-auto size-48 rounded-lg border border-border bg-white p-2"
          />
          <p className="text-center text-xs text-muted-foreground">
            Can't scan? Enter this key manually:
          </p>
          <p className="break-all rounded-lg bg-muted px-3 py-2 text-center font-mono text-sm select-all">
            {phase.secret}
          </p>
        </div>
      )}
      <form className="mt-6 space-y-4" onSubmit={submit}>
        <div className="space-y-2">
          <Label htmlFor="admin-code">6-digit code</Label>
          <Input
            id="admin-code"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={code}
            onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))}
            className="h-12 text-center text-xl tracking-[0.4em]"
            autoFocus
          />
        </div>
        {message && (
          <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
            {message}
          </p>
        )}
        <Button
          type="submit"
          className="h-12 w-full bg-forest text-forest-foreground hover:bg-forest/90"
          disabled={busy || code.length !== 6}
        >
          {busy ? "Checking…" : enrolling ? "Turn on and continue" : "Verify"}
        </Button>
        <Button type="button" variant="ghost" className="w-full" onClick={leave}>
          Sign out
        </Button>
      </form>
    </Frame>
  );
}
