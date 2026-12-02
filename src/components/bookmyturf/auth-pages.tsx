import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";

import { useAuth } from "@/components/bookmyturf/auth-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import {
  friendlyError,
  indianPhoneSchema,
  loginSchema,
  signupSchema,
  type LoginValues,
  type SignupValues,
} from "@/lib/bookmyturf";

function AuthFrame({
  children,
  title,
  description,
}: {
  children: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <main className="flex min-h-[calc(100vh-4rem)] items-center justify-center px-5 py-10 sm:px-8">
      <section className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-8">
        <Link
          to="/"
          className="inline-flex items-center gap-2 font-semibold"
          aria-label="BookMyTurf home"
        >
          <span className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            B
          </span>
          <span>BookMyTurf</span>
        </Link>
        <h1 className="mt-7 text-3xl font-bold">{title}</h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">{description}</p>
        {children}
      </section>
    </main>
  );
}

export function SignupPage() {
  const navigate = useNavigate();
  const { refresh } = useAuth();
  const [message, setMessage] = useState("");
  const form = useForm<SignupValues>({
    resolver: zodResolver(signupSchema),
    defaultValues: { fullName: "", phone: "", email: "", password: "", role: "player" },
  });
  const role = form.watch("role");

  const onSubmit = form.handleSubmit(async (values) => {
    setMessage("");
    const { data, error } = await supabase.auth.signUp({
      email: values.email,
      password: values.password,
      options: { data: { full_name: values.fullName, phone: values.phone, role: values.role } },
    });
    if (error) {
      setMessage(friendlyError(error));
      return;
    }
    if (!data.session || !data.user) {
      setMessage(
        "Your account was created, but sign-in did not start. Email confirmation must be disabled in Supabase Auth for this prototype.",
      );
      return;
    }
    const { error: roleError } = await supabase.rpc("assign_initial_role", { p_role: values.role });
    if (roleError) {
      setMessage(friendlyError(roleError));
      return;
    }
    await refresh();
    toast.success("Your account is ready.");
    await navigate({ to: values.role === "owner" ? "/owner" : "/" });
  });

  return (
    <AuthFrame title="Create your account" description="Choose how you’ll use BookMyTurf.">
      <form className="mt-7 space-y-4" onSubmit={onSubmit}>
        <div className="space-y-2">
          <Label htmlFor="signup-name">Full name</Label>
          <Input id="signup-name" autoComplete="name" {...form.register("fullName")} />
          {form.formState.errors.fullName && (
            <p className="text-sm text-destructive">{form.formState.errors.fullName.message}</p>
          )}
        </div>
        <div className="space-y-2">
          <Label htmlFor="signup-phone">10-digit Indian mobile</Label>
          <Input
            id="signup-phone"
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            maxLength={10}
            {...form.register("phone")}
          />
          {form.formState.errors.phone && (
            <p className="text-sm text-destructive">{form.formState.errors.phone.message}</p>
          )}
        </div>
        <div className="space-y-2">
          <Label htmlFor="signup-email">Email</Label>
          <Input id="signup-email" type="email" autoComplete="email" {...form.register("email")} />
          {form.formState.errors.email && (
            <p className="text-sm text-destructive">{form.formState.errors.email.message}</p>
          )}
        </div>
        <div className="space-y-2">
          <Label htmlFor="signup-password">Password</Label>
          <Input
            id="signup-password"
            type="password"
            autoComplete="new-password"
            {...form.register("password")}
          />
          {form.formState.errors.password && (
            <p className="text-sm text-destructive">{form.formState.errors.password.message}</p>
          )}
        </div>
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">I want to…</legend>
          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant={role === "player" ? "default" : "outline"}
              aria-pressed={role === "player"}
              className="h-12 whitespace-normal"
              onClick={() => form.setValue("role", "player", { shouldValidate: true })}
            >
              Book turfs
            </Button>
            <Button
              type="button"
              variant={role === "owner" ? "default" : "outline"}
              aria-pressed={role === "owner"}
              className="h-12 whitespace-normal"
              onClick={() => form.setValue("role", "owner", { shouldValidate: true })}
            >
              Own a turf
            </Button>
          </div>
        </fieldset>
        {message && (
          <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
            {message}
          </p>
        )}
        <Button type="submit" className="h-12 w-full" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting ? "Creating account…" : "Create account"}
        </Button>
      </form>
      <p className="mt-5 text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link to="/login" className="font-semibold text-primary">
          Log in
        </Link>
      </p>
    </AuthFrame>
  );
}

export function LoginPage() {
  const navigate = useNavigate();
  const { refresh } = useAuth();
  const [message, setMessage] = useState("");
  const form = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const onSubmit = form.handleSubmit(async (values) => {
    setMessage("");
    const { data, error } = await supabase.auth.signInWithPassword({
      email: values.email,
      password: values.password,
    });
    if (error || !data.user) {
      setMessage(friendlyError(error ?? new Error("LOGIN_REQUIRED")));
      return;
    }
    const { data: roleRow, error: roleError } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", data.user.id)
      .maybeSingle();
    if (roleError) {
      setMessage(friendlyError(roleError));
      return;
    }
    let role = roleRow?.role ?? null;
    if (!role) {
      // The role chosen at signup was never saved (signup returned before a session existed). Save it now.
      const wanted: unknown = data.user.user_metadata?.["role"];
      if (wanted === "player" || wanted === "owner") {
        const { data: granted, error: grantError } = await supabase.rpc("assign_initial_role", {
          p_role: wanted,
        });
        if (!grantError) role = granted;
      }
    }
    if (!role) {
      setMessage(
        "This account has no player or owner role yet. Create an account and choose one to continue.",
      );
      return;
    }
    await refresh();
    await navigate({ to: role === "admin" ? "/admin" : role === "owner" ? "/owner" : "/" });
  });

  return (
    <AuthFrame title="Welcome back" description="Log in with your email and password.">
      <form className="mt-7 space-y-4" onSubmit={onSubmit}>
        <div className="space-y-2">
          <Label htmlFor="login-email">Email</Label>
          <Input id="login-email" type="email" autoComplete="email" {...form.register("email")} />
          {form.formState.errors.email && (
            <p className="text-sm text-destructive">{form.formState.errors.email.message}</p>
          )}
        </div>
        <div className="space-y-2">
          <Label htmlFor="login-password">Password</Label>
          <Input
            id="login-password"
            type="password"
            autoComplete="current-password"
            {...form.register("password")}
          />
          {form.formState.errors.password && (
            <p className="text-sm text-destructive">{form.formState.errors.password.message}</p>
          )}
        </div>
        {message && (
          <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
            {message}
          </p>
        )}
        <Button type="submit" className="h-12 w-full" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting ? "Signing in…" : "Log in"}
        </Button>
      </form>
      <p className="mt-5 text-center text-sm text-muted-foreground">
        New to BookMyTurf?{" "}
        <Link to="/signup" className="font-semibold text-primary">
          Create an account
        </Link>
      </p>
    </AuthFrame>
  );
}
