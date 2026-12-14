
import { verifyAdminSession } from "../_utils/admin-auth.js";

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

    if (!contentType.includes("multipart/form-data")) {
      return jsonResponse(
        { error: "Invalid request format." },
        415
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

    const uuid =
      "[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}";

    if (!new RegExp(`^${uuid}\\.(mp3|wav)$`, "i").test(key)) {
      return jsonResponse(
        { error: "Invalid song selection." },
        400
      );
    }

    const song = await env.MUSIC_BUCKET.head(key);

    if (!song) {
      return jsonResponse(
        { error: "Song not found." },
        404
      );
    }

    const metadataKey = `${key}.json`;
    const metadata = await env.MUSIC_BUCKET.get(metadataKey);

    let coverKey = null;

    if (metadata) {
      try {
        const details = JSON.parse(await metadata.text());

        const coverPattern = new RegExp(
          `^${key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\.cover\\.(?:${uuid}\\.)?(jpg|png|webp)$`,
          "i"
        );

        if (
          details &&
          typeof details === "object" &&
          !Array.isArray(details) &&
          typeof details.coverKey === "string" &&
          coverPattern.test(details.coverKey)
        ) {
          coverKey = details.coverKey;
        }
      } catch {
        // Ignore invalid metadata.
      }
    }

    if (coverKey) {
      await env.MUSIC_BUCKET.delete(coverKey);
    }

    await env.MUSIC_BUCKET.delete(metadataKey);
    await env.MUSIC_BUCKET.delete(key);

    return jsonResponse({
      success: true,
      message: "Song removed successfully."
    });

  } catch (error) {
    return jsonResponse(
      { error: "Unable to remove song." },
      500
    );
  }
}
