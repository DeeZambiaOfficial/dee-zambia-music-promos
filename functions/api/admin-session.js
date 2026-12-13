
import { verifyAdminSession } from "../_utils/admin-auth.js";

export async function onRequestGet({ request, env }) {
  const authenticated = await verifyAdminSession(request, env);

  return Response.json(
    { authenticated },
    {
      headers: {
        "Cache-Control": "no-store"
      }
    }
  );
}
