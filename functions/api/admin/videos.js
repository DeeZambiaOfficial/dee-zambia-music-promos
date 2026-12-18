
import { verifyAdminSession } from "../../_utils/admin-auth.js";

const PREFIX = "videos/items/";

const noStore = {
  "Cache-Control": "no-store"
};

function jsonError(message, status = 400) {
  return Response.json(
    { error: message },
    { status, headers: noStore }
  );
}

function validId(id) {
  return typeof id === "string" &&
    /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(id);
}

function getYouTubeId(value) {
  if (typeof value !== "string" || value.length > 500) {
    return null;
  }

  try {
    const url = new URL(value.trim());
    const host = url.hostname.toLowerCase();

    let id = "";

    if (host === "youtu.be") {
      id = url.pathname.split("/").filter(Boolean)[0] || "";
    } else if (
      ["youtube.com", "www.youtube.com", "m.youtube.com", "youtube-nocookie.com", "www.youtube-nocookie.com"].includes(host)
    ) {
      if (url.pathname === "/watch") {
        id = url.searchParams.get("v") || "";
      } else {
        const parts = url.pathname.split("/").filter(Boolean);

        if (["embed", "shorts", "live"].includes(parts[0])) {
          id = parts[1] || "";
        }
      }
    }

    return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

function cleanVideo(video, id) {
  return {
    id,
    title: typeof video.title === "string" ? video.title : "",
    description: typeof video.description === "string" ? video.description : "",
    youtubeId: typeof video.youtubeId === "string" ? video.youtubeId : "",
    published: video.published === true,
    createdAt: Number.isFinite(video.createdAt) ? video.createdAt : 0,
    updatedAt: Number.isFinite(video.updatedAt) ? video.updatedAt : 0
  };
}

// GET: Load all videos for the authenticated admin.
export async function onRequestGet({ request, env }) {
  try {
    if (!env.MUSIC_BUCKET) {
      return jsonError("Video storage is unavailable.", 500);
    }

    if (!(await verifyAdminSession(request, env))) {
      return jsonError("Please log in again.", 401);
    }

    const videos = [];
    let cursor;

    do {
      const listed = await env.MUSIC_BUCKET.list(
        cursor
          ? { prefix: PREFIX, cursor }
          : { prefix: PREFIX }
      );

      const files = listed.objects.filter(object =>
        /^videos\/items\/[a-f0-9-]{36}\.json$/i.test(object.key)
      );

      const results = await Promise.all(
        files.map(async object => {
          const stored = await env.MUSIC_BUCKET.get(object.key);

          if (!stored) return null;

          try {
            const video = JSON.parse(await stored.text());

            if (
              !video ||
              typeof video !== "object" ||
              Array.isArray(video)
            ) {
              return null;
            }

            const id = object.key
              .slice(PREFIX.length)
              .replace(/\.json$/i, "");

            return cleanVideo(video, id);
          } catch {
            return null;
          }
        })
      );

      videos.push(...results.filter(Boolean));

      cursor = listed.truncated ? listed.cursor : undefined;
    } while (cursor);

    videos.sort((a, b) => b.updatedAt - a.updatedAt);

    return Response.json(
      { videos },
      { headers: noStore }
    );

  } catch (error) {
    console.error("Admin videos loading error:", error);
    return jsonError("Unable to load videos.", 500);
  }
}

// POST: Add a video.
export async function onRequestPost({ request, env }) {
  try {
    if (!env.MUSIC_BUCKET) {
      return jsonError("Video storage is unavailable.", 500);
    }

    if (!(await verifyAdminSession(request, env))) {
      return jsonError("Please log in again.", 401);
    }

    let body;

    try {
      body = await request.json();
    } catch {
      return jsonError("Invalid video request.");
    }

    const title = typeof body?.title === "string"
      ? body.title.trim()
      : "";

    const description = typeof body?.description === "string"
      ? body.description.trim()
      : "";

    const youtubeId = getYouTubeId(body?.url);

    if (!title || !youtubeId) {
      return jsonError("Enter a video title and a valid YouTube link.");
    }

    if (title.length > 120 || description.length > 500) {
      return jsonError("Please shorten the video details.");
    }

    if (
      body.published !== undefined &&
      typeof body.published !== "boolean"
    ) {
      return jsonError("Invalid publication status.");
    }

    const id = crypto.randomUUID();
    const now = Date.now();

    const video = {
      title,
      description,
      youtubeId,
      published: body.published === true,
      createdAt: now,
      updatedAt: now
    };

    await env.MUSIC_BUCKET.put(
      `${PREFIX}${id}.json`,
      JSON.stringify(video),
      {
        httpMetadata: {
          contentType: "application/json"
        }
      }
    );

    return Response.json(
      {
        success: true,
        message: "Video added successfully.",
        id
      },
      { headers: noStore }
    );

  } catch (error) {
    console.error("Video creation error:", error);
    return jsonError("Unable to add video.", 500);
  }
}

// PUT: Edit an existing video.
export async function onRequestPut({ request, env }) {
  try {
    if (!env.MUSIC_BUCKET) {
      return jsonError("Video storage is unavailable.", 500);
    }

    if (!(await verifyAdminSession(request, env))) {
      return jsonError("Please log in again.", 401);
    }

    let body;

    try {
      body = await request.json();
    } catch {
      return jsonError("Invalid video update request.");
    }

    const id = body?.id;

    if (!validId(id)) {
      return jsonError("Invalid video ID.");
    }

    const key = `${PREFIX}${id}.json`;
    const existing = await env.MUSIC_BUCKET.get(key);

    if (!existing) {
      return jsonError("Video not found.", 404);
    }

    const oldVideo = JSON.parse(await existing.text());

    if (
      !oldVideo ||
      typeof oldVideo !== "object" ||
      Array.isArray(oldVideo)
    ) {
      return jsonError("Video data is invalid.", 500);
    }

    const title = typeof body.title === "string"
      ? body.title.trim()
      : "";

    const description = typeof body.description === "string"
      ? body.description.trim()
      : "";

    const youtubeId = getYouTubeId(body.url);

    if (!title || !youtubeId) {
      return jsonError("Enter a video title and a valid YouTube link.");
    }

    if (
      title.length > 120 ||
      description.length > 500
    ) {
      return jsonError("Please shorten the video details.");
    }

    if (typeof body.published !== "boolean") {
      return jsonError("Invalid publication status.");
    }

    const video = {
      title,
      description,
      youtubeId,
      published: body.published,
      createdAt: Number.isFinite(oldVideo.createdAt)
        ? oldVideo.createdAt
        : Date.now(),
      updatedAt: Date.now()
    };

    await env.MUSIC_BUCKET.put(
      key,
      JSON.stringify(video),
      {
        httpMetadata: {
          contentType: "application/json"
        }
      }
    );

    return Response.json(
      {
        success: true,
        message: "Video updated successfully."
      },
      { headers: noStore }
    );

  } catch (error) {
    console.error("Video update error:", error);
    return jsonError("Unable to update video.", 500);
  }
}

// DELETE: Remove a video.
export async function onRequestDelete({ request, env }) {
  try {
    if (!env.MUSIC_BUCKET) {
      return jsonError("Video storage is unavailable.", 500);
    }

    if (!(await verifyAdminSession(request, env))) {
      return jsonError("Please log in again.", 401);
    }

    let body;

    try {
      body = await request.json();
    } catch {
      return jsonError("Invalid delete request.");
    }

    if (!validId(body?.id)) {
      return jsonError("Invalid video ID.");
    }

    const key = `${PREFIX}${body.id}.json`;
    const existing = await env.MUSIC_BUCKET.get(key);

    if (!existing) {
      return jsonError("Video not found.", 404);
    }

    await env.MUSIC_BUCKET.delete(key);

    return Response.json(
      {
        success: true,
        message: "Video deleted successfully."
      },
      { headers: noStore }
    );

  } catch (error) {
    console.error("Video deletion error:", error);
    return jsonError("Unable to delete video.", 500);
  }
}
