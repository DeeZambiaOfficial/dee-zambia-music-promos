import { verifyAdminSession } from "../_utils/admin-auth.js";
export async function onRequestPost({ request, env }) {
  const uploadedKeys = [];

  try {
    if (!env.ADMIN_PASSWORD || !env.MUSIC_BUCKET) {
  return Response.json(
    { error: "Server configuration is incomplete." },
    {
      status: 500,
      headers: { "Cache-Control": "no-store" }
    }
  );
}

if (!(await verifyAdminSession(request, env))) {
  return Response.json(
    { error: "Please log in again." },
    {
      status: 401,
      headers: { "Cache-Control": "no-store" }
    }
  );
}

    if (!request.headers.get("content-type")?.toLowerCase().startsWith("multipart/form-data")) {
  return Response.json(
    { error: "Invalid upload request." },
    {
      status: 415,
      headers: { "Cache-Control": "no-store" }
    }
  );
}

const contentLength = Number(request.headers.get("content-length"));

if (
  Number.isFinite(contentLength) &&
  contentLength > 36 * 1024 * 1024
) {
  return Response.json(
    { error: "Upload request is too large." },
    {
      status: 413,
      headers: { "Cache-Control": "no-store" }
    }
  );
}
    const form = await request.formData();
    
    const titleValue = form.get("title");
const artistValue = form.get("artist");
const bioValue = form.get("bio");

if (
  typeof titleValue !== "string" ||
  typeof artistValue !== "string" ||
  typeof bioValue !== "string"
) {
  return Response.json(
    { error: "Invalid song details." },
    {
      status: 400,
      headers: { "Cache-Control": "no-store" }
    }
  );
}

const title = titleValue.trim();
const artist = artistValue.trim();
const bio = bioValue.trim();
    
const tagsValue = form.get("tags");
let tags = [];

if (tagsValue !== null) {
  if (typeof tagsValue !== "string") {
    return Response.json(
      { error: "Invalid song tags." },
      { status: 400 }
    );
  }

  try {
    tags = JSON.parse(tagsValue);
  } catch {
    return Response.json(
      { error: "Invalid tag format." },
      { status: 400 }
    );
  }

  if (!Array.isArray(tags) || tags.length > 30) {
    return Response.json(
      { error: "You can add up to 30 tags per song." },
      { status: 400 }
    );
  }

  if (tags.some(tag => typeof tag !== "string")) {
  return Response.json(
    { error: "Invalid song tags." },
    { status: 400 }
  );
}

tags = [...new Set(
  tags.map(tag => tag.trim()).filter(Boolean)
)];

  if (tags.some(tag => tag.length > 40)) {
    return Response.json(
      { error: "Each tag must be 40 characters or less." },
      { status: 400 }
    );
  }
}


const file = form.get("file");
const cover = form.get("cover");
    if (
  cover !== null &&
  !(cover instanceof File)
) {
  return Response.json(
    { error: "Invalid cover upload." },
    {
      status: 400,
      headers: { "Cache-Control": "no-store" }
    }
  );
}

    

    if (!title || !artist || !bio) {
  return Response.json(
    { error: "Please enter the title, artist and biography." },
    {
      status: 400,
      headers: { "Cache-Control": "no-store" }
    }
  );
}

    if (title.length > 100 || artist.length > 100 || bio.length > 1000) {
  return Response.json(
    { error: "Please shorten the song details." },
    {
      status: 400,
      headers: { "Cache-Control": "no-store" }
    }
  );
}

    const audioTypes = {
  "audio/mpeg": "mp3",
  "audio/mp3": "mp3",
  "audio/wav": "wav",
  "audio/x-wav": "wav"
};

if (
  !(file instanceof File) ||
  !file.size ||
  !audioTypes[file.type]
) {
      return Response.json(
  { error: "Please select a valid MP3 or WAV song." },
  {
    status: 400,
    headers: { "Cache-Control": "no-store" }
  }
);
    }

    if (file.size > 30 * 1024 * 1024) {
  return Response.json(
    { error: "Song must be smaller than 30 MB." },
    {
      status: 413,
      headers: { "Cache-Control": "no-store" }
    }
  );
}

    const audioHeader = new Uint8Array(
  await file.slice(0, 12).arrayBuffer()
);

const isMp3 =
  audioHeader.length >= 3 &&
  (
    (
      audioHeader[0] === 0x49 &&
      audioHeader[1] === 0x44 &&
      audioHeader[2] === 0x33
    ) ||
    (
      audioHeader[0] === 0xFF &&
      (audioHeader[1] & 0xE0) === 0xE0
    )
  );

const isWav =
  audioHeader.length >= 12 &&
  audioHeader[0] === 0x52 &&
  audioHeader[1] === 0x49 &&
  audioHeader[2] === 0x46 &&
  audioHeader[3] === 0x46 &&
  audioHeader[8] === 0x57 &&
  audioHeader[9] === 0x41 &&
  audioHeader[10] === 0x56 &&
  audioHeader[11] === 0x45;

if (
  (audioTypes[file.type] === "mp3" && !isMp3) ||
  (audioTypes[file.type] === "wav" && !isWav)
) {
  return Response.json(
    { error: "The selected file does not match its audio format." },
    {
      status: 400,
      headers: { "Cache-Control": "no-store" }
    }
  );
}
    const extension = audioTypes[file.type];
    const key = `${crypto.randomUUID()}.${extension}`;

    let coverKey = null;

    if (cover instanceof File && cover.size > 0) {
      const coverTypes = ["image/jpeg", "image/png", "image/webp"];

      if (!coverTypes.includes(cover.type)) {
        return Response.json(
  { error: "Cover must be JPG, PNG or WebP." },
  {
    status: 400,
    headers: { "Cache-Control": "no-store" }
  }
);
      }

      if (cover.size > 5 * 1024 * 1024) {
        return Response.json(
  { error: "Cover must be smaller than 5 MB." },
  {
    status: 413,
    headers: { "Cache-Control": "no-store" }
  }
);
      }

      const coverHeader = new Uint8Array(
  await cover.slice(0, 12).arrayBuffer()
);

const isJpeg =
  coverHeader.length >= 3 &&
  coverHeader[0] === 0xFF &&
  coverHeader[1] === 0xD8 &&
  coverHeader[2] === 0xFF;

const isPng =
  coverHeader.length >= 8 &&
  coverHeader[0] === 0x89 &&
  coverHeader[1] === 0x50 &&
  coverHeader[2] === 0x4E &&
  coverHeader[3] === 0x47 &&
  coverHeader[4] === 0x0D &&
  coverHeader[5] === 0x0A &&
  coverHeader[6] === 0x1A &&
  coverHeader[7] === 0x0A;

const isWebp =
  coverHeader.length >= 12 &&
  coverHeader[0] === 0x52 &&
  coverHeader[1] === 0x49 &&
  coverHeader[2] === 0x46 &&
  coverHeader[3] === 0x46 &&
  coverHeader[8] === 0x57 &&
  coverHeader[9] === 0x45 &&
  coverHeader[10] === 0x42 &&
  coverHeader[11] === 0x50;

if (
  (cover.type === "image/jpeg" && !isJpeg) ||
  (cover.type === "image/png" && !isPng) ||
  (cover.type === "image/webp" && !isWebp)
) {
  return Response.json(
    { error: "The cover file does not match its image format." },
    {
      status: 400,
      headers: { "Cache-Control": "no-store" }
    }
  );
}
      const coverExtension = cover.type === "image/jpeg" ? "jpg" :
        cover.type === "image/png" ? "png" : "webp";

      coverKey = `${key}.cover.${coverExtension}`;

      await env.MUSIC_BUCKET.put(coverKey, cover.stream(), {
        httpMetadata: { contentType: cover.type }
      });
      uploadedKeys.push(coverKey);
    }

    await env.MUSIC_BUCKET.put(key, file.stream(), {
      httpMetadata: { contentType: file.type }
    });
    uploadedKeys.push(key);

    await env.MUSIC_BUCKET.put(
  `${key}.json`,
  JSON.stringify({
    title,
    artist,
    bio,
    coverKey,
    tags
  }),
  {
    httpMetadata: {
      contentType: "application/json"
    }
  }
);

uploadedKeys.push(`${key}.json`);

    return Response.json(
  {
    success: true,
    message: "Song uploaded successfully!"
  },
  {
    headers: {
      "Cache-Control": "no-store"
    }
  }
);

  } catch (error) {
  if (env.MUSIC_BUCKET && uploadedKeys.length > 0) {
    await Promise.allSettled(
      uploadedKeys.map((objectKey) =>
        env.MUSIC_BUCKET.delete(objectKey)
      )
    );
  }

    return Response.json(
    { error: "Upload failed. Please try again." },
    {
      status: 500,
      headers: {
        "Cache-Control": "no-store"
      }
    }
  );
}
}
