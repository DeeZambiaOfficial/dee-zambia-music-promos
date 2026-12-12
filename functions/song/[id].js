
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
    const pageUrl = `${origin}/song/${id}`;

    const audioUrl = `${origin}/api/stream?key=${encodeURIComponent(key)}`;
    const downloadName = (details.artist || "Dee Zambia Music") + " - " + (details.title || "Untitled song");

const downloadUrl = `${origin}/api/stream?key=${encodeURIComponent(key)}&download=1&filename=${encodeURIComponent(downloadName)}`;
    const coverUrl = details.coverKey
      ? `${origin}/api/stream?key=${encodeURIComponent(details.coverKey)}`
      : "";

    const description = bio || `Listen to ${title} by ${artist} on Dee Zambia Music Promos.`;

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

<style>
:root {
  --bg: #080808;
  --panel: #141414;
  --gold: #B58A45;
  --gold-light: #C49A59;
  --text: #f5f3ef;
  --muted: #aaa49a;
  --line: rgba(181,138,69,.25);
}

* {
  box-sizing: border-box;
}

body {
  margin: 0;
  padding: 0;
  background: var(--bg);
  color: var(--text);
  font-family: Arial, sans-serif;
  line-height: 1.6;
}

.topbar {
  padding: 20px 6%;
  border-bottom: 1px solid var(--line);
  background: #0d0d0d;
}

.brand {
  color: var(--gold-light);
  font-size: 19px;
  font-weight: 800;
  text-decoration: none;
  letter-spacing: .5px;
}

.container {
  width: min(100% - 32px, 760px);
  margin: 45px auto;
}

.song-card {
  background: var(--panel);
  border: 1px solid var(--line);
  border-radius: 18px;
  padding: 28px;
  box-shadow: 0 18px 50px rgba(0,0,0,.35);
}

.artwork {
  width: 100%;
  max-width: 430px;
  aspect-ratio: 1 / 1;
  object-fit: cover;
  display: block;
  margin: 0 auto 30px;
  border-radius: 13px;
  border: 1px solid var(--line);
}

.song-info {
  text-align: center;
  padding-bottom: 24px;
  border-bottom: 1px solid var(--line);
}

.song-info h1 {
  font-size: clamp(25px, 5vw, 36px);
  line-height: 1.2;
  margin: 0 0 10px;
}

.artist {
  color: var(--gold-light);
  font-size: 17px;
  margin: 0;
}

.section {
  margin-top: 25px;
  padding: 22px;
  background: #0d0d0d;
  border: 1px solid var(--line);
  border-radius: 12px;
}

.section h2 {
  font-size: 17px;
  margin: 0 0 12px;
  color: var(--gold-light);
}

.description {
  color: var(--muted);
  white-space: pre-wrap;
  margin: 0;
}

audio {
  width: 100%;
  margin-top: 8px;
}

.actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14px;
  margin-top: 25px;
}

.action-btn {
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 52px;
  padding: 12px;
  border-radius: 9px;
  font-size: 15px;
  font-weight: 700;
  text-decoration: none;
  cursor: pointer;
  transition: .25s;
}

.download-btn {
  background: var(--gold);
  color: #080808;
  border: 1px solid var(--gold);
}

.share-btn {
  background: transparent;
  color: var(--gold-light);
  border: 1px solid var(--gold);
}

.action-btn:hover {
  transform: translateY(-2px);
  background: var(--gold-light);
  color: #080808;
}

.back-link {
  display: block;
  text-align: center;
  color: var(--muted);
  margin-top: 28px;
  text-decoration: none;
}

.back-link:hover {
  color: var(--gold-light);
}

footer {
  text-align: center;
  padding: 25px 15px;
  color: var(--muted);
  font-size: 13px;
  border-top: 1px solid var(--line);
}

