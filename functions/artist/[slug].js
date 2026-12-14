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
        headers: {
          "Content-Type": "text/plain; charset=UTF-8"
        }
      });
    }

    const artist = tracks[0].artist;
    const bio = tracks.find(track => track.bio)?.bio || "";

    const pageUrl =
      `${SITE_URL}/artist/${encodeURIComponent(requestedSlug)}`;

    const description =
      `Discover songs by ${artist} on Dee Zambia Music Promos. Stream and download music.`;

    const songsHtml = tracks.map(track => `
      <a class="artist-song" href="/song/${encodeURIComponent(track.id)}">
        ${track.cover
          ? `<img class="artist-song-cover" src="${escapeHtml(track.cover)}" alt="${escapeHtml(track.title)} cover" loading="lazy">`
          : `<div class="artist-song-placeholder">♫</div>`}

        <div class="artist-song-info">
          <h3>${escapeHtml(track.title)}</h3>
          <p>${escapeHtml(track.artist)}</p>
        </div>

        <span class="artist-song-arrow">›</span>
      </a>
    `).join("");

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
  <meta name="theme-color" content="#080808">

  <title>${escapeHtml(artist)} | Dee Zambia Music Promos</title>
  <meta name="description" content="${escapeHtml(description)}">

  <link rel="canonical" href="${escapeHtml(pageUrl)}">

  <meta property="og:type" content="profile">
  <meta property="og:title" content="${escapeHtml(artist)} | Dee Zambia Music Promos">
  <meta property="og:description" content="${escapeHtml(description)}">
  <meta property="og:url" content="${escapeHtml(pageUrl)}">

  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>

  <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Space+Grotesk:wght@500;600;700&display=swap" rel="stylesheet">

  <link rel="stylesheet" href="/styles.css?v=4">

  <link rel="icon" href="/favicon.ico" sizes="any">
  <link rel="icon" href="/dee-zambia-icon.png?v=4" type="image/png">

  <script type="application/ld+json">${JSON.stringify(structuredData).replace(/</g, "\\u003c")}</script>

  <style>
    .artist-page {
      width: min(100% - 32px, 1100px);
      margin: 35px auto 60px;
    }

    .artist-profile {
      position: relative;
      padding: 42px 22px;
      text-align: center;
      background: linear-gradient(145deg, #19150f, #101010);
      border: 1px solid var(--line);
      border-radius: 18px;
      margin-bottom: 42px;
      overflow-wrap: anywhere;
    }

    .artist-avatar {
      width: 105px;
      height: 105px;
      margin: 0 auto 18px;
      display: grid;
      place-items: center;
      border-radius: 50%;
      background: #251d12;
      border: 2px solid var(--gold);
      color: var(--gold-light);
      font-size: 42px;
      font-family: "Space Grotesk", sans-serif;
    }

    .artist-eyebrow {
      color: var(--gold);
      font-size: 11px;
      letter-spacing: 3px;
      font-weight: 700;
    }

    .artist-profile h1 {
      font-family: "Space Grotesk", sans-serif;
      font-size: clamp(26px, 6vw, 42px);
      margin: 12px 0;
      overflow-wrap: anywhere;
    }

    .artist-count {
      color: var(--muted);
      margin: 0;
      font-size: 14px;
    }

    .artist-bio {
      max-width: 650px;
      margin: 18px auto 0;
      color: var(--muted);
      font-size: 14px;
      line-height: 1.8;
      overflow-wrap: anywhere;
    }

    .artist-music-heading {
      margin-bottom: 22px;
    }

    .artist-music-heading h2 {
      font-family: "Space Grotesk", sans-serif;
      font-size: 28px;
      color: var(--text);
      margin: 5px 0;
    }

    .artist-music-heading h2 em {
      color: var(--gold-light);
    }

    .artist-song-list {
      display: grid;
      gap: 12px;
    }

    .artist-song {
      display: flex;
      align-items: center;
      gap: 15px;
      padding: 13px;
      background: var(--panel);
      border: 1px solid var(--line);
      border-radius: 12px;
      text-decoration: none;
      color: var(--text);
      min-width: 0;
      transition: border-color .2s, transform .2s;
    }

    .artist-song:hover {
      border-color: var(--gold);
      transform: translateY(-2px);
    }

    .artist-song-cover,
    .artist-song-placeholder {
      width: 76px;
      height: 76px;
      flex: 0 0 76px;
      object-fit: cover;
      border-radius: 9px;
    }

    .artist-song-placeholder {
      display: grid;
      place-items: center;
      background: #251d12;
      color: var(--gold);
      font-size: 30px;
    }

    .artist-song-info {
      flex: 1;
      min-width: 0;
    }

    .artist-song-info h3 {
      margin: 0 0 5px;
      font-size: 16px;
      overflow-wrap: anywhere;
    }

    .artist-song-info p {
      margin: 0;
      color: var(--muted);
      font-size: 13px;
    }

    .artist-song-arrow {
      color: var(--gold-light);
      font-size: 28px;
    }

    .artist-back {
      display: inline-block;
      margin-top: 30px;
      color: var(--gold-light);
      text-decoration: none;
    }

    @media(max-width:520px) {
      .artist-page {
        margin: 25px auto 45px;
      }

      .artist-profile {
        padding: 30px 15px;
      }

      .artist-song {
        gap: 10px;
        padding: 10px;
      }

      .artist-song-cover,
      .artist-song-placeholder {
        width: 64px;
        height: 64px;
        flex-basis: 64px;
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
      <a href="/">Home</a>
      <a href="/#discover">Discover</a>
      <a href="/#about">About</a>
      <a href="/#trending">Trending</a>
      <a href="/#latest">Latest music</a>
    </nav>

    <a class="submit-link" href="/#contact">Submit music <span>↗</span></a>
  </header>

  <div class="music-toolbar">
    <label class="search">
      <span>⌕</span>
      <input
        id="artistSearch"
        type="search"
        placeholder="Search this artist's songs..."
        aria-label="Search this artist's songs"
      >
    </label>
    <span class="demo-label">ARTIST MUSIC</span>
  </div>

  <main class="artist-page">

    <section class="artist-profile">
      <div class="artist-avatar">♫</div>

      <div class="artist-eyebrow">ARTIST PROFILE</div>

      <h1>${escapeHtml(artist)}</h1>

      <p class="artist-count">
        ${tracks.length} ${tracks.length === 1 ? "release" : "releases"} on Dee Zambia Music Promos
      </p>

      ${bio ? `<p class="artist-bio">${escapeHtml(bio)}</p>` : ""}
    </section>

    <section>
      <div class="artist-music-heading">
        <div class="artist-eyebrow">ARTIST COLLECTION</div>
        <h2>Music by <em>${escapeHtml(artist)}</em></h2>
      </div>

      <div class="artist-song-list" id="artistSongList">
        ${songsHtml}
      </div>

      <p id="artistNoResults" style="display:none;color:var(--muted);text-align:center;padding:20px;">
        No songs match your search.
      </p>
    </section>

    <a class="artist-back" href="/">← Back to Dee Zambia Music Promos</a>

  </main>

  <footer>
    <a class="brand footer-brand" href="/">
      <span class="brand-mark">DZ<span>♪</span></span>
      <span class="brand-name">DEE ZAMBIA <small>MUSIC PROMOS</small></span>
    </a>

    <p>Promoting the sound. Celebrating the culture.</p>

    <span class="copyright">
      © ${new Date().getFullYear()} Dee Zambia Music Promos
    </span>
  </footer>

  <script>
    const menuToggle = document.querySelector(".menu-toggle");
    const siteNav = document.getElementById("siteNav");

    if (menuToggle && siteNav) {
      menuToggle.addEventListener("click", () => {
        const isOpen = siteNav.classList.toggle("open");

        menuToggle.setAttribute("aria-expanded", isOpen);
        menuToggle.setAttribute(
          "aria-label",
          isOpen ? "Close navigation menu" : "Open navigation menu"
        );
      });

      siteNav.addEventListener("click", event => {
        if (event.target.closest("a")) {
          siteNav.classList.remove("open");
          menuToggle.setAttribute("aria-expanded", "false");
          menuToggle.setAttribute("aria-label", "Open navigation menu");
        }
      });

      document.addEventListener("keydown", event => {
        if (event.key === "Escape") {
          siteNav.classList.remove("open");
          menuToggle.setAttribute("aria-expanded", "false");
          menuToggle.setAttribute("aria-label", "Open navigation menu");
        }
      });
    }

    const artistSearch = document.getElementById("artistSearch");
    const artistSongList = document.getElementById("artistSongList");
    const artistNoResults = document.getElementById("artistNoResults");

    if (artistSearch && artistSongList) {
      artistSearch.addEventListener("input", () => {
        const query = artistSearch.value.trim().toLowerCase();
        const songs = artistSongList.querySelectorAll(".artist-song");
        let visible = 0;

        songs.forEach(song => {
          const matches = song.textContent.toLowerCase().includes(query);
          song.style.display = matches ? "flex" : "none";
          if (matches) visible++;
        });

        artistNoResults.style.display = visible ? "none" : "block";
      });
    }
  </script>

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
