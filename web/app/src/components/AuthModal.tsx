import { Dialog } from "radix-ui";
import { ArrowLeft, Mail, X } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { accountBackend } from "../data/account";
import { LEGAL_URL } from "../lib/links";
import { useAccount } from "./Account";
import { useT, type Key } from "../i18n";

const GOOGLE = (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path fill="#4285F4" d="M23.5 12.27c0-.85-.08-1.66-.22-2.45H12v4.63h6.45a5.5 5.5 0 0 1-2.39 3.62v3h3.87c2.26-2.09 3.57-5.16 3.57-8.8z" />
    <path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.93-2.9l-3.87-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.71-4.95H1.29v3.1A12 12 0 0 0 12 24z" />
    <path fill="#FBBC05" d="M5.29 14.3a7.2 7.2 0 0 1 0-4.6V6.6h-4a12 12 0 0 0 0 10.8l4-3.1z" />
    <path fill="#EA4335" d="M12 4.75c1.76 0 3.34.6 4.58 1.8l3.43-3.43A11.5 11.5 0 0 0 12 0 12 12 0 0 0 1.29 6.6l4 3.1C6.23 6.86 8.88 4.75 12 4.75z" />
  </svg>
);

const RESEND_S = 60;

function messageFor(err: unknown, step: "email" | "code"): Key {
  const text = err instanceof Error ? err.message : String((err as { message?: string })?.message ?? "");
  const status = (err as { status?: number })?.status;
  if (status === 429 || /security purposes|rate limit/i.test(text)) return "auth.rate";
  if (step === "code") return "auth.badCode";
  if (/email/i.test(text)) return "auth.badEmail";
  return "auth.network";
}

export function AuthModal() {
  const { login, closeLogin, signedIn } = useAccount();
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Key | null>(null);
  const { t } = useT();
  const [wait, setWait] = useState(0);
  const codeRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!login.open) {
      setStep("email");
      setCode("");
      setError(null);
    }
  }, [login.open]);
  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const send = async (e?: FormEvent) => {
    e?.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await (await accountBackend()).sendCode(email.trim());
      setStep("code");
      setWait(RESEND_S);
      setTimeout(() => codeRef.current?.focus(), 50);
    } catch (err) {
      setError(messageFor(err, "email"));
    } finally {
      setBusy(false);
    }
  };

  const verify = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const user = await (await accountBackend()).verifyCode(email.trim(), code.trim());
      await signedIn(user);
    } catch (err) {
      setError(messageFor(err, "code"));
    } finally {
      setBusy(false);
    }
  };

  const google = async () => {
    setBusy(true);
    setError(null);
    try {
      await (await accountBackend()).google(); // leaves the page for Google
    } catch (err) {
      setError(messageFor(err, "email"));
      setBusy(false);
    }
  };

  return (
    <Dialog.Root open={login.open} onOpenChange={(o) => !o && closeLogin()}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content className="modal" aria-describedby="auth-desc">
          <Dialog.Close className="icon-btn modal-close" aria-label={t("close")}>
            <X aria-hidden="true" />
          </Dialog.Close>
          {step === "email" ? (
            <>
              <Dialog.Title className="modal-title">{t("auth.title")}</Dialog.Title>
              <p id="auth-desc" className="modal-lead">
                {login.reason ?? t("auth.lead")}
              </p>
              <button type="button" className="btn btn-soft btn-block btn-lg google-btn" onClick={google} disabled={busy}>
                {GOOGLE}
                {t("auth.google")}
              </button>
              <div className="or">
                <span>{t("auth.or")}</span>
              </div>
              <form onSubmit={send} className="auth-form">
                <label htmlFor="auth-email">{t("auth.email")}</label>
                <input id="auth-email" className="field" type="email" required autoComplete="email" inputMode="email" placeholder={t("auth.emailPh")} value={email} onChange={(e) => setEmail(e.target.value)} />
                <button type="submit" className="btn btn-dark btn-block btn-lg" disabled={busy || !email.includes("@")}>
                  <Mail aria-hidden="true" />
                  {busy ? t("auth.sending") : t("auth.send")}
                </button>
              </form>
              <p className="fine">{t("auth.fineBefore")} <a className="link" href={LEGAL_URL}>{t("auth.fineLink")}</a>{t("auth.fineAfter")}</p>
            </>
          ) : (
            <>
              <button type="button" className="text-btn back" onClick={() => setStep("email")}>
                <ArrowLeft aria-hidden="true" /> {t("auth.changeEmail")}
              </button>
              <Dialog.Title className="modal-title">{t("auth.codeTitle")}</Dialog.Title>
              <p id="auth-desc" className="modal-lead">
                {t("auth.codeBefore")}<b>{email}</b>{t("auth.codeAfter")}
              </p>
              <form onSubmit={verify} className="auth-form">
                <label htmlFor="auth-code">{t("auth.code")}</label>
                <input
                  ref={codeRef}
                  id="auth-code"
                  className="field code"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]{6,8}"
                  maxLength={8}
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                />
                <button type="submit" className="btn btn-dark btn-block btn-lg" disabled={busy || code.length < 6}>
                  {busy ? t("auth.checking") : t("auth.signIn")}
                </button>
              </form>
              <button type="button" className="text-btn" disabled={wait > 0 || busy} onClick={() => send()}>
                {wait > 0 ? t("auth.resendIn", { n: wait }) : t("auth.resend")}
              </button>
            </>
          )}
          {error && (
            <p className="form-error" role="alert">
              {t(error)}
            </p>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
