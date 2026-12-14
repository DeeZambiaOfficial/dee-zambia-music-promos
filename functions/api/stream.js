
export async function onRequestGet({ request, env }) {
  try {
    if (!env.MUSIC_BUCKET) {
      return new Response("Music storage is unavailable.", {
        status: 500,
        headers: { "Cache-Control": "no-store" }
      });
    }

    const url = new URL(request.url);
    const key = url.searchParams.get("key");
    const download = url.searchParams.get("download") === "1";
    const requestedName = url.searchParams.get("filename") || "";

    if (!key || key.length > 250) {
      return new Response("Invalid file request.", { status: 400 });
    }

    const uuid =
      "[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}";

    const isAudio = new RegExp(
      `^${uuid}\\.(mp3|wav)$`,
      "i"
    ).test(key);

    // Supports both original and replacement cover filenames.
    const isCover = new RegExp(
      `^${uuid}\\.(mp3|wav)\\.cover\\.(?:${uuid}\\.)?(jpg|png|webp)$`,
      "i"
    ).test(key);

    if (!isAudio && !isCover) {
      return new Response("File access denied.", { status: 403 });
    }

    if (download && !isAudio) {
      return new Response("Invalid download request.", {
        status: 400
      });
    }

    const object = await env.MUSIC_BUCKET.get(key);

    if (!object) {
      return new Response("File not found.", { status: 404 });
    }

    const extension = key.split(".").pop().toLowerCase();

    const contentTypes = {
      mp3: "audio/mpeg",
      wav: "audio/wav",
      jpg: "image/jpeg",
      png: "image/png",
      webp: "image/webp"
    };

    const headers = new Headers();

    headers.set("Content-Type", contentTypes[extension]);
    headers.set("Cache-Control", "public, max-age=3600");
    headers.set("X-Content-Type-Options", "nosniff");

    if (isAudio) {
      const songName = (
        requestedName || key.split("/").pop()
      )
        .replace(/\.[^.]+$/, "")
        .replace(/[^a-zA-Z0-9 _-]/g, "")
        .trim()
        .slice(0, 100) || "song";

      headers.set(
        "Content-Disposition",
        `${download ? "attachment" : "inline"}; filename="${songName}.${extension}"; filename*=UTF-8''${encodeURIComponent(songName)}.${extension}`
      );
    } else {
      headers.set("Content-Disposition", "inline");
    }

    return new Response(object.body, { headers });

  } catch (error) {
    return new Response("Unable to stream file.", {
      status: 500,
      headers: { "Cache-Control": "no-store" }
    });
  }
}