@media (max-width: 520px) {
  .container {
    margin: 25px auto;
  }

  .song-card {
    padding: 17px;
  }

  .section {
    padding: 17px;
  }

  .actions {
    grid-template-columns: 1fr;
  }
}
</style>
</head>

<body>

<header class="topbar">
  <a class="brand" href="/">DEE ZAMBIA MUSIC PROMOS</a>
</header>

<main class="container">
  <article class="song-card">

    ${coverUrl ? `<img class="artwork" src="${coverUrl}" alt="${title} cover artwork">` : ""}

    <section class="song-info">
      <h1>${title}</h1>
      <p class="artist">${artist}</p>
      <p id="playCount" style="color:#C49A59;font-size:14px;margin-top:8px;">
  Loading plays...
</p>
    </section>

    <section class="section">
      <h2>About This Song</h2>
      <p class="description">${bio || "Enjoy this release on Dee Zambia Music Promos."}</p>
    </section>

    <section class="section">
      <h2>Listen to the Song</h2>
      <audio controls preload="none" src="${audioUrl}"></audio>
    </section>

    <div class="actions">
      <a class="action-btn download-btn" href="${downloadUrl}">
        Download Song
      </a>

      <button class="action-btn share-btn" id="shareButton" type="button">
        Share Song
      </button>
    </div>

    <a class="back-link" href="/">
      ← Back to Dee Zambia Music Promos
    </a>

  </article>
</main>

<footer>
  © ${new Date().getFullYear()} Dee Zambia Music Promos. All rights reserved.
</footer>

<script>


const songId = ${JSON.stringify(id)};
const audioPlayer = document.querySelector("audio");
const playCountDisplay = document.getElementById("playCount");

function showPlayCount(count) {
  if (playCountDisplay) {
    playCountDisplay.textContent =
      count + (count === 1 ? " play" : " plays");
  }
}

// Load existing play count
async function loadPlayCount() {
  try {
    const response = await fetch(
      "/api/plays/" + encodeURIComponent(songId)
    );

    if (!response.ok) throw new Error("Could not load plays.");

    const data = await response.json();
    showPlayCount(data.plays);
  } catch (error) {
    playCountDisplay.textContent = "Plays unavailable";
  }
}

loadPlayCount();

// Record a new play when audio starts
let playCounted = false;

if (audioPlayer) {
  audioPlayer.addEventListener("playing", async () => {
    if (playCounted) return;

    playCounted = true;

    try {
      const response = await fetch(
        "/api/plays/" + encodeURIComponent(songId),
        { method: "POST" }
      );

      if (!response.ok) throw new Error("Could not record play.");

      const data = await response.json();
      showPlayCount(data.plays);

    } catch (error) {
      console.error("Play count error:", error);
      playCounted = false;
    }
  });
}
;
const audioPlayer = document.querySelector("audio");
let playCounted = false;

if (audioPlayer) {
  audioPlayer.addEventListener("playing", async () => {
    if (playCounted) return;

    playCounted = true;

    try {
      const response = await fetch(
        "/api/plays/" + encodeURIComponent(songId),
        { method: "POST" }
      );

      if (!response.ok) {
        console.error("Play count could not be saved.");
        playCounted = false;
      }
    } catch (error) {
      console.error("Play count error:", error);
      playCounted = false;
    }
  });
}

document.getElementById("shareButton").addEventListener("click", async () => {
  const shareData = {
    title: ${JSON.stringify(details.title || "Untitled song")},
    text: "Listen to ${artist} on Dee Zambia Music Promos.",
    url: ${JSON.stringify(pageUrl)}
  };

  try {
    if (navigator.share) {
      await navigator.share(shareData);
    } else if (navigator.clipboard) {
      await navigator.clipboard.writeText(shareData.url);
      alert("Song link copied!");
    } else {
      window.prompt("Copy this song link:", shareData.url);
    }
  } catch (error) {
    if (error.name !== "AbortError") {
      window.prompt("Copy this song link:", shareData.url);
    }
  }
});
</script>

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
