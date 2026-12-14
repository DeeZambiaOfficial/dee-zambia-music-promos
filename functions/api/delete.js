
import { verifyAdminSession } from "../_utils/admin-auth.js";

export async function onRequestPost({ request, env }) {
  try {
    // Check administrator configuration.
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

    // Authenticate before processing the submitted form.
    if (!(await verifyAdminSession(request, env))) {
      return Response.json(
        { error: "Please log in again." },
        {
  status: 401,
  headers: {
    "Cache-Control": "no-store"
  }
}
      );
    }

    if (!env.MUSIC_BUCKET) {
      return Response.json(
        { error: "Music storage is unavailable." },
        {
  status: 500,
  headers: {
    "Cache-Control": "no-store"
  }
}
      );
    }

    if (!request.headers.get("Content-Type")?.includes("multipart/form-data")) {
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

const keyValue = form.get("key");

if (typeof keyValue !== "string") {
  return Response.json(
    { error: "Invalid song selection." },
    {
      status: 400,
      headers: {
        "Cache-Control": "no-store"
      }
    }
  );
}

const key = keyValue.trim();

    // Accept only UUID-based MP3 and WAV filenames.
    const validKey =
      /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}\.(mp3|wav)$/i;

    if (!validKey.test(key)) {
      return Response.json(
        { error: "Invalid song selection." },
        {
  status: 400,
  headers: {
    "Cache-Control": "no-store"
  }
}
      );
    }

    // Confirm that the song exists.
    const song = await env.MUSIC_BUCKET.get(key);

    if (!song) {
      return Response.json(
        { error: "Song not found." },
        {
  status: 404,
  headers: {
    "Cache-Control": "no-store"
  }
}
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
  details &&
  typeof details === "object" &&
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

    // Delete associated artwork first.
if (coverKey) {
  await env.MUSIC_BUCKET.delete(coverKey);
}

// Delete song metadata.
await env.MUSIC_BUCKET.delete(metadataKey);

// Delete song audio last.
await env.MUSIC_BUCKET.delete(key);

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
      {
  status: 500,
  headers: {
    "Cache-Control": "no-store"
  }
}
    );
  }
}
