import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { getSessionUser } from "@/lib/session";
import type { SessionUser } from "@/lib/session";
import { useAction } from "@/lib/actions";
import { validateInput } from "@/lib/monstarx/validation";
import { emailInput, loginInput, signupInput } from "@/lib/store-input";
import { Alert } from "@/components/store";
import { Field } from "@/components/forms";

export type AuthSearch = {
  next?: "cart" | "checkout" | "wishlist";
  product?: string;
  order?: string;
};
export function authSearch(value: Record<string, unknown>): AuthSearch {
  return {
    order:
      typeof value.order === "string" &&
      /^[a-zA-Z0-9-]{1,100}$/.test(value.order)
        ? value.order
        : undefined,
    next:
      value.next === "cart" ||
      value.next === "checkout" ||
      value.next === "wishlist"
        ? value.next
        : undefined,
    product:
      typeof value.product === "string" &&
      /^[a-z0-9-]{1,100}$/.test(value.product)
        ? value.product
        : undefined,
  };
}
export function AuthForm({
  mode,
  viewer,
  search,
}: {
  mode: "login" | "signup";
  viewer: SessionUser | null;
  search: AuthSearch;
}) {
  const navigate = useNavigate();
  const [fields, setFields] = useState({ name: "", email: "", password: "" });
  const [recovered, setRecovered] = useState(false);
  const onward = () =>
    search.order
      ? navigate({ to: "/orders/$id", params: { id: search.order } })
      : search.product
        ? navigate({ to: "/product/$slug", params: { slug: search.product } })
        : navigate({
            to:
              search.next === "checkout"
                ? "/checkout"
                : search.next === "cart"
                  ? "/cart"
                  : search.next === "wishlist"
                    ? "/wishlist"
                    : "/account",
          });
  const login = useAction(
    () =>
      mode === "signup"
        ? authClient.signUp.email(fields)
        : authClient.signIn.email({
            email: fields.email,
            password: fields.password,
          }),
    {
      validate: () =>
        validateInput(mode === "signup" ? signupInput : loginInput, fields),
      onSuccess: onward,
    },
  );
  const out = useAction(() => authClient.signOut());
  const inspect = useAction(getSessionUser, {
    refresh: false,
    onSuccess: (user) => {
      setRecovered(!!user);
      if (user) void onward();
    },
  });
  return (
    <main className="container page">
      <section className="auth-wrap">
        <div className="eyebrow">
          <ShieldCheck size={14} /> YOUR MAC SPORT ACCOUNT
        </div>
        <h1>{mode === "signup" ? "Make your move." : "Welcome back."}</h1>
        {viewer ? (
          <>
            <p className="page-intro">
              You’re signed in as {viewer.name} ({viewer.email}).
            </p>
            <button className="btn btn-blue" onClick={onward}>
              Continue to your{" "}
              {search.product
                ? "product"
                : search.next === "checkout"
                  ? "checkout"
                  : search.next === "cart"
                    ? "bag"
                    : "account"}{" "}
              <ArrowRight size={16} />
            </button>
            <button
              className="btn btn-outline"
              disabled={!out.ready || out.uncertain}
              onClick={() => out.run()}
            >
              {out.pending ? "Signing out…" : "Sign out to switch account"}
            </button>
            <Alert error={out.error} />
          </>
        ) : (
          <>
            <p className="page-intro">
              {search.next === "checkout"
                ? mode === "signup"
                  ? "Create an account to continue to checkout. Your shopping bag is saved."
                  : "Sign in to continue to checkout. Your shopping bag is saved."
                : mode === "signup"
                  ? "Save your favourites in your bag and keep every order in one place."
                  : "Your gear, your bag, your next move."}
            </p>
            <form
              noValidate
              onSubmit={(event) => {
                event.preventDefault();
                login.run();
              }}
            >
              <fieldset disabled={!login.ready}>
                <fieldset disabled={login.pending || login.uncertain}>
                  {mode === "signup" && (
                    <Field
                      id="auth-name"
                      label="Full name"
                      value={fields.name}
                      required
                      autoComplete="name"
                      maxLength={80}
                      onChange={(e) =>
                        setFields({ ...fields, name: e.target.value })
                      }
                      error={login.fieldErrors.name}
                    />
                  )}
                  <Field
                    id="auth-email"
                    label="Email address"
                    type="email"
                    value={fields.email}
                    required
                    autoComplete="username"
                    maxLength={254}
                    onChange={(e) =>
                      setFields({ ...fields, email: e.target.value })
                    }
                    error={login.fieldErrors.email}
                  />
                  <Field
                    id="auth-password"
                    label="Password (at least 8 characters)"
                    type="password"
                    value={fields.password}
                    required
                    minLength={8}
                    maxLength={128}
                    autoComplete={
                      mode === "signup" ? "new-password" : "current-password"
                    }
                    onChange={(e) =>
                      setFields({ ...fields, password: e.target.value })
                    }
                    error={login.fieldErrors.password}
                  />
                  <button className="btn btn-blue" type="submit">
                    {login.pending
                      ? "Please wait…"
                      : mode === "signup"
                        ? "Create account"
                        : "Sign in"}{" "}
                    <ArrowRight size={16} />
                  </button>
                </fieldset>
              </fieldset>
              <Alert error={login.error} />
            </form>
            {login.uncertain && (
              <div className="notice-box">
                <p>Check whether you are signed in before trying again.</p>
                <button className="prose-link" onClick={() => inspect.run()}>
                  {inspect.pending ? "Checking…" : "Check sign-in status"}
                </button>
                <Alert
                  error={inspect.error}
                  success={recovered ? "You are signed in." : null}
                />
              </div>
            )}
            <div className="auth-links">
              <Link
                to={mode === "signup" ? "/login" : "/signup"}
                search={search}
              >
                {mode === "signup"
                  ? "Already a member? Sign in"
                  : "New here? Create an account"}
              </Link>
              <Link to="/forgot-password">Forgot password?</Link>
            </div>
          </>
        )}
      </section>
    </main>
  );
}
export function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const reset = useAction(
    () =>
      authClient.requestPasswordReset({ email, redirectTo: "/reset-password" }),
    {
      validate: () => validateInput(emailInput, { email }),
      onSuccess: () => setSent(true),
    },
  );
  return (
    <main className="container page">
      <section className="auth-wrap">
        <div className="eyebrow">LET’S GET YOU BACK IN</div>
        <h1>Reset your password.</h1>
        <p className="page-intro">
          Enter your account email. If it’s registered, we’ll email a reset link
          valid for one hour.
        </p>
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            reset.run();
          }}
        >
          <fieldset disabled={!reset.ready}>
            <fieldset disabled={reset.pending || reset.uncertain}>
              <Field
                id="reset-email"
                type="email"
                label="Email address"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                error={reset.fieldErrors.email}
              />
              <button className="btn btn-blue" type="submit">
                {reset.pending ? "Sending…" : "Email reset link"}
              </button>
            </fieldset>
          </fieldset>
          <Alert
            error={reset.error}
            success={sent ? "Check your inbox for your reset link." : null}
          />
          {reset.uncertain && (
            <p className="notice-box">
              Check your inbox before requesting another link.
            </p>
          )}
        </form>
        <div className="auth-links">
          <Link to="/login">Back to sign in</Link>
        </div>
      </section>
    </main>
  );
}
