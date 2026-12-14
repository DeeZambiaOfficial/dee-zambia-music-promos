
import { clearAdminSessionCookie } from "../_utils/admin-auth.js";

function jsonResponse(data, status = 200, extraHeaders = {}) {
  return Response.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store",
      ...extraHeaders
    }
  });
}

export async function onRequestPost({ request }) {
  try {
    // Require a valid same-origin request.
    const origin = request.headers.get("Origin");

    if (!origin) {
      return jsonResponse(
        { error: "Request origin is required." },
        403
      );
    }

    const requestOrigin = new URL(request.url).origin;

    if (origin !== requestOrigin) {
      return jsonResponse(
        { error: "Invalid request origin." },
        403
      );
    }

    // Clear the administrator session cookie.
    return jsonResponse(
      {
        success: true,
        message: "Logged out successfully."
      },
      200,
      {
        "Set-Cookie": clearAdminSessionCookie()
      }
    );

  } catch (error) {
    return jsonResponse(
      { error: "Unable to log out. Please try again." },
      500
    );
  }
}
