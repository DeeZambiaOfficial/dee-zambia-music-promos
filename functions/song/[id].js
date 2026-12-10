
export async function onRequestGet({ params, env, request }) {
  try {
    const id = params.id;

    if (!/^[a-f0-9-]+$/i.test(id)) {
      return new Response("Song not found.", { status: 404 });
    }

    let object = null;
    let key = "";

    for (const extension of ["mp3", "wav"]) {
      key = `${id}.${extension}`;
      object = await env.MUSIC_BUCKET.get(key);
      if (object) break;
    }

    if (!object) {
      return new Response("Song not found.", { status: 404 });
    }

    const metadata = await env.MUSIC_BUCKET.get(`${key}.json`);
    let details = {};

    if (metadata) {
      try {
        details = JSON.parse(await metadata.text());
      } catch (error) {}
    }

    const escapeHtml = value =>
      String(value || "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
      })[char]);

    const title = escapeHtml(details.title || "Untitled song");
    const artist = escapeHtml(details.artist || "Dee Zambia Music");
    const bio = escapeHtml(details.bio || "");
    const origin = new URL(request.url).origin;
    const audioUrl = `${origin}/api/stream?key=${encodeURIComponent(key)}`;
    const downloadUrl = `${origin}/api/stream?key=${encodeURIComponent(key)}&download=1`;
    const coverUrl = details.coverKey
      ? `${origin}/api/stream?key=${encodeURIComponent(details.coverKey)}`
      : "";

    const description = bio || `Listen to ${title} by ${artist} on Dee Zambia Music Promos.`;
    const pageUrl = `${origin}/song/${id}`;
    const structuredData = {
  "@context": "https://schema.org",
  "@type": "MusicRecording",
  "name": details.title || "Untitled song",
  "byArtist": {
    "@type": "MusicGroup",
    "name": details.artist || "Dee Zambia Music"
  },
  "description": details.bio || "",
  "url": pageUrl,
  "audio": {
    "@type": "AudioObject",
    "contentUrl": audioUrl,
    "encodingFormat": key.endsWith(".wav") ? "audio/wav" : "audio/mpeg"
  },
  ...(coverUrl ? { "image": coverUrl } : {})
};

const structuredDataScript = JSON.stringify(structuredData)
  .replace(/</g, "\\u003c");

    return new Response(`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} - ${artist} | Dee Zambia Music Promos</title>
<meta name="description" content="${description}">
<link rel="canonical" href="${pageUrl}">
<meta property="og:type" content="music.song">
<meta property="og:title" content="${title} - ${artist}">
<meta property="og:description" content="${description}">
<meta property="og:url" content="${pageUrl}">
${coverUrl ? `<meta property="og:image" content="${coverUrl}">` : ""}
<script type="application/ld+json">${structuredDataScript}</script>
</head>
<body style="margin:0;padding:30px 16px;background:#101014;color:white;font-family:Arial,sans-serif;text-align:center">
<main style="max-width:650px;margin:auto">
<h1>${title}</h1>
<h2>${artist}</h2>
${coverUrl ? `<img src="${coverUrl}" alt="${title} cover artwork" style="width:100%;max-width:350px;border-radius:15px">` : ""}
<p style="line-height:1.7;color:#ccc">${bio}</p>
<audio controls preload="none" src="${audioUrl}" style="width:100%;margin:20px 0"></audio>
<p><a href="${downloadUrl}" style="color:#d9a441">Download song</a></p>
<p><a href="/" style="color:#d9a441">Visit Dee Zambia Music Promos</a></p>
</main>
</body>
</html>`, {
      headers: {
        "Content-Type": "text/html; charset=UTF-8",
        "Cache-Control": "public, max-age=300"
      }
    });

  } catch (error) {
    return new Response("Unable to load song.", { status: 500 });
  }
}
