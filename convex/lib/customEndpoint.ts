/**
 * Which key may travel to which address, for the admin's own AI server. Keys are
 * write-only: whoever can edit the settings must not get one back by pointing
 * the address at a server of theirs. So every key belongs to the address it was
 * saved with and goes nowhere else.
 */

export interface EndpointSources {
  /** What was typed on the form, not saved yet. */
  typedUrl?: string;
  typedKey?: string;
  storedUrl?: string;
  storedKey?: string;
  envUrl?: string;
  envKey?: string;
}

export interface CustomEndpoint {
  /** Without a trailing slash; empty when there is no usable address. */
  baseUrl: string;
  apiKey?: string;
  /** Why the address cannot be used, for the admin. */
  error?: string;
}

const LOOPBACK = new Set(["localhost", "127.0.0.1", "[::1]"]);

function parse(address: string | undefined): URL | null {
  try {
    return address?.trim() ? new URL(address.trim()) : null;
  } catch {
    return null;
  }
}

/** Null when the address is acceptable. Plain http only to the same machine, for Ollama beside a local Convex. */
export function endpointProblem(address: string): string | null {
  const url = parse(address);
  if (!url || (url.protocol !== "https:" && url.protocol !== "http:")) return "O URL do servidor não é válido. Deve começar por https://.";
  if (url.username || url.password) return "O URL do servidor não pode levar utilizador nem palavra-passe. Use o campo da chave.";
  if (url.protocol === "http:" && !LOOPBACK.has(url.hostname)) return "O URL do servidor tem de começar por https://. Só localhost pode usar http://.";
  return null;
}

/** False when either address is missing or unreadable: an unknown origin never matches. */
export function sameOrigin(a: string | undefined, b: string | undefined): boolean {
  const [left, right] = [parse(a), parse(b)];
  return left !== null && right !== null && left.origin === right.origin;
}

export function resolveCustomEndpoint(s: EndpointSources): CustomEndpoint {
  const address = (s.typedUrl?.trim() || s.storedUrl?.trim() || s.envUrl?.trim()) ?? "";
  if (!address) return { baseUrl: "", error: "Falta o URL do servidor próprio." };
  const error = endpointProblem(address);
  if (error) return { baseUrl: "", error };
  const apiKey = s.typedKey
    || (sameOrigin(address, s.storedUrl) ? s.storedKey : undefined)
    || (sameOrigin(address, s.envUrl) ? s.envKey : undefined);
  return { baseUrl: address.replace(/\/+$/, ""), apiKey: apiKey || undefined };
}

/** A save that moves the address elsewhere without a new key leaves the stored one behind: it has to go. */
export function dropsStoredKey(stored: { customApiUrl?: string } | null, next: { customApiUrl?: string; customApiKey?: string }): boolean {
  return next.customApiUrl !== undefined && !next.customApiKey && next.customApiUrl !== (stored?.customApiUrl ?? "") && !sameOrigin(next.customApiUrl, stored?.customApiUrl);
}
