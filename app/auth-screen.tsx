"use client";

import { useActionState, useState } from "react";
import {
  ArrowRight,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  UserRound,
} from "lucide-react";
import {
  registerAction,
  requestPasswordResetAction,
  signInAction,
} from "@/app/actions/auth";

type AuthMode = "signIn" | "register" | "reset";

const inputClassName =
  "mt-[7px] min-h-11 w-full rounded-[5px] border border-[#dbe4f0] bg-white px-[15px] text-[15px] text-[#17263d] outline-none transition placeholder:text-[#94a0b0] hover:border-[#9bb2d0] focus:border-[#2463c4] focus:ring-2 focus:ring-[#2463c4]/20";
const labelClassName = "mb-4 block text-[13px] font-medium text-[#17263d]";
const buttonClassName =
  "flex min-h-[46px] w-full items-center justify-center gap-2 rounded-[5px] bg-[#2463c4] px-5 text-sm font-semibold text-white shadow-[0_2px_6px_rgba(24,75,158,.18)] transition hover:bg-[#184b9e] disabled:cursor-wait disabled:opacity-60";

export default function AuthScreen({
  initialMode = "signIn",
}: {
  initialMode?: AuthMode;
}) {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const [signInState, signInFormAction, isSigningIn] = useActionState(
    signInAction,
    null,
  );
  const [registerState, registerFormAction, isRegistering] = useActionState(
    registerAction,
    null,
  );
  const [resetState, resetFormAction, isResetting] = useActionState(
    requestPasswordResetAction,
    null,
  );

  const isRegisterMode = mode === "register";
  const isResetMode = mode === "reset";

  return (
    <main className="grid min-h-screen grid-cols-1 gap-2 bg-[#f3f6fc] p-2 min-[861px]:grid-cols-[minmax(0,1.05fr)_minmax(0,.95fr)] min-[861px]:p-4">
      <aside
        aria-label="Hope, Inc. ERP"
        className="relative flex min-h-[500px] flex-col justify-between gap-9 overflow-hidden rounded-lg bg-cover bg-center px-6 py-7 text-white sm:px-12 sm:py-9 min-[861px]:min-h-[calc(100vh-2rem)]"
        style={{
          backgroundImage:
            "linear-gradient(180deg,rgba(13,40,78,.16),rgba(13,40,78,.36) 38%,rgba(13,40,78,.88)),url('https://images.unsplash.com/photo-1576091160550-2173dba999ef?auto=format&fit=crop&w=1800&q=88')",
        }}
      >
        <div className="relative z-10 flex items-center gap-[11px]">
          <span className="grid size-[38px] shrink-0 place-items-center rounded-lg bg-[#2463c4] text-xl font-bold shadow-[inset_0_0_0_1px_rgba(255,255,255,.35)]">
            H
          </span>
          <span className="grid gap-[3px] leading-none">
            <span className="text-[15px] font-bold">Hope, Inc. ERP</span>
            <span className="text-[9px] font-bold text-white/75">TEAM LIQUID PH</span>
          </span>
        </div>

        <div className="relative z-10">
          <h1 className="max-w-[12ch] font-[Newsreader,Georgia,serif] text-[clamp(40px,5vw,56px)] leading-none">
            One workspace for Hope, Inc.
          </h1>
          <p className="mt-[18px] max-w-[42ch] text-[15px] leading-6 text-white/85">
            Sign in to manage customers, products, people and sales. New here?
            Register and an administrator will approve your account.
          </p>
        </div>

        <ul className="relative z-10 mb-0 grid max-w-[380px] list-none gap-2 p-0">
          {[
            ["Customers", "Accounts and payment terms"],
            ["Products", "Catalog with price history"],
            ["Human resources", "Employees, jobs, departments"],
            ["Sales", "Transactions and line items"],
          ].map(([name, description]) => (
            <li
              className="flex items-center justify-between gap-4 rounded-[5px] bg-[#0d284e]/50 px-[18px] py-3 shadow-[inset_0_0_0_1px_rgba(255,255,255,.18)] backdrop-blur-md"
              key={name}
            >
              <b className="text-sm font-semibold">{name}</b>
              <span className="text-right text-[13px] text-white/85">
                {description}
              </span>
            </li>
          ))}
        </ul>
      </aside>

      <section className="grid place-items-center px-3 py-6 sm:p-8">
        <div className="w-full max-w-[430px] rounded-lg border border-[#dce5f1] bg-white p-6 shadow-[0_14px_38px_rgba(23,38,61,.1)] sm:p-[30px]">
          <header className="mb-6">
            <p className="mb-2 text-[11px] font-bold uppercase text-[#2463c4]">
              Hope team workspace
            </p>
            <h2 className="font-[Newsreader,Georgia,serif] text-[34px] leading-[1.04] text-[#17263d]">
              {isResetMode
                ? "Reset your password"
                : isRegisterMode
                  ? "Create your account"
                  : "Welcome back"}
            </h2>
            <p className="mt-2 text-sm leading-[1.55] text-[#62728a]">
              {isResetMode
                ? "Enter your email and we'll send a password reset link."
                : isRegisterMode
                  ? "Register to request access to the Hope team workspace."
                  : "Sign in to your workspace to continue."}
            </p>
          </header>

          <div
            aria-label="Account access"
            className="mb-4 flex gap-1 rounded-[5px] bg-[#edf2f8] p-1"
            role="tablist"
          >
            <button
              aria-controls="sign-in-panel"
              aria-selected={!isRegisterMode}
              className={`flex-1 rounded-[4px] px-3.5 py-[9px] text-sm font-semibold transition ${
                !isRegisterMode
                  ? "bg-[#2463c4] text-white"
                  : "text-[#62728a] hover:text-[#17263d]"
              }`}
              onClick={() => setMode("signIn")}
              role="tab"
              type="button"
            >
              Sign in
            </button>
            <button
              aria-controls="register-panel"
              aria-selected={isRegisterMode}
              className={`flex-1 rounded-[4px] px-3.5 py-[9px] text-sm font-semibold transition ${
                isRegisterMode
                  ? "bg-[#2463c4] text-white"
                  : "text-[#62728a] hover:text-[#17263d]"
              }`}
              onClick={() => setMode("register")}
              role="tab"
              type="button"
            >
              Register
            </button>
          </div>

          {isResetMode ? (
            <form action={resetFormAction} id="reset-panel" role="tabpanel">
              <label className={labelClassName} htmlFor="reset-email">
                Account email
                <input
                  autoComplete="email"
                  className={inputClassName}
                  id="reset-email"
                  name="email"
                  required
                  type="email"
                />
              </label>
              {resetState?.error && <FormNotice error>{resetState.error}</FormNotice>}
              {resetState?.success && (
                <FormNotice>{resetState.message}</FormNotice>
              )}
              <button className={`${buttonClassName} mt-[18px]`} disabled={isResetting}>
                {isResetting ? "Sending reset link..." : "Send reset link"}
              </button>
              <button
                className="mt-3 text-sm font-medium text-[#2463c4] underline underline-offset-2"
                onClick={() => setMode("signIn")}
                type="button"
              >
                Back to sign in
              </button>
            </form>
          ) : isRegisterMode ? (
            <form
              action={registerFormAction}
              id="register-panel"
              role="tabpanel"
            >
              <label className={labelClassName} htmlFor="register-name">
                Full name
                <input
                  autoComplete="name"
                  className={inputClassName}
                  id="register-name"
                  maxLength={100}
                  minLength={2}
                  name="name"
                  required
                />
              </label>
              <label className={labelClassName} htmlFor="register-email">
                Work email
                <input
                  autoComplete="email"
                  className={inputClassName}
                  id="register-email"
                  name="email"
                  required
                  type="email"
                />
              </label>
              <label className={labelClassName} htmlFor="register-password">
                Password
                <input
                  autoComplete="new-password"
                  className={inputClassName}
                  id="register-password"
                  minLength={8}
                  name="password"
                  required
                  type="password"
                />
              </label>
              <p className="-mt-2 mb-4 text-xs text-[#62728a]">
                Use at least 8 characters. Your account will be reviewed before
                access is enabled.
              </p>
              <label
                className={labelClassName}
                htmlFor="register-confirm-password"
              >
                Confirm password
                <input
                  autoComplete="new-password"
                  className={inputClassName}
                  id="register-confirm-password"
                  minLength={8}
                  name="confirmPassword"
                  required
                  type="password"
                />
              </label>
              {registerState?.error && (
                <FormNotice error>{registerState.error}</FormNotice>
              )}
              {registerState?.success && (
                <FormNotice>{registerState.message}</FormNotice>
              )}
              <button
                className={`${buttonClassName} mt-[18px]`}
                disabled={isRegistering}
                type="submit"
              >
                {isRegistering ? "Submitting request..." : "Create account"}
              </button>
            </form>
          ) : (
            <form action={signInFormAction} id="sign-in-panel" role="tabpanel">
              <label className={labelClassName} htmlFor="sign-in-email">
                Email
                <span className="relative block">
                  <Mail
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#7a8aa0]"
                    size={17}
                    aria-hidden="true"
                  />
                  <input
                    autoComplete="email"
                    className={`${inputClassName} pl-10`}
                    id="sign-in-email"
                    name="email"
                    required
                    type="email"
                  />
                </span>
              </label>
              <label className={labelClassName} htmlFor="sign-in-password">
                Password
                <span className="relative block">
                  <LockKeyhole
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#7a8aa0]"
                    size={17}
                    aria-hidden="true"
                  />
                  <input
                    autoComplete="current-password"
                    className={`${inputClassName} pr-16 pl-10`}
                    id="sign-in-password"
                    name="password"
                    required
                    type={isPasswordVisible ? "text" : "password"}
                  />
                  <button
                    aria-label={isPasswordVisible ? "Hide password" : "Show password"}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded px-2 py-1 text-[13px] font-semibold text-[#2463c4] hover:bg-[#edf2f8]"
                    onClick={() => setIsPasswordVisible((visible) => !visible)}
                    type="button"
                  >
                    {isPasswordVisible ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </span>
              </label>
              {signInState?.error && <FormNotice error>{signInState.error}</FormNotice>}
              <button
                className={`${buttonClassName} mt-[18px]`}
                disabled={isSigningIn}
                type="submit"
              >
                {isSigningIn ? "Signing in..." : "Sign in"}
                {!isSigningIn && <ArrowRight size={17} aria-hidden="true" />}
              </button>
              <button
                className="mt-3 text-sm font-medium text-[#2463c4] underline underline-offset-2"
                onClick={() => setMode("reset")}
                type="button"
              >
                Forgot your password?
              </button>
            </form>
          )}

          <p className="mt-5 text-xs leading-5 text-[#62728a]">
            {isRegisterMode
              ? "New accounts receive the user role and remain pending until an administrator approves them."
              : "Your account is protected. Contact your workspace administrator if you need access."}
          </p>
        </div>
      </section>
    </main>
  );
}

function FormNotice({
  children,
  error = false,
}: {
  children: React.ReactNode;
  error?: boolean;
}) {
  return (
    <p
      aria-live={error ? "assertive" : "polite"}
      className={`rounded-[5px] border px-3.5 py-3 text-[13px] leading-5 ${
        error
          ? "border-[#f0c9c4] bg-[#fff5f3] text-[#9b3830]"
          : "border-[#cfe2d4] bg-[#f1f8f2] text-[#315b48]"
      }`}
    >
      {children}
    </p>
  );
}
