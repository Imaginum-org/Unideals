import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  Check,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  UserRound,
} from "lucide-react";
import { registerUser } from "../api/authApi.js";
import { toast } from "../../../components/ui/toast.js";
import AuthPageRightPart from "../components/AuthPageRightPart";
import AuthMessageBanner from "../components/AuthMessageBanner";
import AuthMobileBanner from "../components/AuthMobileBanner";
import AuthMobileHeroArt from "../components/AuthMobileHeroArt.jsx";
import AuthBrandLogo from "../components/AuthBrandLogo.jsx";
import LegalAgreementModal from "../components/LegalAgreementModal";
import PasswordStrengthMeter from "../components/PasswordStrengthMeter";
import SignInwithGoogle from "../components/signinWithGoogle";
import {
  isPasswordStrongEnough,
  suggestPassword,
} from "../utils/passwordStrength.js";
import useSafeTimeout from "../../../hooks/useSafeTimeout.js";
import ButtonLoader from "../../../components/ui/ButtonLoader.jsx";

function Signup() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [fname, setFname] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formMessage, setFormMessage] = useState(null);
  const [legalTab, setLegalTab] = useState(null);
  const [acceptedLegal, setAcceptedLegal] = useState(false);
  const [legalMeta, setLegalMeta] = useState(null);

  const navigate = useNavigate();
  const location = useLocation();
  const safeTimeout = useSafeTimeout();
  const showPasswordOk = isPasswordStrongEnough(password);

  const clearFormMessage = () => setFormMessage(null);

  const handleRegister = async (e) => {
    e.preventDefault();
    clearFormMessage();

    if (!isPasswordStrongEnough(password)) {
      setFormMessage({
        variant: "error",
        text: "Please meet all password requirements below before continuing.",
      });
      return;
    }

    if (password !== confirmPassword) {
      setFormMessage({
        variant: "error",
        text: "Passwords do not match. Please re-enter the same password.",
      });
      return;
    }

    setIsSubmitting(true);

    try {
      const cleanEmail = email.trim().toLowerCase();
      const cleanName = fname.trim();
      const response = await registerUser({
        name: cleanName,
        email: cleanEmail,
        password,
        // Additive legal consent metadata (backend ignores unknown fields).
        acceptedLegal,
        legalVersion: legalMeta?.version || "v1.0",
        legalAcceptedAt: legalMeta?.acceptedAt || new Date().toISOString(),
      });

      if (response.data.success) {
        setFormMessage({
          variant: "success",
          text:
            response.data.message ||
            "Account created successfully! Check your email to verify your account.",
        });
        const returnTo = location.state?.from;
        safeTimeout(() => {
          navigate("/checkEmail", {
            state: { email: cleanEmail, from: returnTo },
          });
        }, 1400);
      }
    } catch (error) {
      // Never log the axios error object: its config carries the request body (password).
      console.error("Signup failed:", error?.response?.status, error?.response?.data?.message || error?.message);
      setFormMessage({
        variant: "error",
        text:
          error.response?.data?.message ||
          "An error occurred connecting to the server.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Smart Error Parsing Logic for Signup
  const isError = formMessage?.variant === "error";
  const errorText = formMessage?.text?.toLowerCase() || "";

  // Highlight full name if the error explicitly mentions 'name'
  const hasNameError = isError && errorText.includes("name");

  // Highlight email if the error explicitly mentions 'email'
  const hasEmailError = isError && errorText.includes("email");

  // Highlight password if the error explicitly mentions 'password' or 'requirements'
  const hasPasswordError =
    isError &&
    (errorText.includes("password") ||
      errorText.includes("requirements") ||
      errorText.includes("match"));

  // Highlight confirm field specifically when passwords don't match
  const hasConfirmError =
    isError && (errorText.includes("match") || errorText.includes("password"));

  return (
    <div className="flex min-h-[100dvh] overflow-x-hidden select-none bg-[#F7F8FA] dark:bg-[#131313] md:h-[100dvh] md:overflow-hidden">
      {legalTab ? (
        <LegalAgreementModal
          activeTab={legalTab}
          onTabChange={setLegalTab}
          onClose={() => setLegalTab(null)}
          onAccept={() => {
            setAcceptedLegal(true);
            setLegalMeta({
              version: "v1.0",
              acceptedAt: new Date().toISOString(),
            });
            setLegalTab(null);
          }}
        />
      ) : null}

      {/* ── LEFT PANEL ── */}
      <div className="relative flex min-h-[100dvh] w-full flex-col bg-[#F7F8FA] font-figtree dark:bg-[#131313] md:h-full md:min-h-0 md:w-[44%] lg:w-[41%] xl:w-[41%] 2xl:w-[41%]">
        <div className="relative isolate flex min-h-[100dvh] flex-col bg-gradient-to-br from-[#2f35f4] to-[#7472f5] text-white md:h-full md:min-h-0 md:bg-none md:bg-[#F7F8FA] dark:md:bg-[#131313] md:text-[#111827]">
          <AuthMobileHeroArt />

          {/* Logo */}
          <div className="flex shrink-0 items-center justify-center mt-[3.5vh] sm:mt-[4vh] md:justify-start md:mt-2 md:pl-4 xl:mt-4 xl:pl-7">
            <AuthBrandLogo />
          </div>

          <AuthMobileBanner />

          {/* Form card */}
          <div className="flex min-h-0 flex-1 items-end justify-center md:items-center  xl:px-16">
            <form
              onSubmit={handleRegister}
              className=" w-full h-[80dvh] md:h-auto overflow-y-auto overflow-x-hidden no-scrollbar rounded-t-[1.6rem] bg-[#F7F8FA] px-5 pb-8 pt-8 text-[#18181B] shadow-[0_-1.125rem_3.125rem_rgba(30,35,120,0.18)] dark:bg-[#131313] dark:text-white sm:px-10 md:mt-0 md:max-h-[calc(100dvh-5rem)] md:min-h-0 md:flex-none md:rounded-none md:overflow-y-auto md:overflow-x-hidden md:w-full md:max-w-[35vw] lg:max-w-[30vw] xl:max-w-[28.5vw] 2xl:max-w-[28.5vw] md:px-[1vw] 3xl:max-w-[56rem] md:p-0 md:shadow-none"
            >
              {/* Heading */}
              <div className="mb-4 md:mb-[2vh] lg:mb-2.5 xl:mb-[2.5vh] 2xl:mb-[2.6vh]">
                <h1 className="font-figtree text-[1.25rem] sm:text-[1.125rem] md:text-[1.15rem] lg:text-lg xl:text-[1.2rem] 2xl:text-[1.5rem] font-semibold leading-snug tracking-normal">
                  Create Account
                </h1>
                <p className="mt-1 font-figtree text-[0.75rem] leading-snug text-gray-700 dark:text-[#D6D6D6] sm:text-[0.8125rem] md:text-[0.72rem] lg:text-xs xl:text-[0.8rem] 2xl:text-[0.85rem]">
                  Enter your details to start your academic journey.
                </p>
              </div>

              {/* Google button */}
              <SignInwithGoogle />

              {/* Divider */}
              <div className="my-[2.8vh] sm:my-4 md:my-[2.8vh] lg:my-2.5 xl:my-[3vh] 2xl:my-[3vh] flex items-center gap-3">
                <div className="h-px flex-1 bg-slate-300/30 dark:bg-[#3A3A3A]" />
                <span className="text-[0.5625rem] font-normal uppercase leading-tight tracking-[0.18em] text-gray-500 sm:text-[0.625rem] md:text-[0.49rem] xl:text-[0.525rem] 2xl:text-[0.6rem]">
                  or register with email
                </span>
                <div className="h-px flex-1 bg-slate-300/30 dark:bg-[#3A3A3A]" />
              </div>

              {formMessage ? (
                <div className="mb-3 sm:mb-3.5 md:mb-2.5 lg:mb-2.5 xl:mb-[2vh]">
                  <AuthMessageBanner variant={formMessage.variant}>
                    {formMessage.text}
                  </AuthMessageBanner>
                </div>
              ) : null}

              {/* Fields */}
              <div className="space-y-[2.4vh] sm:space-y-3.5 md:space-y-[2.1vh] lg:space-y-2.5 xl:space-y-[2.2vh] 2xl:space-y-[2.3vh]">
                {/* Full Name */}
                <label className="block">
                  <span className="relative block group">
                    <UserRound className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-gray-500 sm:left-4 md:size-3.5 xl:size-4 2xl:size-4" />
                    <span
                      className={`pointer-events-none absolute left-10 sm:left-11 px-1 transition-all duration-200 ${
                        fname
                          ? "-top-0 -translate-y-1/2 bg-white text-[0.625rem] text-[#393AF2] dark:bg-white dark:text-[#818cf8]"
                          : "top-1/2 -translate-y-1/2 text-[0.75rem] md:text-[0.7rem] xl:text-[0.75rem] text-gray-500/80"
                      } group-focus-within:-top-0 group-focus-within:-translate-y-1/2 group-focus-within:bg-white group-focus-within:text-[0.625rem] group-focus-within:text-[#393AF2] dark:group-focus-within:bg-white dark:group-focus-within:text-[#818cf8] 2xl:text-xs`}
                    >
                      Full Name
                    </span>
                    <input
                      className={`h-[6.3vh] w-full rounded-xl border pl-10 pr-3 text-sm text-black auth-field outline-none transition placeholder:text-gray-500/60 dark:text-black sm:h-11 md:h-10 md:rounded-xl md:pl-11 lg:h-10 xl:h-[6.4vh] 2xl:h-[6.4vh] md:text-sm ${
                        hasNameError
                          ? "border-red-500 bg-white focus:border-red-500 dark:border-red-500 dark:bg-white"
                          : "border-transparent bg-white focus:border-[#393AF2] focus:bg-white focus:ring-4 focus:ring-[#393AF2]/10 dark:bg-white dark:focus:bg-white"
                      }`}
                      type="text"
                      placeholder=" "
                      value={fname}
                      maxLength={60}
                      onChange={(e) => {
                        setFname(e.target.value);
                        clearFormMessage();
                      }}
                      required
                    />
                  </span>
                </label>

                {/* Email */}
                <label className="block">
                  <span className="relative block group">
                    <Mail className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-gray-500 sm:left-4 md:size-3.5  xl:size-4 2xl:size-4" />
                    <span
                      className={`pointer-events-none absolute left-10 sm:left-11 px-1 transition-all duration-200 ${
                        email
                          ? "-top-0 -translate-y-1/2 bg-white text-[0.625rem] text-[#393AF2] dark:bg-white dark:text-[#818cf8]"
                          : "top-1/2 -translate-y-1/2 text-[0.75rem] md:text-[0.7rem] xl:text-[0.75rem] text-gray-500/80"
                      } group-focus-within:-top-0 group-focus-within:-translate-y-1/2 group-focus-within:bg-white group-focus-within:text-[0.625rem] group-focus-within:text-[#393AF2] dark:group-focus-within:bg-white dark:group-focus-within:text-[#818cf8] 2xl:text-xs`}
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
                      placeholder=" "
                      value={email}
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
                    <LockKeyhole className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-gray-500 sm:left-4 md:size-3.5   xl:size-4 2xl:size-4" />
                    <span
                      className={`pointer-events-none absolute left-10 sm:left-11 px-1 transition-all duration-200 ${
                        password
                          ? "-top-0 -translate-y-1/2 bg-white text-[0.625rem] text-[#393AF2] dark:bg-white dark:text-[#818cf8]"
                          : "top-1/2 -translate-y-1/2 text-[0.75rem] md:text-[0.7rem] xl:text-[0.75rem] text-gray-500/80"
                      } group-focus-within:-top-0 group-focus-within:-translate-y-1/2 group-focus-within:bg-white group-focus-within:text-[0.625rem] group-focus-within:text-[#393AF2] dark:group-focus-within:bg-white dark:group-focus-within:text-[#818cf8] 2xl:text-xs`}
                    >
                      Password
                    </span>
                    <input
                      className={`h-[6.3vh] w-full rounded-xl border pl-10 text-sm text-black auth-field outline-none transition placeholder:text-gray-500/60 dark:text-black sm:h-11 md:h-10 md:rounded-xl md:pl-11 md:text-sm lg:h-10 xl:h-[6.4vh] 2xl:h-[6.4vh] pr-20 ${
                        hasPasswordError
                          ? "border-red-500 bg-white focus:border-red-500 dark:border-red-500 dark:bg-white"
                          : "border-transparent bg-white focus:border-[#393AF2] focus:bg-white focus:ring-4 focus:ring-[#393AF2]/10 dark:bg-white dark:focus:bg-white"
                      }`}
                      type={showPassword ? "text" : "password"}
                      placeholder=" "
                      value={password}
                      maxLength={72}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        clearFormMessage();
                      }}
                      required
                    />
                    <div className="absolute right-[2.7rem] top-1/2 -translate-y-1/2 flex items-center gap-2">
                      {showPasswordOk ? (
                        <span className="text-emerald-600 dark:text-emerald-400">
                          <Check className="size-[1rem]" strokeWidth={3} />
                        </span>
                      ) : null}
                    </div>
                    <button
                      type="button"
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 transition hover:text-[#393AF2] sm:right-4"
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
                  <PasswordStrengthMeter
                    password={password}
                    email={email}
                    onSuggest={() => {
                      const fresh = suggestPassword(fname, email);
                      setPassword(fresh);
                      setConfirmPassword(fresh);
                      clearFormMessage();
                      toast.success("Strong password filled. Save it somewhere safe.", {
                        id: "suggest-password",
                      });
                    }}
                  />
                </label>

                {/* Confirm Password */}
                <label className="block">
                  <span className="relative block group">
                    <LockKeyhole className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-gray-500 sm:left-4 md:size-3.5   xl:size-4 2xl:size-4" />
                    <span
                      className={`pointer-events-none absolute left-10 sm:left-11 px-1 transition-all duration-200 ${
                        confirmPassword
                          ? "-top-0 -translate-y-1/2 bg-white text-[0.625rem] text-[#393AF2] dark:bg-white dark:text-[#818cf8]"
                          : "top-1/2 -translate-y-1/2 text-[0.75rem] md:text-[0.7rem] xl:text-[0.75rem] text-gray-500/80"
                      } group-focus-within:-top-0 group-focus-within:-translate-y-1/2 group-focus-within:bg-white group-focus-within:text-[0.625rem] group-focus-within:text-[#393AF2] dark:group-focus-within:bg-white dark:group-focus-within:text-[#818cf8] 2xl:text-xs`}
                    >
                      Confirm Password
                    </span>
                    <input
                      className={`h-[6.3vh] w-full rounded-xl border pl-10 text-sm text-black auth-field outline-none transition placeholder:text-gray-500/60 dark:text-black sm:h-11 md:h-10 md:rounded-xl md:pl-11 md:text-sm lg:h-10 xl:h-[6.4vh] 2xl:h-[6.4vh] pr-12 ${
                        hasConfirmError
                          ? "border-red-500 bg-white focus:border-red-500 dark:border-red-500 dark:bg-white"
                          : "border-transparent bg-white focus:border-[#393AF2] focus:bg-white focus:ring-4 focus:ring-[#393AF2]/10 dark:bg-white dark:focus:bg-white"
                      }`}
                      type={showConfirmPassword ? "text" : "password"}
                      placeholder=" "
                      value={confirmPassword}
                      maxLength={72}
                      onChange={(e) => {
                        setConfirmPassword(e.target.value);
                        clearFormMessage();
                      }}
                      required
                    />
                    <button
                      type="button"
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 transition hover:text-[#393AF2] sm:right-4"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      aria-label={
                        showConfirmPassword ? "Hide password" : "Show password"
                      }
                    >
                      {showConfirmPassword ? (
                        <EyeOff className="size-[1.125rem]" />
                      ) : (
                        <Eye className="size-[1.125rem]" />
                      )}
                    </button>
                  </span>
                </label>
              </div>

              {/* Terms checkbox */}
              <label className="mt-[2.2vh] flex items-start gap-2.5 text-[0.6875rem] leading-snug text-gray-700 sm:text-[0.625rem] md:mt-[1.8vh] md:gap-2 md:text-[0.55rem] lg:mt-2.5 lg:gap-2.5 lg:text-[0.6875rem] xl:mt-2.6 xl:gap-2.5 xl:text-[0.6875rem] 2xl:text-[0.75rem] 2xl:mt-[2.2vh]">
                <input
                  type="checkbox"
                  required
                  checked={acceptedLegal}
                  onChange={(event) => {
                    const checked = event.target.checked;
                    setAcceptedLegal(checked);
                    if (checked && !legalMeta) {
                      setLegalMeta({
                        version: "v1.0",
                        acceptedAt: new Date().toISOString(),
                      });
                    }
                  }}
                  className="mt-0.2 size-3.5 rounded border-slate-300/50 bg-white text-[#393AF2] accent-[#393AF2] focus:ring-[#393AF2] md:mt-[0.2vh] xl:mt-[0.1vh] md:size-2.5 lg:size-3 xl:size-3 shrink-0  2xl:size-3 2xl:mt-[0.19vh] dark:border-zinc-500 dark:bg-white"
                />
                <span>
                  I agree to the{" "}
                  <button
                    type="button"
                    onClick={() => setLegalTab("terms")}
                    className="font-medium text-[#393AF2]"
                  >
                    Terms & Conditions
                  </button>{" "}
                  and{" "}
                  <button
                    type="button"
                    onClick={() => setLegalTab("privacy")}
                    className="font-medium text-[#393AF2]"
                  >
                    Privacy Policy
                  </button>
                  .
                </span>
              </label>

              {/* Submit */}
              <button
                type="submit"
                disabled={isSubmitting}
                className="mt-[2.2vh] h-[6.3vh] sm:h-11 md:h-10 lg:h-10 xl:h-[6.4vh] 2xl:h-[6.4vh] w-full rounded-lg bg-[#393AF2] text-sm font-semibold text-white transition hover:bg-[#2829D8] focus:outline-none focus:ring-4 focus:ring-[#393AF2]/25 disabled:cursor-not-allowed disabled:opacity-60  md:mt-[2.8vh]  md:text-xs lg:mt-2.5 lg:text-sm xl:text-[0.8rem] xl:mt-[3vh] 2xl:text-[0.85rem] 2xl:mt-[2.6vh]"
              >
                <ButtonLoader loading={isSubmitting} loadingText="Creating…">Create Account</ButtonLoader>
              </button>

              {/* Login link */}
              <div className="mt-[2.7vh] text-center text-xs text-gray-700 sm:text-[0.8125rem] md:mt-[1.8vh] md:text-[0.7rem] lg:mt-2.5 lg:text-xs xl:mt-3.5 xl:text-sm 2xl:text-sm">
                Already have an account?{" "}
                <Link
                  to="/login"
                  className="font-semibold text-blue-700 transition hover:text-[#2426C7]"
                >
                  Log In
                </Link>
              </div>
            </form>
          </div>
        </div>
      </div>

      {/* ── RIGHT PANEL ── */}
      <AuthPageRightPart />
    </div>
  );
}

export default Signup;
