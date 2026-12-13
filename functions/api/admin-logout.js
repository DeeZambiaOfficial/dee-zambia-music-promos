
import { clearAdminSessionCookie } from "../_utils/admin-auth.js";

export async function onRequestPost() {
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
}
