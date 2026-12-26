import { useEffect, useRef, useState } from "react";
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from "react-router-dom";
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
import Input from "@/components/ui/Input";
import Checkbox from "@/components/ui/Checkbox";
import { RadioGroup, type RadioOption } from "@/components/ui/Radio";
import {
  AuthPageShell,
  AuthErrorBanner,
  AuthLogoHeader,
} from "@/components/auth/AuthPageShell";
import { defaultAuthHighlights } from "@/components/auth/authHighlights";
import { constitutionReturnTo } from "@/lib/constitutionReview";
import {
  canAccessWorkspace,
  defaultRouteForUser,
  routeForWorkspace,
  workspaceLabels,
  type AuthUser,
  type WorkspaceKey,
} from "@/lib/workspaces";

const rememberedIdentifier =
  localStorage.getItem("clingrow.rememberedIdentifier") ?? "";
const shouldRememberIdentifier =
  localStorage.getItem("clingrow.rememberIdentifier") === "true";
const rememberedWorkspace =
  (localStorage.getItem("clingrow.intendedWorkspace") as WorkspaceKey | null) ??
  "member";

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

const workspaceOptions: ReadonlyArray<RadioOption<WorkspaceKey>> = [
  { value: "member", label: "Member Portal" },
  { value: "officials", label: "Officials Portal" },
  // { value: "admin", label: "Admin Portal" },
];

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

function preferredWorkspaceForUser(user: AuthUser): WorkspaceKey {
  // if (canAccessWorkspace(user, "admin")) return "admin";
  if (canAccessWorkspace(user, "officials")) return "officials";
  return "member";
}

