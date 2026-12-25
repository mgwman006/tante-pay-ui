export interface WalletSession {
  userAccountId: number;
  token: string;
  expiresAt: number;
}

const sessionKey = "tante-pay-wallet-session";
const returnKey = "tante-pay-auth-return";
export let walletSignInError: string | null = null;

function parseSession(value: unknown): WalletSession | null {
  if (typeof value !== "object" || value === null ||
      !("userAccountId" in value) || typeof value.userAccountId !== "number" ||
      !Number.isSafeInteger(value.userAccountId) || value.userAccountId <= 0 ||
      !("token" in value) || typeof value.token !== "string" || !value.token ||
      !("expiresAt" in value) || typeof value.expiresAt !== "number" ||
      value.expiresAt <= Date.now()) return null;
  return { userAccountId: value.userAccountId, token: value.token, expiresAt: value.expiresAt };
}

function readExpiry(token: string): number {
  try {
    const payload = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    return typeof payload.exp === "number" && Number.isFinite(payload.exp) ? payload.exp * 1000 : 0;
  } catch {
    return 0;
  }
}

export function getWalletSession(): WalletSession | null {
  try {
    const stored = sessionStorage.getItem(sessionKey);
    const session = stored ? parseSession(JSON.parse(stored)) : null;
    if (!session) sessionStorage.removeItem(sessionKey);
    return session;
  } catch (error) {
    console.error("Unable to read wallet session", error);
    return null;
  }
}

export function clearWalletSession() {
  sessionStorage.removeItem(sessionKey);
}

export function beginWalletSignIn() {
  const authUrl = import.meta.env.VITE_AUTH_URL?.trim();
  if (!authUrl) throw new Error("VITE_AUTH_URL is not configured.");
  const auth = new URL(authUrl);
  const current = new URL(window.location.href);
  sessionStorage.setItem(returnKey, current.href);
  const callback = new URL(current.pathname, current.origin);
  auth.searchParams.set("outGoingUrl", callback.href);
  auth.searchParams.set("phoneNumber", "");
  window.location.assign(auth.href);
}

// Called before the router starts so the auth callback never reaches browser history.
export function finishWalletSignIn(): void {
  const url = new URL(window.location.href);
  const callback = url.searchParams.get("state");
  if (callback === null) return;
  const savedReturn = sessionStorage.getItem(returnKey);
  if (!savedReturn) {
    try {
      const state: unknown = JSON.parse(callback);
      if (typeof state === "object" && state !== null && "accountDetails" in state) {
        url.searchParams.delete("state");
        window.history.replaceState(window.history.state, "", url);
        walletSignInError = "Sign-in could not be completed. Please try again.";
      }
    } catch {
      // Other checkout links may use a non-authentication state parameter.
    }
    return;
  }
  sessionStorage.removeItem(returnKey);
  const returnUrl = new URL(savedReturn);
  const validReturn = returnUrl.origin === url.origin && returnUrl.pathname === url.pathname;
  window.history.replaceState(window.history.state, "", validReturn ? returnUrl.href : url.pathname);
  try {
    if (!validReturn) throw new Error("Sign-in returned to an unexpected page");
    const state: unknown = JSON.parse(callback);
    if (typeof state !== "object" || state === null || !("accountDetails" in state) ||
        typeof state.accountDetails !== "object" || state.accountDetails === null ||
        !("id" in state.accountDetails) || !("token" in state.accountDetails) ||
        typeof state.accountDetails.token !== "string") {
      throw new Error("Missing account details");
    }
    const session = parseSession({
      userAccountId: state.accountDetails.id,
      token: state.accountDetails.token,
      expiresAt: readExpiry(state.accountDetails.token),
    });
    if (!session) throw new Error("Sign-in session is invalid or expired");
    sessionStorage.setItem(sessionKey, JSON.stringify(session));
  } catch (error) {
    clearWalletSession();
    console.error("Unable to complete wallet sign-in", error);
    walletSignInError = "Sign-in could not be completed. Please try again.";
  }
}
