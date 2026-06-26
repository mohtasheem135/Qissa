/**
 * Anonymous per-browser session id, persisted in localStorage as `qissa:sid`.
 *
 * Lets the readership analytics count distinct "readers" without any login or
 * PII — it's just a random opaque id. Stable across visits on the same browser;
 * a new browser / cleared storage starts a fresh id (so counts are approximate,
 * which is fine for usage trends).
 */

const SESSION_KEY = "qissa:sid";

export function getSessionId(): string {
  if (typeof window === "undefined") return "";
  try {
    let id = window.localStorage.getItem(SESSION_KEY);
    if (!id) {
      id = generateId();
      window.localStorage.setItem(SESSION_KEY, id);
    }
    return id;
  } catch {
    // localStorage blocked (private mode / disabled) — no stable id available.
    return "";
  }
}

function generateId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `s-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
