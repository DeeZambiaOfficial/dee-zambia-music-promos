
import { verifyAdminSession } from "../_utils/admin-auth.js";

export async function onRequestGet({ request, env }) {
  try {
    if (!env.ADMIN_PASSWORD) {
      return Response.json(
        { authenticated: false },
        {
          status: 500,
          headers: {
            "Cache-Control": "no-store"
          }
        }
      );
    }

    const authenticated = await verifyAdminSession(request, env);

    return Response.json(
      { authenticated },
      {
        headers: {
          "Cache-Control": "no-store"
        }
      }
    );

  } catch (error) {
    return Response.json(
      { authenticated: false },
      {
        status: 500,
        headers: {
          "Cache-Control": "no-store"
        }
      }
    );
  }
}
