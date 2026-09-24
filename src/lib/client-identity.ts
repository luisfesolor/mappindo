import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { isIP } from "node:net";

const fallbackIp = "127.0.0.1";

function normalizeIp(value: string | null) {
  if (!value || value !== value.trim() || value.includes(",")) return null;
  if (isIP(value) === 4) return value;
  if (isIP(value) !== 6) return null;
  let canonical: string;
  try {
    canonical = new URL(`http://[${value}]/`).hostname.slice(1, -1);
  } catch {
    return null;
  }
  if (canonical.startsWith("::ffff:")) {
    const groups = canonical.slice(7).split(":");
    if (groups.length === 2) {
      const bytes = groups.flatMap((group) => {
        const word = Number.parseInt(group, 16);
        return [word >>> 8, word & 255];
      });
      return bytes.join(".");
    }
  }
  return canonical;
}

// Only Caddy knows this shared secret. It overwrites both headers on every
// upstream request; a direct caller's X-Real-IP has no authority on its own.
export function trustedClientIp(headers: Headers) {
  const secret = process.env.MAPPINDO_PROXY_SECRET;
  const supplied = headers.get("x-mappindo-proxy-secret");
  if (!secret || secret.length < 32 || !supplied) return null;
  const expected = Buffer.from(secret);
  const actual = Buffer.from(supplied);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual))
    return null;
  return normalizeIp(headers.get("x-real-ip"));
}

export function publicConsumerKey(headers: Headers) {
  const ip = trustedClientIp(headers);
  if (!ip) return "untrusted";
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret || secret.length < 32) return "untrusted";
  return `ip:${createHmac("sha256", secret).update(ip).digest("hex")}`;
}

export function trustedAuthHeaders(headers: Headers) {
  const safe = new Headers(headers);
  safe.set("x-real-ip", trustedClientIp(headers) ?? fallbackIp);
  safe.delete("x-forwarded-for");
  safe.delete("cf-connecting-ip");
  safe.delete("x-mappindo-proxy-secret");
  return safe;
}
