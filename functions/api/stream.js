
export async function onRequestGet({ request, env }) {
  try {
    const url = new URL(request.url);
    const key = url.searchParams.get("key");
    const download = url.searchParams.get("download") === "1";
    const requestedName = url.searchParams.get("filename");

    if (!key || key.length > 250) {
      return new Response("Invalid file request.", { status: 400 });
    }

    // Allow only public music files and approved cover images.
    const isAudio = /^[a-f0-9-]+\.(mp3|wav)$/i.test(key);
    const isCover = /^[a-f0-9-]+\.(mp3|wav)\.cover\.(jpg|png|webp)$/i.test(key);

    if (!isAudio && !isCover) {
      return new Response("File access denied.", { status: 403 });
    }

    // Cover images cannot be downloaded through this endpoint.
    if (download && !isAudio) {
      return new Response("Invalid download request.", { status: 400 });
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
      headers.set("Accept-Ranges", "bytes");

      const songName = (requestedName || key.split("/").pop())
        .replace(/\.[^.]+$/, "")
        .replace(/[^a-zA-Z0-9 _-]/g, "")
        .trim() || "song";

      headers.set(
        "Content-Disposition",
        `${download ? "attachment" : "inline"}; filename="${songName}.${extension}"; filename*=UTF-8''${encodeURIComponent(songName)}.${extension}`
      );
    } else {
      headers.set("Content-Disposition", "inline");
    }

    return new Response(object.body, { headers });

  } catch (error) {
    return new Response("Unable to stream file.", { status: 500 });
  }
}
