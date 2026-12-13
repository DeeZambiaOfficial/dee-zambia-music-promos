
export async function onRequestGet({ request, env }) {
  try {
    const url = new URL(request.url);
    const key = url.searchParams.get("key");
    const download = url.searchParams.get("download") === "1";
    const requestedName = url.searchParams.get("filename");

    if (!key) {
      return new Response("Missing music file key.", { status: 400 });
    }

    const object = await env.MUSIC_BUCKET.get(key);

    if (!object) {
      return new Response("Music file not found.", { status: 404 });
    }

    const extension = key.split(".").pop().toLowerCase();

    const contentType = extension === "wav"
      ? "audio/wav"
      : "audio/mpeg";

    const headers = new Headers();

    headers.set("Content-Type", contentType);
    headers.set("Accept-Ranges", "bytes");
    headers.set("Cache-Control", "public, max-age=3600");

    if (download) {
      const songName = (requestedName || key.split("/").pop())
        .replace(/\.[^.]+$/, "")
        .replace(/[^a-zA-Z0-9 _-]/g, "")
        .trim() || "song";
headers.set(
  "Content-Disposition",
  `attachment; filename="${songName}.${extension}"; filename*=UTF-8''${encodeURIComponent(songName)}.${extension}`
);

headers.set("Content-Transfer-Encoding", "binary");
headers.set("X-Content-Type-Options", "nosniff");

headers.set("Content-Transfer-Encoding", "binary");
headers.set("X-Content-Type-Options", "nosniff");
    } else {
  const fileName = (requestedName || key.split("/").pop())
    .replace(/\.[^.]+$/, "")
    .replace(/[^a-zA-Z0-9 _-]/g, "")
    .trim() || "song";

  headers.set(
    "Content-Disposition",
    `inline; filename="${fileName}.${extension}"`
  );
}

    return new Response(object.body, { headers });

  } catch (error) {
    return new Response("Unable to stream music.", { status: 500 });
  }
}
