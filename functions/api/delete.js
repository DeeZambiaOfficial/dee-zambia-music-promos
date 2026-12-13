
import { verifyAdminSession } from "../_utils/admin-auth.js";

export async function onRequestPost({ request, env }) {
  try {
    // Check administrator configuration.
    if (!env.ADMIN_PASSWORD) {
      return Response.json(
        { error: "Admin password is not configured." },
        { status: 500 }
      );
    }

    // Authenticate before processing the submitted form.
    if (!(await verifyAdminSession(request, env))) {
      return Response.json(
        { error: "Please log in again." },
        { status: 401 }
      );
    }

    if (!env.MUSIC_BUCKET) {
      return Response.json(
        { error: "Music storage is unavailable." },
        { status: 500 }
      );
    }

    const form = await request.formData();
    const key = String(form.get("key") || "");

    // Accept only UUID-based MP3 and WAV filenames.
    const validKey =
      /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}\.(mp3|wav)$/i;

    if (!validKey.test(key)) {
      return Response.json(
        { error: "Invalid song selection." },
        { status: 400 }
      );
    }

    // Confirm that the song exists.
    const song = await env.MUSIC_BUCKET.get(key);

    if (!song) {
      return Response.json(
        { error: "Song not found." },
        { status: 404 }
      );
    }

    // Read associated metadata.
    const metadataKey = `${key}.json`;
    const metadata = await env.MUSIC_BUCKET.get(metadataKey);

    let coverKey = null;

    if (metadata) {
      try {
        const details = JSON.parse(await metadata.text());

        if (
          typeof details.coverKey === "string" &&
          new RegExp(
            "^" + key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") +
            "\\.cover\\.(jpg|png|webp)$",
            "i"
          ).test(details.coverKey)
        ) {
          coverKey = details.coverKey;
        }
      } catch {
        // Ignore invalid metadata.
      }
    }

    // Delete song audio.
    await env.MUSIC_BUCKET.delete(key);

    // Delete song metadata.
    await env.MUSIC_BUCKET.delete(metadataKey);

    // Delete associated artwork.
    if (coverKey) {
      await env.MUSIC_BUCKET.delete(coverKey);
    }

    return Response.json(
      {
        success: true,
        message: "Song removed successfully."
      },
      {
        headers: {
          "Cache-Control": "no-store"
        }
      }
    );

  } catch (error) {
    return Response.json(
      { error: "Unable to remove song." },
      { status: 500 }
    );
  }
}
