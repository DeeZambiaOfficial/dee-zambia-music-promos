
export async function onRequestPost({ request, env }) {
  try {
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

    const form = await request.formData();
    
    const title = String(form.get("title") || "").trim();
    const artist = String(form.get("artist") || "").trim();
    const bio = String(form.get("bio") || "").trim();
    const file = form.get("file");
    const cover = form.get("cover");

    

    if (!title || !artist || !bio) {
      return Response.json(
        { error: "Please enter the title, artist and biography." },
        { status: 400 }
      );
    }

    if (title.length > 100 || artist.length > 100 || bio.length > 1000) {
      return Response.json(
        { error: "Please shorten the song details." },
        { status: 400 }
      );
    }

    const audioTypes = ["audio/mpeg", "audio/mp3", "audio/wav", "audio/x-wav"];

    if (!(file instanceof File) || !file.size || !audioTypes.includes(file.type)) {
      return Response.json(
        { error: "Please select a valid MP3 or WAV song." },
        { status: 400 }
      );
    }

    if (file.size > 30 * 1024 * 1024) {
      return Response.json({ error: "Song must be smaller than 30 MB." }, { status: 413 });
    }

    const extension = file.name.split(".").pop().toLowerCase();
    const key = `${crypto.randomUUID()}.${extension}`;

    let coverKey = null;

    if (cover instanceof File && cover.size > 0) {
      const coverTypes = ["image/jpeg", "image/png", "image/webp"];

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

      const coverExtension = cover.type === "image/jpeg" ? "jpg" :
        cover.type === "image/png" ? "png" : "webp";

      coverKey = `${key}.cover.${coverExtension}`;

      await env.MUSIC_BUCKET.put(coverKey, cover.stream(), {
        httpMetadata: { contentType: cover.type }
      });
    }

    await env.MUSIC_BUCKET.put(key, file.stream(), {
      httpMetadata: { contentType: file.type }
    });

    await env.MUSIC_BUCKET.put(
      `${key}.json`,
      JSON.stringify({ title, artist, bio, coverKey }),
      { httpMetadata: { contentType: "application/json" } }
    );

    return Response.json({
      success: true,
      message: "Song uploaded successfully!"
    });

  } catch (error) {
    return Response.json(
      { error: "Upload failed. Please try again." },
      { status: 500 }
    );
  }
}
import { verifyAdminSession } from "../_utils/admin-auth.js";
