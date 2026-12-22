"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2, Mail } from "lucide-react";
import { getSupabase } from "@/lib/supabase/client";

/**
 * Email one-time code sign-in. Typing the 6-digit code (instead of tapping a link)
 * keeps the session inside the installed home-screen app on iPhone.
 */
export function LoginForm() {
  const router = useRouter();
  // Set by /auth/confirm when a link from the email has expired or was opened in another browser.
  const linkFailed = useSearchParams().get("error") === "link";
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"email" | "code">("email");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(linkFailed ? "That email link didn't work. Enter your email and we'll send you a code to type in instead." : null);

  async function sendCode(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error } = await getSupabase().auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: `${window.location.origin}/auth/confirm` },
    });
    setBusy(false);
    if (error) setError(error.message);
    else setStep("code");
  }

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error } = await getSupabase().auth.verifyOtp({ email: email.trim(), token: code.trim(), type: "email" });
    setBusy(false);
    if (error) setError("That code didn't work. Check it or send a new one.");
    else router.replace("/");
  }

  const input =
    "w-full rounded-lg border border-cream/20 bg-navy-deep px-4 py-3 text-lg text-cream placeholder:text-cream/40 focus:border-cream/60 focus:outline-none";
  const button =
    "flex w-full items-center justify-center gap-2 rounded-lg bg-crimson px-4 py-3 font-semibold text-cream disabled:opacity-60";

  return (
    <div className="mt-10 w-full max-w-sm">
      {step === "email" ? (
        <form onSubmit={sendCode} className="space-y-3">
          <input
            type="email"
            inputMode="email"
            autoComplete="email"
            required
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={input}
          />
          <button disabled={busy} className={button}>
            {busy ? <Loader2 className="size-5 animate-spin" /> : <Mail className="size-5" />} Email me a sign-in code
          </button>
        </form>
      ) : (
        <form onSubmit={verify} className="space-y-3">
          <p className="text-center text-sm text-cream/80">
            We emailed a code to <strong>{email}</strong>. Type it in below. It can take a minute, so check your spam folder too.
          </p>
          <input
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]*"
            maxLength={8}
            required
            placeholder="Enter code"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            className={`${input} text-center tracking-[0.4em]`}
          />
          <button disabled={busy} className={button}>
            {busy && <Loader2 className="size-5 animate-spin" />} Sign in
          </button>
          <button type="button" onClick={() => setStep("email")} className="w-full text-sm text-cream/60 underline">
            Use a different email
          </button>
        </form>
      )}
      {error && <p className="mt-3 text-center text-sm text-red-300">{error}</p>}
    </div>
  );
}
