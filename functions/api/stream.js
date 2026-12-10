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
      headers.set(
        "Content-Disposition",
        `attachment; filename="${key.split("/").pop().replace(/"/g, "")}"`
      );
    } else {
      headers.set("Content-Disposition", "inline");
    }

    return new Response(object.body, { headers });
  } catch (error) {
    return new Response("Unable to stream music.", { status: 500 });
  }
}
