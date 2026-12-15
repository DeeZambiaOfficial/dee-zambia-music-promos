
import { verifyAdminSession } from "../_utils/admin-auth.js";

function jsonResponse(data, status = 200) {
  return Response.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store"
    }
  });
}

function cleanTags(value) {
  if (!Array.isArray(value)) return [];

  const tags = [];
  const seen = new Set();

  for (const item of value) {
    if (typeof item !== "string") continue;

    const tag = item.trim();

    if (!tag || tag.length > 40) continue;

    const normalized = tag.toLowerCase();

    if (!seen.has(normalized)) {
      seen.add(normalized);
      tags.push(tag);
    }

    if (tags.length >= 30) break;
  }

  return tags;
}

export async function onRequestPost({ request, env }) {
  let newCoverKey = null;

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

    const contentType = request.headers.get("Content-Type") || "";

    if (!contentType.toLowerCase().includes("multipart/form-data")) {
      return jsonResponse(
        { error: "Invalid request format." },
        415
      );
    }

    const contentLength = request.headers.get("Content-Length");

    if (
      contentLength &&
      (
        !/^\d+$/.test(contentLength) ||
        Number(contentLength) > 7 * 1024 * 1024
      )
    ) {
      return jsonResponse(
        { error: "Request is too large." },
        413
      );
    }

    const form = await request.formData();

    const keyValue = form.get("key");
    const titleValue = form.get("title");
    const artistValue = form.get("artist");
    const bioValue = form.get("bio");
    const tagsValue = form.get("tags");
    const cover = form.get("cover");

    if (
      typeof keyValue !== "string" ||
      typeof titleValue !== "string" ||
      typeof artistValue !== "string" ||
      typeof bioValue !== "string"
    ) {
      return jsonResponse(
        { error: "Invalid song details." },
        400
      );
    }

    const key = keyValue.trim();
    const title = titleValue.trim();
    const artist = artistValue.trim();
    const bio = bioValue.trim();

    const uuid =
      "[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}";

    if (!new RegExp(`^${uuid}\\.(mp3|wav)$`, "i").test(key)) {
      return jsonResponse(
        { error: "Invalid song selection." },
        400
      );
    }

    if (!title || !artist || !bio) {
      return jsonResponse(
        { error: "Please complete all song details." },
        400
      );
    }

    if (
      title.length > 100 ||
      artist.length > 100 ||
      bio.length > 1000
    ) {
      return jsonResponse(
        { error: "Some details are too long." },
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
          throw new Error("Invalid metadata.");
        }
      } catch {
        return jsonResponse(
          { error: "Song metadata is damaged. Update cancelled." },
          500
        );
      }
    }

    // Preserve existing tags if the form does not send a tags field.
    let tags = cleanTags(oldDetails.tags);

    if (tagsValue !== null) {
      if (typeof tagsValue !== "string") {
        return jsonResponse(
          { error: "Invalid song tags." },
          400
        );
      }

      let submittedTags;

      try {
        submittedTags = JSON.parse(tagsValue);
      } catch {
        return jsonResponse(
          { error: "Invalid song tags format." },
          400
        );
      }

      if (
        !Array.isArray(submittedTags) ||
        submittedTags.length > 30 ||
        submittedTags.some(
          tag => typeof tag !== "string" || tag.trim().length > 40
        )
      ) {
        return jsonResponse(
          { error: "Tags must be text, with a maximum of 30 tags and 40 characters each." },
          400
        );
      }

      tags = cleanTags(submittedTags);
    }

    // Recognize both original and replacement cover filenames.
    const escapedKey = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

    const coverPattern = new RegExp(
      `^${escapedKey}\\.cover\\.(?:${uuid}\\.)?(jpg|png|webp)$`,
      "i"
    );

    let oldCoverKey = null;

    if (
      typeof oldDetails.coverKey === "string" &&
      coverPattern.test(oldDetails.coverKey)
    ) {
      oldCoverKey = oldDetails.coverKey;
    }

    // Preserve the existing cover unless a replacement is uploaded.
    let coverKey = oldCoverKey;

    if (
  cover !== null &&
  cover !== "" &&
  !(cover instanceof File)
) {
  return jsonResponse(
    { error: "Invalid cover image." },
    400
  );
}

    if (cover instanceof File && cover.size > 0) {
      if (cover.size > 5 * 1024 * 1024) {
        return jsonResponse(
          { error: "Cover must be smaller than 5 MB." },
          413
        );
      }

      if (cover.size < 12) {
        return jsonResponse(
          { error: "Invalid cover image." },
          400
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
        return jsonResponse(
          { error: "Invalid image file. JPG, PNG or WebP required." },
          400
        );
      }

      const actualType = isJpeg
        ? "image/jpeg"
        : isPng
          ? "image/png"
          : "image/webp";

      const extension =
        actualType === "image/jpeg"
          ? "jpg"
          : actualType === "image/png"
            ? "png"
            : "webp";

      newCoverKey =
        `${key}.cover.${crypto.randomUUID()}.${extension}`;

      await env.MUSIC_BUCKET.put(
        newCoverKey,
        cover.stream(),
        {
          httpMetadata: {
            contentType: actualType
          }
        }
      );

      coverKey = newCoverKey;
    }

    // Save song details, tags and cover information.
    await env.MUSIC_BUCKET.put(
      metadataKey,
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

    // Metadata now references the new cover.
    newCoverKey = null;

    // Delete the previous cover only after metadata is saved.
    if (
      oldCoverKey &&
      oldCoverKey !== coverKey
    ) {
      await env.MUSIC_BUCKET.delete(oldCoverKey).catch(() => {});
    }

    return jsonResponse({
      success: true,
      message: "Song details updated successfully."
    });

  } catch (error) {
    if (newCoverKey) {
      await env.MUSIC_BUCKET.delete(newCoverKey).catch(() => {});
    }

    return jsonResponse(
      { error: "Unable to update song." },
      500
    );
  }
}
