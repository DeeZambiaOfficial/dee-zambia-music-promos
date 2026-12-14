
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
  let newCoverKey = null;

  try {
    // Check server configuration.
    if (!env.ADMIN_PASSWORD || !env.MUSIC_BUCKET) {
      return jsonResponse(
        { error: "Server configuration is incomplete." },
        500
      );
    }

    // Authenticate before processing submitted data.
    if (!(await verifyAdminSession(request, env))) {
      return jsonResponse(
        { error: "Please log in again." },
        401
      );
    }

    // Require multipart form data.
    const contentType = request.headers.get("Content-Type") || "";

    if (!contentType.toLowerCase().includes("multipart/form-data")) {
      return jsonResponse(
        { error: "Invalid request format." },
        415
      );
    }

    // Supplementary request-size check.
    const contentLength = request.headers.get("Content-Length");

    if (
      contentLength &&
      Number.isFinite(Number(contentLength)) &&
      Number(contentLength) > 7 * 1024 * 1024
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
    const cover = form.get("cover");

    // Require text fields to be actual strings.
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

    // Accept only UUID v4 song keys.
    const validKey =
      /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}\.(mp3|wav)$/i;

    if (!validKey.test(key)) {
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

    // Check that the selected song exists.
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

    // Accept only cover keys belonging to this song.
    let oldCoverKey = null;
    const coverPrefix = `${key}.cover.`;

    if (
      typeof oldDetails.coverKey === "string" &&
      oldDetails.coverKey.startsWith(coverPrefix)
    ) {
      const coverSuffix = oldDetails.coverKey.slice(
        coverPrefix.length
      );

      if (
        /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}\.(jpg|png|webp)$/i.test(
          coverSuffix
        )
      ) {
        oldCoverKey = oldDetails.coverKey;
      }
    }

    let coverKey = oldCoverKey;

    // Reject unexpected cover field types.
    if (cover !== null && !(cover instanceof File)) {
      return jsonResponse(
        { error: "Invalid cover image." },
        400
      );
    }

    // Process a replacement cover if one was submitted.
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

    // Save the updated song metadata.
    try {
      await env.MUSIC_BUCKET.put(
        metadataKey,
        JSON.stringify({
          title,
          artist,
          bio,
          coverKey
        }),
        {
          httpMetadata: {
            contentType: "application/json"
          }
        }
      );
    } catch (error) {
      // Remove the newly uploaded cover if saving metadata fails.
      if (newCoverKey) {
        await env.MUSIC_BUCKET.delete(newCoverKey).catch(() => {});
        newCoverKey = null;
      }

      throw error;
    }

    // Remove the previous cover only after metadata is saved.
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
    // Clean up a newly uploaded cover after an unexpected failure.
    if (newCoverKey) {
      await env.MUSIC_BUCKET.delete(newCoverKey).catch(() => {});
    }

    return jsonResponse(
      { error: "Unable to update song." },
      500
    );
  }
}
