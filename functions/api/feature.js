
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
    if (!env.ADMIN_PASSWORD || !env.MUSIC_BUCKET) {
      return jsonResponse(
        { error: "Server configuration is incomplete." },
        500
      );
    }

    if (!(await verifyAdminSession(request, env))) {
      return jsonResponse(
        { error: "Please log in again." },
        401
      );
    }

    const contentType = (
      request.headers.get("Content-Type") || ""
    ).toLowerCase();

    if (!contentType.startsWith("multipart/form-data")) {
      return jsonResponse(
        { error: "Invalid request format." },
        415
      );
    }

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
    const action = form.get("action");

    // Manually remove the featured song.
    if (action === "remove") {
      await env.MUSIC_BUCKET.delete(
        "_settings/featured.json"
      );

      return jsonResponse({
        success: true,
        message: "Featured song removed successfully."
      });
    }

    const keyValue = form.get("key");

    if (typeof keyValue !== "string") {
      return jsonResponse(
        { error: "Invalid song selection." },
        400
      );
    }

    const key = keyValue.trim();

    const validKey =
      /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}\.(mp3|wav)$/i;

    if (!validKey.test(key)) {
      return jsonResponse(
        { error: "Invalid song selection." },
        400
      );
    }

    const song = await env.MUSIC_BUCKET.head(key);

    if (!song) {
      return jsonResponse(
        { error: "Selected song was not found." },
        404
      );
    }

    const now = Date.now();

    const featuredData = {
      key,
      featuredAt: now,
      expiresAt: now + (48 * 60 * 60 * 1000)
    };

    await env.MUSIC_BUCKET.put(
      "_settings/featured.json",
      JSON.stringify(featuredData),
      {
        httpMetadata: {
          contentType: "application/json"
        }
      }
    );

    return jsonResponse({
      success: true,
      message: "Song featured for 48 hours!",
      expiresAt: featuredData.expiresAt
    });

  } catch (error) {
    return jsonResponse(
      { error: "Unable to update featured song." },
      500
    );
  }
}

