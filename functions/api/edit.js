import { verifyAdminSession } from "../_utils/admin-auth.js";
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

    if (
      !oldDetails ||
      typeof oldDetails !== "object" ||
      Array.isArray(oldDetails)
    ) {
      throw new Error("Invalid song metadata.");
    }
  } catch (error) {
    return Response.json(
      { error: "Song metadata is damaged. Update cancelled." },
      { status: 500 }
    );
  }
}

    let coverKey = oldDetails.coverKey || null;

    if (cover instanceof File && cover.size > 0) {
      if (cover.size > 5 * 1024 * 1024) {
  return Response.json(
    { error: "Cover must be smaller than 5 MB." },
    { status: 413 }
  );
}

if (cover.size < 12) {
  return Response.json(
    { error: "Invalid cover image." },
    { status: 400 }
  );
}

const imageBuffer = await cover.slice(0, 12).arrayBuffer();
const bytes = new Uint8Array(imageBuffer);

const isJpeg =
  bytes[0] === 0xFF &&
  bytes[1] === 0xD8 &&
  bytes[2] === 0xFF;

const isPng =
  bytes[0] === 0x89 &&
  bytes[1] === 0x50 &&
  bytes[2] === 0x4E &&
  bytes[3] === 0x47;

const isWebp =
  String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
  String.fromCharCode(...bytes.slice(8, 12)) === "WEBP";

if (!isJpeg && !isPng && !isWebp) {
  return Response.json(
    { error: "Invalid image file. JPG, PNG or WebP required." },
    { status: 400 }
  );
}

const actualType = isJpeg
  ? "image/jpeg"
  : isPng
    ? "image/png"
    : "image/webp";

      const extension =
  actualType === "image/jpeg" ? "jpg" :
  actualType === "image/png" ? "png" : "webp";

      const newCoverKey = `${key}.cover.${crypto.randomUUID()}.${extension}`;
      await env.MUSIC_BUCKET.put(newCoverKey, cover.stream(), {
        httpMetadata: { contentType: actualType }
      });

            coverKey = newCoverKey;
    }

        try {
  await env.MUSIC_BUCKET.put(
    metadataKey,
    JSON.stringify({ title, artist, bio, coverKey }),
    { httpMetadata: { contentType: "application/json" } }
  );
} catch (error) {
  if (
    coverKey &&
    coverKey !== oldDetails.coverKey &&
    cover instanceof File &&
    cover.size > 0
  ) {
    await env.MUSIC_BUCKET.delete(coverKey).catch(() => {});
  }

  throw error;
}

    if (
      coverKey &&
      oldDetails.coverKey &&
      oldDetails.coverKey !== coverKey
    ) {
      await env.MUSIC_BUCKET.delete(oldDetails.coverKey);
    }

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

