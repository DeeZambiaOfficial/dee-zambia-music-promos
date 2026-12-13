
export async function onRequestPost({ request, env }) {
  try {
    const form = await request.formData();

    
    const key = String(form.get("key") || "");
    const title = String(form.get("title") || "").trim();
    const artist = String(form.get("artist") || "").trim();
    const bio = String(form.get("bio") || "").trim();
    const cover = form.get("cover");

    if (!env.ADMIN_PASSWORD) {
  return Response.json(
    { error: "Admin password is not configured." },
    { status: 500 }
  );
}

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

    if (!title || !artist || !bio) {
      return Response.json(
        { error: "Please complete all song details." },
        { status: 400 }
      );
    }

    if (title.length > 100 || artist.length > 100 || bio.length > 1000) {
      return Response.json(
        { error: "Some details are too long." },
        { status: 400 }
      );
    }

    const song = await env.MUSIC_BUCKET.head(key);

    if (!song) {
      return Response.json(
        { error: "Song not found." },
        { status: 404 }
      );
    }

    const metadataKey = `${key}.json`;
    const oldMetadata = await env.MUSIC_BUCKET.get(metadataKey);

    let oldDetails = {};

    if (oldMetadata) {
      try {
        oldDetails = JSON.parse(await oldMetadata.text());
      } catch (error) {}
    }

    let coverKey = oldDetails.coverKey || null;

    if (cover instanceof File && cover.size > 0) {
      const coverTypes = [
        "image/jpeg",
        "image/png",
        "image/webp"
      ];

      if (!coverTypes.includes(cover.type)) {
        return Response.json(
          { error: "Cover must be JPG, PNG or WebP." },
          { status: 400 }
        );
      }

      if (cover.size > 5 * 1024 * 1024) {
        return Response.json(
          { error: "Cover must be smaller than 5 MB." },
          { status: 413 }
        );
      }

      const extension =
        cover.type === "image/jpeg" ? "jpg" :
        cover.type === "image/png" ? "png" : "webp";

      const newCoverKey = `${key}.cover.${extension}`;

      await env.MUSIC_BUCKET.put(newCoverKey, cover.stream(), {
        httpMetadata: { contentType: cover.type }
      });

      if (coverKey && coverKey !== newCoverKey) {
        await env.MUSIC_BUCKET.delete(coverKey);
      }

      coverKey = newCoverKey;
    }

    await env.MUSIC_BUCKET.put(
      metadataKey,
      JSON.stringify({ title, artist, bio, coverKey }),
      { httpMetadata: { contentType: "application/json" } }
    );

    return Response.json({
      success: true,
      message: "Song details updated successfully."
    });

  } catch (error) {
    return Response.json(
      { error: "Unable to update song." },
      { status: 500 }
    );
  }
}
import { verifyAdminSession } from "../_utils/admin-auth.js";
