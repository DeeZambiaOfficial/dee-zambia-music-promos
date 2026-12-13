
const COOKIE_NAME = "dz_admin_session";
const SESSION_DURATION = 8 * 60 * 60; // 8 hours

function base64urlEncode(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function base64urlDecode(value) {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64 + "=".repeat((4 - base64.length % 4) % 4);
  const binary = atob(padded);
  return Uint8Array.from(binary, char => char.charCodeAt(0));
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
    new TextEncoder().encode(JSON.stringify({
      exp: now + SESSION_DURATION,
      iat: now,
      nonce: crypto.randomUUID()
    }))
  );

  const key = await getSigningKey(env.ADMIN_PASSWORD);
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(payload)
  );

  return `${payload}.${base64urlEncode(new Uint8Array(signature))}`;
}

export async function verifyAdminSession(request, env) {
  try {
    if (!env.ADMIN_PASSWORD) return false;

    const cookieHeader = request.headers.get("Cookie") || "";
    const cookie = cookieHeader
      .split(";")
      .map(item => item.trim())
      .find(item => item.startsWith(`${COOKIE_NAME}=`));

    if (!cookie) return false;

    const token = cookie.slice(COOKIE_NAME.length + 1);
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
      new TextDecoder().decode(base64urlDecode(parts[0]))
    );

    const now = Math.floor(Date.now() / 1000);

    return Number.isInteger(payload.exp) &&
      payload.exp > now &&
      Number.isInteger(payload.iat) &&
      payload.iat <= now;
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
