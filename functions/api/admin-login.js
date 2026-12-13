
import {
  createAdminSession,
  adminSessionCookie
} from "../_utils/admin-auth.js";

export async function onRequestPost({ request, env }) {
  try {
    if (!env.ADMIN_PASSWORD) {
      return Response.json(
        { error: "Admin password is not configured." },
        {
          status: 500,
          headers: {
            "Cache-Control": "no-store"
          }
        }
      );
    }

    const contentType = request.headers.get("Content-Type") || "";

    if (!contentType.includes("multipart/form-data") &&
        !contentType.includes("application/x-www-form-urlencoded")) {
      return Response.json(
        { error: "Invalid request format." },
        {
          status: 415,
          headers: {
            "Cache-Control": "no-store"
          }
        }
      );
    }

    const form = await request.formData();
    const password = form.get("password");

    if (
      typeof password !== "string" ||
      password !== env.ADMIN_PASSWORD
    ) {
      return Response.json(
        { error: "Incorrect admin password." },
        {
          status: 401,
          headers: {
            "Cache-Control": "no-store"
          }
        }
      );
    }

    const token = await createAdminSession(env);

    return Response.json(
      { success: true, message: "Login successful." },
      {
        headers: {
          "Set-Cookie": adminSessionCookie(token),
          "Cache-Control": "no-store"
        }
      }
    );

  } catch (error) {
    return Response.json(
      { error: "Unable to log in. Please try again." },
      {
        status: 500,
        headers: {
          "Cache-Control": "no-store"
        }
      }
    );
  }
}
