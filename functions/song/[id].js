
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

    const audioUrl = `${origin}/api/stream?key=${encodeURIComponent(key)}&filename=${encodeURIComponent((details.artist || "Dee Zambia Music") + " - " + (details.title || "Untitled song"))}`;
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
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Space+Grotesk:wght@500;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/styles.css?v=4">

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
  font-family: 'DM Sans', sans-serif;
  line-height: 1.6;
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

<div style="width:100%;max-width:1100px;margin:20px auto;padding:0 12px;box-sizing:border-box;text-align:center;">
  <a href="/" aria-label="Dee Zambia Music Promos home">
    <img
      src="/dee-zambia-banner.png"
      alt="Dee Zambia Music Promos"
      style="display:block;width:100%;height:auto;max-height:420px;object-fit:contain;border-radius:14px;"
    >
  </a>
</div>

<header class="topbar">
  <a class="brand" href="/" aria-label="Dee Zambia Music Promos home">
    <span class="brand-mark">DZ<span>♪</span></span>
    <span class="brand-name">DEE ZAMBIA <small>MUSIC PROMOS</small></span>
  </a>

  <button class="menu-toggle" type="button"
    aria-label="Open navigation menu"
    aria-expanded="false"
    aria-controls="siteNav">
    <span></span>
    <span></span>
    <span></span>
  </button>

  <nav class="nav" id="siteNav">
    <a href="/#home">Home</a>
    <a href="/#discover">Discover</a>
    <a href="/#about">About</a>
    <a href="/#trending">Trending</a>
    <a href="/#latest">Latest music</a>
  </nav>

  <a class="submit-link" href="/#contact">Submit music <span>↗</span></a>
</header>

<main class="container">
  <article class="song-card">

    ${coverUrl ? `<img class="artwork" src="${coverUrl}" alt="${title} cover artwork">` : ""}

    <section class="song-info">
      <h1>${title}</h1>
      <p class="artist">${artist}</p>
      <p id="viewCount" style="color:#C49A59;font-size:14px;margin-top:8px;">
  Loading views...
</p>
    </section>

    <section class="section">
      <h2>About This Song</h2>
      <p class="description">${bio || "Enjoy this release on Dee Zambia Music Promos."}</p>
    </section>

    <section class="section">
      <h2>Listen to the Song</h2>
      <audio id="songAudio" controls preload="none" src="${audioUrl}"></audio>
    </section>

    <div class="actions">
      <a class="action-btn download-btn" href="${downloadUrl}">
        Download Song
      </a>

      <button class="action-btn share-btn" id="shareButton" type="button">
        Share Song
      </button>
    </div>


  </article>
</main>

<footer>
  © ${new Date().getFullYear()} Dee Zambia Music Promos. All rights reserved.
</footer>

<script>



const songId = ${JSON.stringify(id)};
const viewCountDisplay = document.getElementById("viewCount");


const songAudio = document.getElementById("songAudio");
let viewRequestSent = false;

// Load the existing play count without increasing it.
async function loadSongViews() {
  try {
    const response = await fetch(
      "/api/plays/" + encodeURIComponent(songId),
      {
        credentials: "same-origin",
        cache: "no-store"
      }
    );

    if (!response.ok) throw new Error("Could not load views.");

    const data = await response.json();

    viewCountDisplay.textContent =
      data.views + (data.views === 1 ? " view" : " views");

  } catch (error) {
    console.error("View count error:", error);
    viewCountDisplay.textContent = "Views unavailable";
  }
}

loadSongViews();

// Record a play when playback starts.
songAudio.addEventListener("play", async () => {
  if (viewRequestSent) return;

  viewRequestSent = true;

  try {
    const response = await fetch(
      "/api/plays/" + encodeURIComponent(songId),
      {
        method: "POST",
        credentials: "same-origin"
      }
    );

    if (!response.ok) {
      throw new Error("Could not record view.");
    }

    const data = await response.json();

    viewCountDisplay.textContent =
      data.views + (data.views === 1 ? " view" : " views");

  } catch (error) {
    console.error("View count error:", error);
    viewRequestSent = false;
  }
});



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
const menuToggle = document.querySelector(".menu-toggle");
const siteNav = document.getElementById("siteNav");

if (menuToggle && siteNav) {
  menuToggle.addEventListener("click", () => {
    const isOpen = siteNav.classList.toggle("open");
    menuToggle.setAttribute("aria-expanded", String(isOpen));
  });

  siteNav.querySelectorAll("a").forEach(link => {
    link.addEventListener("click", () => {
      siteNav.classList.remove("open");
      menuToggle.setAttribute("aria-expanded", "false");
    });
  });
}
</script>

</body>
</html>`, {
      headers: {
        "Content-Type": "text/html; charset=UTF-8",
        "Cache-Control": "public, max-age=60"
      }
    });

  } catch (error) {
    return new Response("Unable to load song.", { status: 500 });
  }
}
