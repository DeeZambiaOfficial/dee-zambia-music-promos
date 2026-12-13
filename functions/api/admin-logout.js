
import { clearAdminSessionCookie } from "../_utils/admin-auth.js";

export async function onRequestPost({ request }) {
  try {
    const origin = request.headers.get("Origin");

    if (origin) {
      const requestOrigin = new URL(request.url).origin;

      if (origin !== requestOrigin) {
        return Response.json(
          { error: "Invalid request origin." },
          {
            status: 403,
            headers: {
              "Cache-Control": "no-store"
            }
          }
        );
      }
    }

    return Response.json(
      {
        success: true,
        message: "Logged out successfully."
      },
      {
        headers: {
          "Set-Cookie": clearAdminSessionCookie(),
          "Cache-Control": "no-store"
        }
      }
    );
  } catch {
    return Response.json(
      { error: "Unable to log out. Please try again." },
      {
        status: 500,
        headers: {
          "Cache-Control": "no-store"
        }
      }
    );
  }
}
