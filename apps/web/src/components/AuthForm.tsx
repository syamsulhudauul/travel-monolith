"use client";

import React, { useState } from "react";
import { LogIn, UserPlus } from "lucide-react";
import { ApiProblemError } from "@/lib/api";
import { useAuth } from "./AuthProvider";

interface AuthFormProps {
  idPrefix: string;
  onSuccess?: () => void;
}

type AuthTab = "signin" | "register";

function formatAuthError(err: unknown, tab: AuthTab): string {
  if (err instanceof ApiProblemError) {
    if (err.problem.status === 401) {
      return "Invalid email or password.";
    }
    if (err.problem.status === 409) {
      return "An account with this email already exists. Please sign in instead.";
    }
    return err.problem.detail ?? err.message;
  }
  if (err instanceof Error) return err.message;
  return tab === "signin" ? "Sign in failed." : "Registration failed.";
}

export function AuthForm({ idPrefix, onSuccess }: AuthFormProps) {
  const { login, register } = useAuth();
  const [tab, setTab] = useState<AuthTab>("signin");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleTabChange = (nextTab: AuthTab) => {
    setTab(nextTab);
    setErrorMsg(null);
  };

  const handleFillDemoAccount = () => {
    setTab("signin");
    setEmail("ari@example.com");
    setPassword("TabiDemo2026!");
    setErrorMsg(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (tab === "register" && password.length < 8) {
      setErrorMsg("Password must be at least 8 characters.");
      return;
    }

    setSubmitting(true);
    try {
      if (tab === "signin") {
        await login(email, password);
      } else {
        await register(email, name, password);
      }
      onSuccess?.();
    } catch (err) {
      setErrorMsg(formatAuthError(err, tab));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <div
        role="tablist"
        aria-label="Authentication mode"
        className="grid grid-cols-2 rounded-xl border border-[#E5E2DC] bg-[#FAF9F7] p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === "signin"}
          onClick={() => handleTabChange("signin")}
          className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
            tab === "signin"
              ? "bg-white text-[#171717] shadow-2xs"
              : "text-[#52525B] hover:text-[#171717]"
          }`}
        >
          Sign In
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "register"}
          onClick={() => handleTabChange("register")}
          className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
            tab === "register"
              ? "bg-white text-[#171717] shadow-2xs"
              : "text-[#52525B] hover:text-[#171717]"
          }`}
        >
          Register
        </button>
      </div>

      <form onSubmit={handleSubmit} className="mt-4 space-y-3">
        {tab === "register" && (
          <div>
            <label
              htmlFor={`${idPrefix}-name`}
              className="block text-xs font-medium text-[#52525B]"
            >
              Full Name
            </label>
            <input
              id={`${idPrefix}-name`}
              type="text"
              required
              autoComplete="name"
              placeholder="Ari Pratama"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#E5E2DC] bg-[#FAF9F7] px-3.5 py-2 text-sm focus:border-[#BF0000] focus:bg-white focus:outline-none"
            />
          </div>
        )}

        <div>
          <label
            htmlFor={`${idPrefix}-email`}
            className="block text-xs font-medium text-[#52525B]"
          >
            Email
          </label>
          <input
            id={`${idPrefix}-email`}
            type="email"
            required
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1 w-full rounded-xl border border-[#E5E2DC] bg-[#FAF9F7] px-3.5 py-2 text-sm focus:border-[#BF0000] focus:bg-white focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor={`${idPrefix}-password`}
            className="block text-xs font-medium text-[#52525B]"
          >
            Password
          </label>
          <input
            id={`${idPrefix}-password`}
            type="password"
            required
            minLength={tab === "register" ? 8 : undefined}
            autoComplete={
              tab === "signin" ? "current-password" : "new-password"
            }
            placeholder={
              tab === "register" ? "At least 8 characters" : "Enter password"
            }
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1 w-full rounded-xl border border-[#E5E2DC] bg-[#FAF9F7] px-3.5 py-2 text-sm focus:border-[#BF0000] focus:bg-white focus:outline-none"
          />
          {tab === "register" && (
            <p className="mt-1 text-[11px] text-[#71717A]">
              Minimum 8 characters.
            </p>
          )}
        </div>

        {errorMsg && (
          <p
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-[#BF0000]"
          >
            {errorMsg}
          </p>
        )}

        <div className="flex flex-col gap-2 pt-1">
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#BF0000] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#990000] disabled:opacity-60"
          >
            {tab === "signin" ? (
              <>
                <LogIn className="h-4 w-4" />
                {submitting ? "Signing In..." : "Sign In"}
              </>
            ) : (
              <>
                <UserPlus className="h-4 w-4" />
                {submitting ? "Creating Account..." : "Create Account"}
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleFillDemoAccount}
            className="w-full rounded-xl border border-dashed border-[#E5E2DC] bg-[#FAF9F7] px-3 py-1.5 text-[11px] font-medium text-[#52525B] hover:border-[#BF0000]/40 hover:text-[#171717]"
          >
            Fill Local Demo Account (local standalone dev only)
          </button>
        </div>
      </form>
    </div>
  );
}
