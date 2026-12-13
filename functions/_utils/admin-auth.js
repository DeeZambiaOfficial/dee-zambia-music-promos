
const COOKIE_NAME = "dz_admin_session";
const SESSION_DURATION = 8 * 60 * 60;
const MAX_TOKEN_LENGTH = 1024;

function base64urlEncode(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);

  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function base64urlDecode(value) {
  if (
    typeof value !== "string" ||
    !/^[A-Za-z0-9_-]+$/.test(value)
  ) {
    throw new Error("Invalid token encoding.");
  }

  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64 + "=".repeat((4 - base64.length % 4) % 4);

  const binary = atob(padded);

  return Uint8Array.from(
    binary,
    char => char.charCodeAt(0)
  );
}

async function getSigningKey(password) {
  return crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

export async function createAdminSession(env) {
  if (!env.ADMIN_PASSWORD) {
    throw new Error("Admin password is not configured.");
  }

  const now = Math.floor(Date.now() / 1000);

  const payload = base64urlEncode(
    new TextEncoder().encode(
      JSON.stringify({
        exp: now + SESSION_DURATION,
        iat: now,
        nonce: crypto.randomUUID()
      })
    )
  );

  const key = await getSigningKey(env.ADMIN_PASSWORD);

  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(payload)
  );

  return `${payload}.${base64urlEncode(
    new Uint8Array(signature)
  )}`;
}

export async function verifyAdminSession(request, env) {
  try {
    if (!env.ADMIN_PASSWORD) return false;

    const cookieHeader = request.headers.get("Cookie") || "";

    const cookies = cookieHeader
      .split(";")
      .map(item => item.trim())
      .filter(item => item.startsWith(`${COOKIE_NAME}=`));

    if (cookies.length !== 1) return false;

    const token = cookies[0].slice(COOKIE_NAME.length + 1);

    if (
      !token ||
      token.length > MAX_TOKEN_LENGTH
    ) {
      return false;
    }

    const parts = token.split(".");

    if (parts.length !== 2) return false;

    const key = await getSigningKey(env.ADMIN_PASSWORD);

    const valid = await crypto.subtle.verify(
      "HMAC",
      key,
      base64urlDecode(parts[1]),
      new TextEncoder().encode(parts[0])
    );

    if (!valid) return false;

    const payload = JSON.parse(
      new TextDecoder("utf-8", { fatal: true }).decode(
        base64urlDecode(parts[0])
      )
    );

    const now = Math.floor(Date.now() / 1000);

    if (
      !payload ||
      !Number.isInteger(payload.exp) ||
      !Number.isInteger(payload.iat) ||
      typeof payload.nonce !== "string"
    ) {
      return false;
    }

    if (
      !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(payload.nonce)
    ) {
      return false;
    }

    if (
      payload.iat > now ||
      payload.exp <= now ||
      payload.exp - payload.iat !== SESSION_DURATION
    ) {
      return false;
    }

    return true;

  } catch {
    return false;
  }
}

export function adminSessionCookie(token) {
  return `${COOKIE_NAME}=${token}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=${SESSION_DURATION}`;
}

export function clearAdminSessionCookie() {
  return `${COOKIE_NAME}=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0`;
}
