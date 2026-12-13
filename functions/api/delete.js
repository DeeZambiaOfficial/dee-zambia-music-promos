
export async function onRequestPost({ request, env }) {
  try {
    if (!env.ADMIN_PASSWORD) {
      return Response.json(
        { error: "Admin password is not configured." },
        { status: 500 }
      );
    }

    const form = await request.formData();
    
    const key = String(form.get("key") || "");

    if (!(await verifyAdminSession(request, env))) {
  return Response.json(
    { error: "Please log in again." },
    { status: 401 }
  );
}

    if (!/^[a-f0-9-]+\.(mp3|wav)$/i.test(key)) {
      return Response.json(
        { error: "Invalid song selection." },
        { status: 400 }
      );
    }

    const song = await env.MUSIC_BUCKET.get(key);

    if (!song) {
      return Response.json(
        { error: "Song not found." },
        { status: 404 }
      );
    }

    const metadata = await env.MUSIC_BUCKET.get(`${key}.json`);
    let coverKey = null;

    if (metadata) {
      try {
        const details = JSON.parse(await metadata.text());
        coverKey = details.coverKey;
      } catch (error) {}
    }

    await env.MUSIC_BUCKET.delete(key);
    await env.MUSIC_BUCKET.delete(`${key}.json`);

    if (
      coverKey &&
      typeof coverKey === "string" &&
      coverKey.startsWith(`${key}.cover.`)
    ) {
      await env.MUSIC_BUCKET.delete(coverKey);
    }

    return Response.json({
      success: true,
      message: "Song removed successfully."
    });
  } catch (error) {
    return Response.json(
      { error: "Unable to remove song." },
      { status: 500 }
    );
  }
}
import { verifyAdminSession } from "../_utils/admin-auth.js";
