export async function onRequestGet({ request, env }) {
  try {
    const url = new URL(request.url);
    const key = url.searchParams.get("key");
    const download = url.searchParams.get("download") === "1";

    if (!key) {
      return new Response("Missing music file key.", { status: 400 });
    }

    const object = await env.MUSIC_BUCKET.get(key);

    if (!object) {
      return new Response("Music file not found.", { status: 404 });
    }

    const headers = new Headers();
    headers.set("Content-Type", object.httpMetadata?.contentType || "audio/mpeg");
    headers.set("Accept-Ranges", "bytes");
    headers.set("Cache-Control", "public, max-age=3600");

    if (download) {
  const originalName = key.split("/").pop();
  const songName = originalName
    .replace(/\.[^.]+$/, "")
    .replace(/[^a-zA-Z0-9 _-]/g, "");

  headers.set(
    "Content-Type",
    "audio/mpeg"
  );

  headers.set(
    "Content-Disposition",
    `attachment; filename="${songName}.mp3"`
  );
} else {
      headers.set("Content-Disposition", "inline");
    }

    return new Response(object.body, { headers });
  } catch (error) {
    return new Response("Unable to stream music.", { status: 500 });
  }
}
