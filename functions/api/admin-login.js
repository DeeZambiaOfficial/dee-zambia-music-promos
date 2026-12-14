
import {
  createAdminSession,
  adminSessionCookie
} from "../_utils/admin-auth.js";

function jsonResponse(data, status = 200, extraHeaders = {}) {
  return Response.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store",
      ...extraHeaders
    }
  });
}

export async function onRequestPost({ request, env }) {
  try {
    // Check server configuration.
    if (!env.ADMIN_PASSWORD) {
      return jsonResponse(
        { error: "Admin password is not configured." },
        500
      );
    }

    // Validate the request origin when supplied.
    const origin = request.headers.get("Origin");

    if (origin && origin !== new URL(request.url).origin) {
      return jsonResponse(
        { error: "Invalid request origin." },
        403
      );
    }

    // Accept only supported form formats.
    const contentType = (
      request.headers.get("Content-Type") || ""
    ).toLowerCase();

    const isMultipart =
      contentType.startsWith("multipart/form-data;") ||
      contentType === "multipart/form-data";

    const isUrlEncoded =
      contentType.startsWith("application/x-www-form-urlencoded;") ||
      contentType === "application/x-www-form-urlencoded";

    if (!isMultipart && !isUrlEncoded) {
      return jsonResponse(
        { error: "Invalid request format." },
        415
      );
    }

    // Supplementary request-size check.
    const contentLength = request.headers.get("Content-Length");

    if (
      contentLength &&
      (
        !/^\d+$/.test(contentLength) ||
        Number(contentLength) > 16 * 1024
      )
    ) {
      return jsonResponse(
        { error: "Request is too large." },
        413
      );
    }

    // Read and validate the submitted password.
    const form = await request.formData();
    const password = form.get("password");

    if (
      typeof password !== "string" ||
      password.length === 0 ||
      password.length > 4096
    ) {
      return jsonResponse(
        { error: "Incorrect admin password." },
        401
      );
    }

    // Verify the administrator password.
    if (password !== env.ADMIN_PASSWORD) {
      return jsonResponse(
        { error: "Incorrect admin password." },
        401
      );
    }

    // Create a new authenticated session.
    const token = await createAdminSession(env);

    return jsonResponse(
      {
        success: true,
        message: "Login successful."
      },
      200,
      {
        "Set-Cookie": adminSessionCookie(token)
      }
    );

  } catch (error) {
    return jsonResponse(
      { error: "Unable to log in. Please try again." },
      500
    );
  }
}
