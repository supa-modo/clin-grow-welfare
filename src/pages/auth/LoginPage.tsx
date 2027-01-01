import { useEffect, useRef, useState } from "react";
import {
  Link,
  Navigate,
  useLocation,
  useNavigate,
  useSearchParams,
} from "react-router-dom";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { FaEye, FaEyeSlash } from "react-icons/fa";
import { FcGoogle } from "react-icons/fc";
import { FiArrowRight } from "react-icons/fi";
import { TbMailFilled } from "react-icons/tb";
import { PiPasswordDuotone, PiSignInDuotone } from "react-icons/pi";

import { api } from "@/services/api";
import {
  finishGoogleSignIn,
  googleErrorMessage,
  googleSignInEnabled,
  readGoogleReturn,
  startGoogleSignIn,
  takePendingGoogleSignIn,
} from "@/services/googleSignIn";
import { useAuthStore } from "@/store/auth";
import { Button } from "@/components/ui/Button";
import FloatingLabelInput from "@/components/ui/FloatingLabelInput";
import Checkbox from "@/components/ui/Checkbox";
import {
  AuthPageShell,
  AuthErrorBanner,
  AuthLogoHeader,
} from "@/components/auth/AuthPageShell";
import { constitutionReturnTo } from "@/lib/constitutionReview";
import { signInRouteForUser, type AuthUser } from "@/lib/workspaces";

const rememberedIdentifier =
  localStorage.getItem("clingrow.rememberedIdentifier") ?? "";
const shouldRememberIdentifier =
  localStorage.getItem("clingrow.rememberIdentifier") === "true";

function prefilledLoginIdentifier(searchParams: URLSearchParams) {
  const fromQuery =
    searchParams.get("email") ?? searchParams.get("identifier") ?? "";
  if (fromQuery) return fromQuery;
  return shouldRememberIdentifier ? rememberedIdentifier : "";
}

const loginSchema = z.object({
  identifier: z.string().trim().min(1, "Email or phone number is required"),
  password: z.string().min(1, "Password is required"),
});

type LoginFormValues = z.infer<typeof loginSchema>;

function apiErrorMessage(error: unknown) {
  if (typeof error === "object" && error && "response" in error) {
    const response = (
      error as { response?: { data?: { message?: string; error?: string } } }
    ).response;
    return (
      response?.data?.message ??
      response?.data?.error ??
      "Login failed. Please try again or contact support"
    );
  }
  return "Login failed. Please try again or contact support";
}

