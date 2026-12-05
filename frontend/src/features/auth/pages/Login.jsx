import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Eye, EyeOff, LockKeyhole, Mail } from "lucide-react";
import { toast } from "../../../components/ui/toast.js";
import { exchangeGoogleOAuthCode, loginUser } from "../api/authApi.js";
import AuthPageRightPart from "../components/AuthPageRightPart";
import AuthMessageBanner from "../components/AuthMessageBanner";
import AuthMobileBanner from "../components/AuthMobileBanner";
import AuthMobileHeroArt from "../components/AuthMobileHeroArt.jsx";
import AuthBrandLogo from "../components/AuthBrandLogo.jsx";
import SignInwithGoogle from "../components/signinWithGoogle";
import { useUser } from "../../../context/useUserContext.jsx";
import useSafeTimeout from "../../../hooks/useSafeTimeout.js";
import ButtonLoader from "../../../components/ui/ButtonLoader.jsx";

function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formMessage, setFormMessage] = useState(null);

  const navigate = useNavigate();
  const safeTimeout = useSafeTimeout();
  const clearFormMessage = () => setFormMessage(null);
  const location = useLocation();
  const { fetchUserProfile } = useUser();

  const getReturnTo = () => {
    const from = location.state?.from;
    if (from) {
      if (typeof from === "string") return from !== "/login" ? from : "/";
      const full = `${from.pathname || "/"}${from.search || ""}${from.hash || ""}`;
      return full !== "/login" ? full : "/";
    }
    return "/";
  };

  const stripOAuthCodeFromUrl = () => {
    try {
      const url = new URL(window.location.href);
      let changed = false;
      for (const key of ["oauth_code", "oauth", "auth", "code", "success"]) {
        if (url.searchParams.has(key)) {
          const isSuccessKey =
            (key === "oauth" || key === "auth") &&
            url.searchParams.get(key) !== "success";
          if (isSuccessKey) continue;
          url.searchParams.delete(key);
          changed = true;
        }
      }
      if (changed) {
        window.history.replaceState(
          {},
          document.title,
          url.pathname + url.search + url.hash,
        );
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    let isActive = true;

    const completeGoogleLogin = async (oauthCode) => {
      clearFormMessage();
      setIsSubmitting(true);

      try {
        const response = await exchangeGoogleOAuthCode({ code: oauthCode });
        // Cookie-based session - no localStorage token. Backend sets HttpOnly cookies.
        stripOAuthCodeFromUrl();

        localStorage.setItem("isAuthenticated", "true");
        const profileLoaded = await fetchUserProfile({ force: true });

        if (!isActive) return;

        if (profileLoaded) {
          toast.success(response.data.message || "Logged in with Google");
          navigate(getReturnTo(), { replace: true });
        } else {
          localStorage.removeItem("isAuthenticated");
          setFormMessage({
            variant: "error",
            text: "Google login could not be verified. Please try again.",
          });
        }
      } catch (error) {
        if (!isActive) return;

        stripOAuthCodeFromUrl();
        localStorage.removeItem("isAuthenticated");
        setFormMessage({
          variant: "error",
          text:
            error.response?.data?.message ||
            "Google login failed. Please try again.",
        });
      } finally {
        if (isActive) setIsSubmitting(false);
      }
    };

    const params = new URLSearchParams(location.search);

    // Google callback failures now redirect here with a short code instead
    // of showing the user a raw JSON error page from the API.
    const oauthError = params.get("oauth_error");
    if (oauthError) {
      const OAUTH_ERROR_TEXT = {
        account_suspended: "Your account is suspended. Please contact support.",
        account_inactive: "Your account is inactive. Please contact support.",
        session_mismatch: "Google sign-in expired. Please try again.",
      };
      setFormMessage({
        variant: "error",
        text:
          OAUTH_ERROR_TEXT[oauthError] ||
          "Google sign-in failed. Please try again.",
      });
      try {
        const url = new URL(window.location.href);
        url.searchParams.delete("oauth_error");
        window.history.replaceState({}, document.title, url.pathname + url.search + url.hash);
      } catch {
        // ignore
      }
      return () => {
        isActive = false;
      };
    }

    const oauthCode = params.get("oauth_code");
    if (oauthCode) {
      completeGoogleLogin(oauthCode);
      return () => {
        isActive = false;
      };
    }

    if (params.get("oauth") === "success" || params.get("auth") === "success") {
      stripOAuthCodeFromUrl();
      localStorage.setItem("isAuthenticated", "true");
      fetchUserProfile({ force: true }).then((profileLoaded) => {
        if (!isActive) return;

        if (profileLoaded) {
          toast.success("Logged in with Google");
          navigate(getReturnTo(), { replace: true });
        } else {
          localStorage.removeItem("isAuthenticated");
          setFormMessage({
            variant: "error",
            text: "Google login could not be verified. Please try again.",
          });
        }
      });
    }

    return () => {
      isActive = false;
    };
  }, [location.search, navigate, fetchUserProfile]);

  const handleLogin = async (e) => {
    e.preventDefault();
    clearFormMessage();
    setIsSubmitting(true);

    try {
      const cleanEmail = email.trim().toLowerCase();
      const response = await loginUser({ email: cleanEmail, password });

      if (response.data.success) {
        // Cookie-based session - backend sets HttpOnly cookies, no token in storage
        toast.success(response.data.message || "Logged in successfully!");
        localStorage.setItem("isAuthenticated", "true");
        await fetchUserProfile({ force: true });
        // Honor return-to from ProtectedLayout
        navigate(getReturnTo(), { replace: true });
      }
    } catch (error) {
      if (error.response?.data?.accountBlocked) {
        setFormMessage({
          variant: "error",
          text: error.response.data.message,
        });
        return;
      }
      if (error.response?.data?.requiresVerification) {
        setFormMessage({
          variant: "info",
          text: "Please verify your email first. Redirecting you to the verification page…",
        });
        const cleanEmail = email.trim().toLowerCase();
        safeTimeout(
          () =>
            navigate("/checkEmail", {
              state: { email: cleanEmail, from: location.state?.from },
            }),
          1500,
        );
        return;
      }
      setFormMessage({
        variant: "error",
        text:
          error.response?.data?.message ||
          "Invalid email or password. Please try again.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Smart Error Parsing Logic
  const isError = formMessage?.variant === "error";
  const errorText = formMessage?.text?.toLowerCase() || "";
  
  // Highlight email if the error explicitly mentions 'email' or is a generic invalid error
  const hasEmailError = isError && (errorText.includes("email") || errorText.includes("invalid"));
  
  // Highlight password if the error explicitly mentions 'password' or is a generic invalid error
  const hasPasswordError = isError && (errorText.includes("password") || errorText.includes("invalid"));

  return (
    <div className="flex min-h-[100dvh] overflow-x-hidden select-none bg-[#F7F8FA] dark:bg-[#131313] md:h-[100dvh] md:overflow-hidden font-figtree">
      <div className="relative flex min-h-[100dvh] w-full flex-col bg-[#F7F8FA] dark:bg-[#131313] md:h-full md:min-h-0 md:w-[44%] lg:w-[41%] xl:w-[41%] 2xl:w-[41%]">
        <div className="relative isolate flex min-h-[100dvh] flex-col bg-gradient-to-br from-[#2f35f4] to-[#7472f5] text-white md:h-full md:min-h-0 md:bg-none md:bg-[#F7F8FA] dark:md:bg-[#131313] md:text-[#111827]">
          <AuthMobileHeroArt />

          {/* Logo */}
          <div className="flex shrink-0 items-center justify-center mt-[3.5vh] sm:mt-[4vh] md:justify-start md:mt-2 md:pl-4 xl:mt-4 xl:pl-7">
            <AuthBrandLogo />
          </div>

          <AuthMobileBanner />

          {/* Form card */}
          <div className="flex min-h-0 flex-1 items-end justify-center md:items-center font-figtree">
            <form
              onSubmit={handleLogin}
              className=" w-full h-[80dvh] md:h-auto overflow-y-auto overflow-x-hidden no-scrollbar rounded-t-[1.6rem] bg-[#F7F8FA] px-5 pb-8 pt-8 text-[#18181B] shadow-[0_-1.125rem_3.125rem_rgba(30,35,120,0.18)] dark:bg-[#131313] dark:text-white sm:px-10 md:mt-0 md:max-h-[calc(100dvh-5rem)] md:min-h-0 md:flex-none md:rounded-none md:overflow-y-auto md:overflow-x-hidden md:w-full md:max-w-[35vw] lg:max-w-[30vw] xl:max-w-[28.5vw] 2xl:max-w-[28.5vw] md:px-[1vw] 3xl:max-w-[56rem] md:py-0 md:shadow-none"
            >
              {/* Heading */}
              <div className="mb-4 md:mb-[2vh] lg:mb-4 xl:mb-[2.5vh] 2xl:mb-[2.6vh]">
                <h1 className="font-figtree text-[1.25rem] font-semibold leading-snug tracking-normal sm:text-[1.125rem] md:text-[1.15rem] lg:text-lg xl:text-[1.45rem] 2xl:text-[1.5rem]">
                  Welcome Back
                </h1>
                <p className="mt-1 font-figtree text-[0.75rem] leading-snug text-gray-700 dark:text-[#D6D6D6] sm:text-[0.8125rem] md:text-[0.72rem] lg:text-xs xl:text-[0.8rem] 2xl:text-[0.85rem]">
                  Login to your campus account to continue.
                </p>
              </div>

              {/* Google button */}
              <SignInwithGoogle />

              {/* Divider */}
              <div className="my-[3vh] sm:my-4 md:my-[2.8vh] lg:my-3 xl:my-[3vh] 2xl:my-[3vh] flex items-center gap-3">
                <div className="h-px flex-1 bg-slate-300/30 dark:bg-[#3A3A3A]" />
                <span className="text-[0.625rem] font-normal uppercase leading-tight tracking-[0.18em] text-gray-500 2xl:text-[0.65rem]">
                  or continue with
                </span>
                <div className="h-px flex-1 bg-slate-300/30 dark:bg-[#3A3A3A]" />
              </div>

              {formMessage ? (
                <div className="mb-3 sm:mb-3.5 md:mb-2.5 lg:mb-2.5 xl:mb-2.5">
                  <AuthMessageBanner variant={formMessage.variant}>
                    {formMessage.text}
                  </AuthMessageBanner>
                </div>
              ) : null}

              {/* Fields */}
              <div className="space-y-[2.7vh] sm:space-y-3.5 md:space-y-[2.1vh]  lg:space-y-2.5 xl:space-y-[2.2vh] 2xl:space-y-[2.3vh]">
                
                {/* Email */}
                <label className="block">
                  <span className="relative block group">
                    <Mail className="absolute left-3 top-1/2 size-4 md:size-3.5 xl:size-4 2xl:size-4 -translate-y-1/2 text-gray-500 sm:left-4 xl:left-4 2xl:left-4" />
                    <span
                      className={`pointer-events-none absolute left-10 sm:left-11 px-1 transition-all duration-200 ${
                        email
                          ? "-top-0 -translate-y-1/2 bg-white text-[0.625rem] text-[#393AF2] dark:bg-white dark:text-[#818cf8]"
                          : "top-1/2 -translate-y-1/2 text-[0.75rem] md:text-[0.7rem] xl:text-[0.75rem] text-gray-500/80"
                      } group-focus-within:-top-0 group-focus-within:-translate-y-1/2 group-focus-within:bg-white group-focus-within:text-[0.625rem] group-focus-within:text-[#393AF2] dark:group-focus-within:bg-white dark:group-focus-within:text-[#818cf8]`}
                    >
                      Email
                    </span>
                    <input
                      className={`h-[6.3vh] w-full rounded-xl border pl-10 pr-3 text-sm text-black auth-field outline-none transition placeholder:text-gray-500/60 dark:text-black sm:h-11 md:h-10 md:rounded-xl md:pl-11 md:text-sm lg:h-10 xl:h-[6.4vh] 2xl:h-[6.4vh] ${
                        hasEmailError
                          ? "border-red-500 bg-white focus:border-red-500 dark:border-red-500 dark:bg-white"
                          : "border-transparent bg-white focus:border-[#393AF2] focus:bg-white focus:ring-4 focus:ring-[#393AF2]/10 dark:bg-white dark:focus:bg-white"
                      }`}
                      type="email"
                      value={email}
                      placeholder=" "
                      maxLength={254}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        clearFormMessage();
                      }}
                      required
                    />
                  </span>
                </label>

                {/* Password */}
                <label className="block">
                  <span className="relative block group">
                    <LockKeyhole className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-gray-500 md:size-3.5 xl:size-4 2xl:size-4 sm:left-4 xl:left-4 2xl:left-4" />
                    <span
                      className={`pointer-events-none absolute left-10 sm:left-11 px-1 transition-all duration-200 ${
                        password
                          ? "-top-0 -translate-y-1/2 bg-white text-[0.625rem] text-[#393AF2] dark:bg-white dark:text-[#818cf8]"
                          : "top-1/2 -translate-y-1/2 text-[0.75rem] md:text-[0.7rem] xl:text-[0.75rem] text-gray-500/80"
                      } group-focus-within:-top-0 group-focus-within:-translate-y-1/2 group-focus-within:bg-white group-focus-within:text-[0.625rem] group-focus-within:text-[#393AF2] dark:group-focus-within:bg-white dark:group-focus-within:text-[#818cf8]`}
                    >
                      Password
                    </span>
                    <input
                      className={`h-[6.3vh] w-full rounded-xl border pl-10 pr-10 text-sm text-black auth-field outline-none transition placeholder:text-gray-500/60 dark:text-black sm:h-11 md:h-10 md:rounded-xl md:pl-11 md:pr-12 md:text-sm lg:h-10 xl:h-[6.4vh] 2xl:h-[6.4vh] ${
                        hasPasswordError
                          ? "border-red-500 bg-white focus:border-red-500 dark:border-red-500 dark:bg-white"
                          : "border-transparent bg-white focus:border-[#393AF2] focus:bg-white focus:ring-4 focus:ring-[#393AF2]/10 dark:bg-white dark:focus:bg-white"
                      }`}
                      type={showPassword ? "text" : "password"}
                      value={password}
                      maxLength={72}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        clearFormMessage();
                      }}
                      placeholder=" "
                      required
                    />
                    <button
                      type="button"
                      className="absolute right-3 top-1/2 -mr-2 -translate-y-1/2 p-2 text-gray-500 transition hover:text-[#393AF2] sm:right-4"
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label={
                        showPassword ? "Hide password" : "Show password"
                      }
                    >
                      {showPassword ? (
                        <EyeOff className="size-[1.125rem]" />
                      ) : (
                        <Eye className="size-[1.125rem]" />
                      )}
                    </button>
                  </span>
                </label>
              </div>

              {/* Forgot password */}
              <div className="mt-[2.2vh] flex justify-end xl:mt-[2.9vh] 2xl:mt-[2.5vh]">
                <Link
                  to="/forgot-password"
                  className="-my-2 inline-block py-2 text-[0.75rem] font-semibold text-[#393AF2] transition hover:text-[#2426C7] sm:text-xs md:text-[0.72rem] lg:text-xs xl:text-[0.75rem] 2xl:text-[0.759rem] "
                >
                  Forgot password ?
                </Link>
              </div>

              {/* Submit */}
              <button
                type="submit"
                disabled={isSubmitting}
                className="mt-[2.2vh] h-[6.3vh] w-full rounded-lg bg-[#393AF2] text-sm font-semibold text-white transition hover:bg-[#2829D8] focus:outline-none focus:ring-4 focus:ring-[#393AF2]/25 disabled:cursor-not-allowed disabled:opacity-60 sm:h-11 md:mt-3 md:h-10 md:text-xs lg:mt-3 lg:h-10 lg:text-sm xl:mt-[2.9vh] xl:h-[6.4vh] 2xl:h-[6.4vh 2xl:mt-[2.6vh]"
              >
                <ButtonLoader loading={isSubmitting} loadingText="Signing in…">Sign In</ButtonLoader>
              </button>

              {/* Sign up link */}
              <p className="mt-[2.7vh] text-center text-xs text-gray-700 sm:text-[0.8125rem] md:mt-[1.8vh] md:text-[0.7rem] lg:mt-2.5 lg:text-xs xl:mt-3.5 xl:text-sm 2xl:text-sm">
                Don&apos;t have an account?{" "}
                <Link
                  to="/signup"
                  className="-my-2 py-2 font-semibold text-blue-700 transition hover:text-[#2426C7]"
                >
                  Sign up
                </Link>
              </p>
            </form>
          </div>
        </div>
      </div>

      {/* ── RIGHT PANEL ── */}
      <AuthPageRightPart />
    </div>
  );
}

export default Login;