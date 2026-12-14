
const SITE_URL = "https://deezambiamusicpromos.com";

function escapeHtml(value) {
  return String(value || "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function createSlug(value) {
  return String(value || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export async function onRequestGet({ params, env }) {
  try {
    if (!env.MUSIC_BUCKET) {
      return new Response("Music storage unavailable.", {
        status: 500
      });
    }

    const requestedSlug = String(params.slug || "");
    const tracks = [];
    let cursor;

    do {
      const listed = await env.MUSIC_BUCKET.list(
        cursor ? { cursor } : {}
      );

      const audioFiles = listed.objects.filter(object =>
        /^[a-f0-9-]+\.(mp3|wav)$/i.test(object.key)
      );

      const results = await Promise.all(
        audioFiles.map(async object => {
          const metadata = await env.MUSIC_BUCKET.get(
            `${object.key}.json`
          );

          if (!metadata) return null;

          try {
            const details = JSON.parse(await metadata.text());
            if (!details || typeof details !== "object") return null;

            const artist =
              typeof details.artist === "string"
                ? details.artist.trim().slice(0, 100)
                : "";

            if (!artist || createSlug(artist) !== requestedSlug) {
              return null;
            }

            const id = object.key.replace(/\.(mp3|wav)$/i, "");

            const coverKey = details.coverKey;
            const escapedKey = object.key.replace(
              /[.*+?^${}()|[\]\\]/g,
              "\\$&"
            );

            const coverPattern = new RegExp(
              `^${escapedKey}\\.cover\\.(?:[a-f0-9-]+\\.)?(jpg|png|webp)$`,
              "i"
            );

            const cover = typeof coverKey === "string" &&
              coverPattern.test(coverKey)
                ? `/api/stream?key=${encodeURIComponent(coverKey)}`
                : "";

            return {
              id,
              title: String(details.title || "Untitled song").slice(0, 100),
              artist,
              bio: String(details.bio || "").slice(0, 1000),
              cover
            };
          } catch {
            return null;
          }
        })
      );

      tracks.push(...results.filter(Boolean));
      cursor = listed.truncated ? listed.cursor : undefined;
    } while (cursor);

    if (!tracks.length) {
      return new Response("Artist not found.", {
        status: 404,
        headers: { "Content-Type": "text/plain; charset=UTF-8" }
      });
    }

    const artist = tracks[0].artist;
    const pageUrl = `${SITE_URL}/artist/${encodeURIComponent(requestedSlug)}`;

    const songsHtml = tracks.map(track => `
      <a class="song" href="/song/${encodeURIComponent(track.id)}">
        ${track.cover
          ? `<img src="${escapeHtml(track.cover)}" alt="${escapeHtml(track.title)} cover">`
          : `<div class="placeholder">♫</div>`}
        <div class="song-info">
          <h3>${escapeHtml(track.title)}</h3>
          <p>${escapeHtml(track.artist)}</p>
        </div>
        <span class="arrow">›</span>
      </a>
    `).join("");

    const description = `Discover songs by ${artist} on Dee Zambia Music Promos. Stream and download music.`;

    const structuredData = {
      "@context": "https://schema.org",
      "@type": "MusicGroup",
      "name": artist,
      "url": pageUrl,
      "description": description,
      "track": tracks.map(track => ({
        "@type": "MusicRecording",
        "name": track.title,
        "url": `${SITE_URL}/song/${track.id}`
      }))
    };

    return new Response(`<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(artist)} | Dee Zambia Music Promos</title>
<meta name="description" content="${escapeHtml(description)}">
<link rel="canonical" href="${escapeHtml(pageUrl)}">
<meta property="og:type" content="profile">
<meta property="og:title" content="${escapeHtml(artist)} | Dee Zambia Music Promos">
<meta property="og:description" content="${escapeHtml(description)}">
<meta property="og:url" content="${escapeHtml(pageUrl)}">
<script type="application/ld+json">${JSON.stringify(structuredData).replace(/</g, "\\u003c")}</script>
<style>
:root {
  --bg:#080808;
  --panel:#141414;
  --gold:#B58A45;
  --light:#C49A59;
  --text:#f5f3ef;
  --muted:#aaa49a;
  --line:rgba(181,138,69,.25);
}
* {box-sizing:border-box}
body {
  margin:0;
  background:var(--bg);
  color:var(--text);
  font-family:Arial,sans-serif;
  line-height:1.6;
}
header {
  padding:20px 6%;
  background:#0d0d0d;
  border-bottom:1px solid var(--line);
}
.brand {
  color:var(--light);
  font-size:19px;
  font-weight:800;
  text-decoration:none;
}
main {
  width:min(100% - 32px,850px);
  margin:45px auto;
}
.profile {
  padding:35px 22px;
  text-align:center;
  background:linear-gradient(145deg,#19150f,#101010);
  border:1px solid var(--line);
  border-radius:18px;
  margin-bottom:35px;
}
.avatar {
  width:105px;
  height:105px;
  margin:0 auto 18px;
  display:grid;
  place-items:center;
  border-radius:50%;
  background:#251d12;
  border:2px solid var(--gold);
  color:var(--light);
  font-size:42px;
}
.eyebrow {
  color:var(--gold);
  font-size:11px;
  letter-spacing:3px;
  font-weight:bold;
}
h1 {
  font-size:clamp(25px,6vw,38px);
  overflow-wrap:anywhere;
  margin:10px 0;
}
.subtitle {color:var(--muted);margin:0}
.heading {
  color:var(--light);
  font-size:22px;
  margin-bottom:18px;
}
.song-list {display:grid;gap:12px}
.song {
  display:flex;
  align-items:center;
  gap:15px;
  padding:13px;
  background:var(--panel);
  border:1px solid var(--line);
  border-radius:12px;
  text-decoration:none;
  color:var(--text);
  min-width:0;
}
.song img,.placeholder {
  width:76px;
  height:76px;
  flex:0 0 76px;
  object-fit:cover;
  border-radius:9px;
}
.placeholder {
  display:grid;
  place-items:center;
  background:#251d12;
  color:var(--gold);
  font-size:30px;
}
.song-info {flex:1;min-width:0}
.song-info h3 {margin:0 0 5px;font-size:16px;overflow-wrap:anywhere}
.song-info p {margin:0;color:var(--muted);font-size:13px}
.arrow {color:var(--gold);font-size:28px}
.back {
  display:block;
  margin-top:30px;
  text-align:center;
  color:var(--light);
  text-decoration:none;
}
footer {
  padding:25px;
  text-align:center;
  color:var(--muted);
  border-top:1px solid var(--line);
  font-size:13px;
}
@media(max-width:520px) {
  main {margin:25px auto}
  .profile {padding:28px 15px}
}
</style>
</head>
<body>
<header>
  <a class="brand" href="/">DEE ZAMBIA MUSIC PROMOS</a>
</header>
<main>
  <section class="profile">
    <div class="avatar">♫</div>
    <div class="eyebrow">ARTIST PROFILE</div>
    <h1>${escapeHtml(artist)}</h1>
    <p class="subtitle">${tracks.length} ${tracks.length === 1 ? "release" : "releases"} on Dee Zambia Music Promos</p>
  </section>
  <h2 class="heading">Music by ${escapeHtml(artist)}</h2>
  <section class="song-list">
    ${songsHtml}
  </section>
  <a class="back" href="/">← Back to Dee Zambia Music Promos</a>
</main>
<footer>© ${new Date().getFullYear()} Dee Zambia Music Promos. All rights reserved.</footer>
</body>
</html>`, {
      headers: {
        "Content-Type": "text/html; charset=UTF-8",
        "Cache-Control": "public, max-age=300"
      }
    });

  } catch (error) {
    console.error("Artist page error:", error);
    return new Response("Unable to load artist profile.", {
      status: 500
    });
  }
}