export function LoginPage() {
  const [apiError, setApiError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberIdentifier, setRememberIdentifier] = useState(
    shouldRememberIdentifier,
  );
  const [workspace, setWorkspace] = useState<WorkspaceKey>(rememberedWorkspace);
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
    chosenWorkspace: WorkspaceKey,
    destinationOverride?: string | null,
  ) {
    const signedInUser = data.user;
    const workspaceAllowed = canAccessWorkspace(signedInUser, chosenWorkspace);
    const fallbackDestination = defaultRouteForUser(signedInUser);
    const destination =
      destinationOverride ??
      (workspaceAllowed
        ? routeForWorkspace(signedInUser, chosenWorkspace)
        : fallbackDestination);

    localStorage.setItem(
      "clingrow.intendedWorkspace",
      workspaceAllowed
        ? chosenWorkspace
        : preferredWorkspaceForUser(signedInUser),
    );

    setAuth(data.token, signedInUser);
    navigate(
      destination && destination !== "/login"
        ? destination
        : fallbackDestination,
      { replace: true },
    );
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
        finishSignIn(
          data,
          pending.workspace,
          constitutionReturnTo(pending.returnTo ?? null),
        ),
      (error) => {
        setWorkspace(pending.workspace);
        fail(apiErrorMessage(error));
      },
    );
    // Runs once for the address this page opened with.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function continueWithGoogle() {
    setApiError("");
    setGoogleBusy(true);
    try {
      await startGoogleSignIn({ workspace, returnTo: returnTo ?? undefined });
    } catch {
      setApiError(googleErrorMessage());
      setGoogleBusy(false);
    }
  }

  if (status === "ready" && token) {
    return <Navigate to={returnTo ?? defaultRouteForUser(user)} replace />;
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

      finishSignIn(data, workspace, returnTo);
    } catch (error) {
      setApiError(apiErrorMessage(error));
    }
  });

  return (
    <AuthPageShell
      heading="Clin-Grow Welfare Self-Service Portal"
      sub="Secure platform for member records, fund administration, and organizational oversight."
      highlights={defaultAuthHighlights}
    >
      <AuthLogoHeader />
      <div className="pb-1 text-center">
        <h2 className="text-base md:text-[1.1rem] font-extrabold font-google text-brand-700 mb-1">
          Member Self Service Portal.
        </h2>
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

      <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 px-1 lg:px-4 justify-center">
        <RadioGroup<WorkspaceKey>
          name="workspace"
          value={workspace}
          onChange={setWorkspace}
          options={workspaceOptions}
          ariaLabel="Sign in workspace"
          size="md"
          variant="white"
        />
      </div>

      <form onSubmit={submit} className="pt-4 flex flex-col gap-2" noValidate>
        <div className="flex flex-col gap-4 px-1 lg:px-4">
          <Input
            label="Email or phone"
            labelClassName="text-gray-600"
            type="text"
            inputMode="email"
            leftIcon={<TbMailFilled className="w-5 h-5" />}
            placeholder="your-email@example.com or 07…"
            data-testid="login-identifier"
            error={errors.identifier?.message}
            autoComplete="username"
            autoFocus
            className="font-bold text-gray-800 placeholder:font-normal"
            {...register("identifier")}
          />

          <Input
            label="Account Password"
            labelClassName="text-gray-600"
            type={showPassword ? "text" : "password"}
            leftIcon={<PiPasswordDuotone className="w-4 h-4 text-gray-600" />}
            rightIcon={
              showPassword ? (
                <FaEyeSlash className="w-4 h-4" />
              ) : (
                <FaEye className="w-4 h-4" />
              )
            }
            OnClickRightIcon={() => setShowPassword((v) => !v)}
            rightIconAriaLabel={
              showPassword ? "Hide password" : "Show password"
            }
            placeholder="Enter your password"
            data-testid="login-password"
            error={errors.password?.message}
            autoComplete="current-password"
            className="font-bold text-gray-800 placeholder:font-normal"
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
              className="text-[0.75rem] lg:text-[0.875rem] font-semibold text-brand-700 hover:text-brand-600 hover:underline underline-offset-4 transition-colors"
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
          <div className="flex items-center font-google text-[0.75rem] md:text-[0.8125rem] lg:text-[0.875rem] justify-center gap-2">
            {isSubmitting ? (
              <PiSignInDuotone className="w-[1.1rem] h-[1.1rem] lg:w-5 lg:h-5" />
            ) : (
              <>
                <PiSignInDuotone className="w-[1.1rem] h-[1.1rem] lg:w-5 lg:h-5" />
                <span>Sign in to {workspaceLabels[workspace]}</span>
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
              <span className="h-px flex-1 bg-gray-200" />
              <span className="text-[0.75rem] lg:text-[0.8125rem] font-medium text-gray-500">
                or
              </span>
              <span className="h-px flex-1 bg-gray-200" />
            </div>
            <button
              type="button"
              onClick={() => void continueWithGoogle()}
              disabled={googleBusy || isSubmitting}
              aria-busy={googleBusy}
              data-testid="login-google"
              className="flex w-full items-center justify-center gap-2.5 rounded-full border border-gray-300 bg-white py-[0.6rem] md:py-2.5 lg:py-3 font-google text-[0.75rem] md:text-[0.8125rem] lg:text-[0.875rem] font-medium text-gray-800 shadow-xs transition-colors hover:border-gray-400 hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 disabled:cursor-not-allowed disabled:opacity-70"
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

        <p className="text-center text-xs md:text-[0.875rem] lg:text-[0.875rem] text-ink-500 pt-3 lg:pt-4">
          Are you a New member?{" "}
          <Link
            to="/register"
            className="text-xs lg:text-sm underline  font-semibold text-brand-700 underline-offset-4 hover:text-red-600 hover:underline"
          >
            Register Now
          </Link>
        </p>
      </form>
      {/* <p className="mt-4 text-center text-[0.875rem] lg:text-[0.875rem]">
        <Link
          to="/constitution-suggestions"
          className="font-semibold text-brand-700 underline underline-offset-4"
        >
          Suggest a constitution amendment
        </Link>
      </p> */}
    </AuthPageShell>
  );
}
