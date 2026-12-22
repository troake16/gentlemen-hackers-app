import type { Metadata } from "next";
import Image from "next/image";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const linkFailed = (await searchParams).error === "link";
  return (
    <div className="pt-safe flex min-h-dvh flex-col items-center bg-navy px-6 pt-16 text-cream">
      <Image src="/brand/crest.png" alt="Gentlemen Hackers Golf Club crest" width={140} height={140} priority />
      <h1 className="mt-6 font-display text-5xl leading-none tracking-wide">Gentlemen Hackers</h1>
      <p className="mt-1 text-sm text-cream/70">Members only. Sign in once and stay signed in.</p>
      <LoginForm linkFailed={linkFailed} />
    </div>
  );
}