export function LoginPage() {
  const [apiError, setApiError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberIdentifier, setRememberIdentifier] = useState(
    shouldRememberIdentifier,
  );
  const token = useAuthStore((s) => s.token);
  const user = useAuthStore((s) => s.user);
  const status = useAuthStore((s) => s.status);
  const setAuth = useAuthStore((s) => s.setAuth);
  const navigate = useNavigate();
  const location = useLocation();
  const [googleReturn] = useState(() => readGoogleReturn(location.hash));
  const googleReturnHandled = useRef(false);
  const [googleEnabled, setGoogleEnabled] = useState(Boolean(googleReturn));
  const [googleBusy, setGoogleBusy] = useState(Boolean(googleReturn?.code));
  const [searchParams] = useSearchParams();
  const sessionExpired = searchParams.get("session") === "expired";
  const initialIdentifier = prefilledLoginIdentifier(searchParams);
  const returnTo = constitutionReturnTo(searchParams.get("returnTo"));

  const {
    formState: { errors, isSubmitting },
    handleSubmit,
    register,
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    mode: "onTouched",
    defaultValues: {
      identifier: initialIdentifier,
      password: "",
    },
  });

  function finishSignIn(
    data: { token: string; user: AuthUser },
    destination?: string | null,
  ) {
    setAuth(data.token, data.user);
    navigate(destination ?? signInRouteForUser(data.user), { replace: true });
  }

  // Show the Google button only when the server has it set up.
  useEffect(() => {
    let cancelled = false;
    googleSignInEnabled().then(
      (enabled) => {
        if (!cancelled) setGoogleEnabled(enabled);
      },
      () => undefined,
    );
    return () => {
      cancelled = true;
    };
  }, []);

  // The browser's Back button can restore this page with the button still busy.
  useEffect(() => {
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) setGoogleBusy(false);
    };
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, []);

  // Finish a Google sign-in when Google sends the person back here.
  useEffect(() => {
    if (!googleReturn || googleReturnHandled.current) return;
    googleReturnHandled.current = true;
    const pending = takePendingGoogleSignIn();
    const fail = (message: string) => {
      setApiError(message);
      setGoogleBusy(false);
      navigate(location.pathname + location.search, { replace: true });
    };
    if (!googleReturn.code || !pending) {
      fail(googleErrorMessage(googleReturn.error ?? "expired"));
      return;
    }
    finishGoogleSignIn(googleReturn.code, pending.verifier).then(
      (data) =>
        finishSignIn(data, constitutionReturnTo(pending.returnTo ?? null)),
      (error) => fail(apiErrorMessage(error)),
    );
    // Runs once for the address this page opened with.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function continueWithGoogle() {
    setApiError("");
    setGoogleBusy(true);
    try {
      await startGoogleSignIn({ returnTo: returnTo ?? undefined });
    } catch {
      setApiError(googleErrorMessage());
      setGoogleBusy(false);
    }
  }

  if (status === "ready" && token) {
    return <Navigate to={returnTo ?? signInRouteForUser(user)} replace />;
  }

  const submit = handleSubmit(async (values) => {
    setApiError("");
    try {
      const { data } = await api.post<{ token: string; user: AuthUser }>(
        "/auth/login",
        values,
      );
      if (rememberIdentifier) {
        localStorage.setItem("clingrow.rememberIdentifier", "true");
        localStorage.setItem(
          "clingrow.rememberedIdentifier",
          values.identifier,
        );
      } else {
        localStorage.removeItem("clingrow.rememberIdentifier");
        localStorage.removeItem("clingrow.rememberedIdentifier");
      }

      finishSignIn(data, returnTo);
    } catch (error) {
      setApiError(apiErrorMessage(error));
    }
  });

  return (
    <AuthPageShell>
      <AuthLogoHeader />
      <div className="pb-1 text-center">
        <p className="mt-0.5 text-xs font-medium text-gray-900 lg:text-[0.9rem]">
          Sign in to access your Clin-Grow Welfare account
        </p>
      </div>

      {apiError ? <AuthErrorBanner message={apiError} /> : null}
      {returnTo && (
        <p className="mt-3 rounded-xl border border-primary-100 bg-primary-50 p-3 text-center text-[0.875rem] lg:text-[0.875rem] text-primary-800">
          Sign in to continue to your constitution suggestions.
        </p>
      )}
      {sessionExpired && !apiError ? (
        <AuthErrorBanner message="Your session has expired. Please sign in again." />
      ) : null}

      <form onSubmit={submit} className="pt-5 flex flex-col gap-2" noValidate>
        <div className="flex flex-col gap-4">
          <FloatingLabelInput
            label="Email or phone"
            type="text"
            inputMode="email"
            leftIcon={<TbMailFilled className="w-5 h-5" />}
            placeholder="your-email@example.com or 07…"
            data-testid="login-identifier"
            error={errors.identifier?.message}
            autoComplete="username"
            autoFocus
            className="min-h-11 rounded-xl text-[0.8rem] font-medium text-gray-800 placeholder:text-[0.8125rem] lg:text-sm"
            {...register("identifier")}
          />

          <FloatingLabelInput
            label="Account password"
            type={showPassword ? "text" : "password"}
            leftIcon={<PiPasswordDuotone className="w-4 h-4 text-gray-600" />}
            rightIcon={
              showPassword ? (
                <FaEyeSlash className="w-4 h-4" />
              ) : (
                <FaEye className="w-4 h-4" />
              )
            }
            onClickRightIcon={() => setShowPassword((v) => !v)}
            rightIconAriaLabel={
              showPassword ? "Hide password" : "Show password"
            }
            placeholder="Enter your password"
            data-testid="login-password"
            error={errors.password?.message}
            autoComplete="current-password"
            className="min-h-11 rounded-xl text-[0.8rem] font-medium text-gray-800 placeholder:text-[0.8125rem] lg:text-sm"
            {...register("password")}
          />

          <div className="flex items-center justify-between gap-3 px-1 pb-1">
            <Checkbox
              checked={rememberIdentifier}
              onChange={setRememberIdentifier}
              label="Remember me"
              size="md"
            />
            <Link
              to="/forgot-password"
              className="text-xs font-semibold text-brand-800 hover:text-brand-700 lg:text-[0.8125rem] hover:underline underline-offset-4 transition-colors"
            >
              Forgot password?
            </Link>
          </div>
        </div>

        <Button
          variant="primary"
          rounded="full"
          type="submit"
          disabled={isSubmitting || googleBusy}
          isLoading={isSubmitting}
          className="w-full py-[0.6rem] md:py-2.5 lg:py-3 bg-brand-700 hover:bg-brand-600"
          loadingText="Signing in…"
          data-testid="login-submit"
        >
          <div className="flex items-center font-google text-[0.75rem] md:text-[0.8125rem] lg:text-[0.8125rem] justify-center gap-2">
            {isSubmitting ? (
              <PiSignInDuotone className="w-[1.1rem] h-[1.1rem] lg:w-5 lg:h-5" />
            ) : (
              <>
                <PiSignInDuotone className="w-[1.1rem] h-[1.1rem] lg:w-5 lg:h-5" />
                <span>Sign in</span>
                <FiArrowRight className="h-4 w-4" aria-hidden="true" />
              </>
            )}
          </div>
        </Button>

        {googleEnabled ? (
          <>
            <div
              className="flex items-center gap-3 px-1 lg:px-4 py-1"
              role="separator"
              aria-label="or"
            >
              <span className="h-px flex-1 bg-gray-300" />
              <span className="text-[0.75rem] lg:text-[0.8125rem] font-medium text-gray-700">
                or
              </span>
              <span className="h-px flex-1 bg-gray-300" />
            </div>
            <button
              type="button"
              onClick={() => void continueWithGoogle()}
              disabled={googleBusy || isSubmitting}
              aria-busy={googleBusy}
              data-testid="login-google"
              className="flex w-full items-center justify-center gap-2.5 rounded-full border border-gray-300 bg-white py-[0.6rem] md:py-2.5 lg:py-3 font-google text-[0.75rem] md:text-[0.8125rem] lg:text-[0.8125rem] font-medium text-gray-800 shadow-xs transition-colors hover:border-gray-400 hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 disabled:cursor-not-allowed disabled:opacity-70"
            >
              {googleBusy ? (
                <span
                  className="h-[1.1rem] w-[1.1rem] lg:h-5 lg:w-5 animate-spin rounded-full border-2 border-gray-300 border-t-brand-700"
                  aria-hidden="true"
                />
              ) : (
                <FcGoogle
                  className="h-[1.1rem] w-[1.1rem] lg:h-5 lg:w-5"
                  aria-hidden="true"
                />
              )}
              <span>
                {googleBusy ? "Signing in with Google…" : "Sign in with Google"}
              </span>
            </button>
          </>
        ) : null}

        <p className="pt-3 text-center text-xs text-gray-800 lg:text-[0.8125rem]">
          Are you a new member?{" "}
          <Link
            to="/register"
            className="underline font-semibold text-brand-800 underline-offset-4 hover:text-red-600 hover:underline"
          >
            Register Now
          </Link>
        </p>
      </form>
      {/* <p className="mt-4 text-center text-[0.875rem] lg:text-[0.875rem]">
        <Link
          to="/constitution-suggestions"
          className="font-semibold text-brand-800 underline underline-offset-4"
        >
          Suggest a constitution amendment
        </Link>
      </p> */}
    </AuthPageShell>
  );
}
