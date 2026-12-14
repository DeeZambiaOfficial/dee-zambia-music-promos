
import { verifyAdminSession } from "./_utils/admin-auth.js";

function jsonResponse(data, status = 200) {
  return Response.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store"
    }
  });
}

export async function onRequestPost({ request, env }) {
  try {
    // Check server configuration.
    if (!env.ADMIN_PASSWORD || !env.MUSIC_BUCKET) {
      return jsonResponse(
        { error: "Server configuration is incomplete." },
        500
      );
    }

    // Authenticate before processing submitted data.
    if (!(await verifyAdminSession(request, env))) {
      return jsonResponse(
        { error: "Please log in again." },
        401
      );
    }

    // Require multipart form data.
    const contentType = (
      request.headers.get("Content-Type") || ""
    ).toLowerCase();

    if (!contentType.startsWith("multipart/form-data")) {
      return jsonResponse(
        { error: "Invalid request format." },
        415
      );
    }

    // Supplementary request-size check.
    const contentLength = request.headers.get("Content-Length");

    if (
      contentLength &&
      Number.isFinite(Number(contentLength)) &&
      Number(contentLength) > 16 * 1024
    ) {
      return jsonResponse(
        { error: "Request is too large." },
        413
      );
    }

    const form = await request.formData();
    const keyValue = form.get("key");

    if (typeof keyValue !== "string") {
      return jsonResponse(
        { error: "Invalid song selection." },
        400
      );
    }

    const key = keyValue.trim();

    // Accept only UUID v4 audio keys.
    const validKey =
      /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}\.(mp3|wav)$/i;

    if (!validKey.test(key)) {
      return jsonResponse(
        { error: "Invalid song selection." },
        400
      );
    }

    // Confirm that the selected song exists.
    const song = await env.MUSIC_BUCKET.head(key);

    if (!song) {
      return jsonResponse(
        { error: "Selected song was not found." },
        404
      );
    }

    // Save the featured song selection.
    await env.MUSIC_BUCKET.put(
      "_settings/featured.json",
      JSON.stringify({ key }),
      {
        httpMetadata: {
          contentType: "application/json"
        }
      }
    );

    return jsonResponse({
      success: true,
      message: "Featured song updated successfully!"
    });

  } catch (error) {
    return jsonResponse(
      { error: "Unable to update featured song." },
      500
    );
  }
}
