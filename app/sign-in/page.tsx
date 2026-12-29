"use client";

import { useState, type FormEvent } from "react";
import { authClient } from "@/lib/auth-client";

export default function SignInPage() {
  const [isSignUp, setIsSignUp] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setLoading(true);

    const form = new FormData(e.currentTarget);
    const email = String(form.get("email"));
    const password = String(form.get("password"));

    const { error } = isSignUp
      ? await authClient.signUp.email({ email, password, name: String(form.get("name")) })
      : await authClient.signIn.email({ email, password });

    if (error) {
      setError(error.message ?? "Something went wrong");
      setLoading(false);
      return;
    }
    // Full navigation so no state from a previous user survives
    window.location.assign("/");
  }

  const input = "w-full rounded-md border px-3 py-2 bg-transparent";

  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <form onSubmit={handleSubmit} className="w-full max-w-sm space-y-3">
        <h1 className="text-2xl font-semibold">{isSignUp ? "Create account" : "Sign in"}</h1>

        {isSignUp && <input name="name" placeholder="Name" required className={input} />}
        <input name="email" type="email" placeholder="Email" required className={input} />
        <input name="password" type="password" placeholder="Password" minLength={8} required className={input} />

        {error && <p className="text-sm text-red-500">{error}</p>}

        <button disabled={loading} className="w-full rounded-md border px-3 py-2 font-medium disabled:opacity-50">
          {loading ? "Please wait..." : isSignUp ? "Sign up" : "Sign in"}
        </button>

        <button type="button" onClick={() => { setIsSignUp(!isSignUp); setError(""); }} className="w-full text-sm underline">
          {isSignUp ? "Have an account? Sign in" : "No account? Sign up"}
        </button>
      </form>
    </main>
  );
}
