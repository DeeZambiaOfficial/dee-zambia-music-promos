
export async function onRequestGet({ params, env, request }) {
  try {
    const id = params.id;

    if (!id || !/^[a-f0-9-]+$/i.test(id)) {
      return new Response("Song not found.", { status: 404 });
    }

    let object = null;
    let key = "";

    for (const extension of ["mp3", "wav"]) {
      key = id + "." + extension;
      object = await env.MUSIC_BUCKET.get(key);
      if (object) break;
    }

    if (!object) {
      return new Response("Song not found.", { status: 404 });
    }

    const metadata = await env.MUSIC_BUCKET.get(key + ".json");
    let details = {};

    if (metadata) {
      try {
        details = JSON.parse(await metadata.text());
      } catch (error) {
        console.error("Song metadata error:", error);
      }
    }

    const escapeHtml = value =>
      String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
      })[char]);

    const safeJson = value =>
      JSON.stringify(value).replace(/</g, "\\u003c");

    const rawTitle = details.title || "Untitled song";
    const rawArtist = details.artist || "Dee Zambia Music";
    const rawBio = details.bio || "";

    const rawTags = Array.isArray(details.tags)
      ? [...new Set(
          details.tags
            .filter(tag => typeof tag === "string")
            .map(tag => tag.trim())
            .filter(tag => tag.length > 0 && tag.length <= 40)
            .map(tag => tag.toLowerCase())
        )].slice(0, 30)
      : [];

    const title = escapeHtml(rawTitle);
    const artist = escapeHtml(rawArtist);
    const bio = escapeHtml(rawBio);

    const tagsHtml = rawTags.map(tag =>
      '<button type="button" class="song-tag" data-song-tag="' +
      escapeHtml(tag) + '">' +
      escapeHtml(tag) +
      '</button>'
    ).join("");

    const tagsSection = rawTags.length
      ? `
        <section class="tags-section">
          <h2>TAGS</h2>
          <div class="song-tags" id="songTags">
            ${tagsHtml}
          </div>
          <p class="tag-empty">Tap a tag to discover similar music.</p>
        </section>
      `
      : "";

    const origin = "https://deezambiamusicpromos.com";
    const pageUrl = origin + "/song/" + encodeURIComponent(id);
    const downloadName = rawArtist + " - " + rawTitle;

    const audioUrl =
      origin + "/api/stream?key=" + encodeURIComponent(key) +
      "&filename=" + encodeURIComponent(downloadName);

    const downloadUrl =
      origin + "/api/stream?key=" + encodeURIComponent(key) +
      "&download=1&filename=" + encodeURIComponent(downloadName);

    const coverUrl = details.coverKey
      ? origin + "/api/stream?key=" + encodeURIComponent(details.coverKey)
      : "";

    const description =
      rawBio ||
      "Listen to " + rawTitle + " by " + rawArtist +
      " on Dee Zambia Music Promos.";

    const structuredData = {
      "@context": "https://schema.org",
      "@type": "MusicRecording",
      name: rawTitle,
      byArtist: {
        "@type": "MusicGroup",
        name: rawArtist
      },
      description,
      url: pageUrl,
      audio: {
        "@type": "AudioObject",
        contentUrl: audioUrl,
        encodingFormat: key.endsWith(".wav")
          ? "audio/wav"
          : "audio/mpeg"
      },
      ...(coverUrl ? { image: coverUrl } : {})
    };

    const structuredDataScript = safeJson(structuredData);

    return new Response(String.raw`<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#080808">

<title>${artist} - ${title} | Dee Zambia Music Promos</title>
<meta name="description" content="${escapeHtml(description)}">
<link rel="canonical" href="${escapeHtml(pageUrl)}">

<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&family=Space+Grotesk:wght@500;600;700&display=swap" rel="stylesheet">
<link rel="icon" href="/favicon.ico">

<meta property="og:type" content="music.song">
<meta property="og:site_name" content="Dee Zambia Music Promos">
<meta property="og:title" content="${artist} - ${title} mp3">
<meta property="og:description" content="Listen and download on Dee Zambia Music Promos.">
<meta property="og:url" content="${escapeHtml(pageUrl)}">

${coverUrl
  ? '<meta property="og:image" content="' + escapeHtml(coverUrl) + '">' +
    '<meta property="og:image:secure_url" content="' + escapeHtml(coverUrl) + '">' +
    '<meta property="og:image:alt" content="' + artist + ' - ' + title + '">' +
    '<meta property="og:image:type" content="image/jpeg">'
  : ""}

<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${artist} - ${title} mp3">
<meta name="twitter:description" content="Listen and download on Dee Zambia Music Promos.">
${coverUrl
  ? '<meta name="twitter:image" content="' + escapeHtml(coverUrl) + '">'
  : ""}

<script type="application/ld+json">${structuredDataScript}</script>

<style>
:root {
  --bg:#080808;
  --panel:#121212;
  --panel-light:#191714;
  --gold:#B58A45;
  --gold-light:#C49A59;
  --text:#f5f3ef;
  --muted:#aaa49a;
  --line:rgba(181,138,69,.22);
}

* { box-sizing:border-box; }

html {
  scroll-behavior:smooth;
  scroll-padding-top:85px;
}

body {
  margin:0;
  background:var(--bg);
  color:var(--text);
  font-family:'DM Sans',sans-serif;
  line-height:1.65;
}

a { color:inherit; }
button,input { font:inherit; }

.site-banner {
  width:min(100% - 28px,1100px);
  margin:12px auto;
}

.site-banner img {
  display:block;
  width:100%;
  max-height:230px;
  object-fit:contain;
  border-radius:12px;
}

.topbar {
  position:sticky;
  top:0;
  z-index:100;
  display:flex;
  align-items:center;
  justify-content:space-between;
  gap:20px;
  padding:15px max(20px,calc((100% - 1100px)/2));
  background:rgba(8,8,8,.97);
  border-top:1px solid var(--line);
  border-bottom:1px solid var(--line);
}

.brand {
  display:flex;
  align-items:center;
  gap:10px;
  text-decoration:none;
  flex-shrink:0;
}

.brand-mark {
  width:42px;
  height:42px;
  display:grid;
  place-items:center;
  border:1px solid var(--gold);
  border-radius:9px;
  color:var(--gold-light);
  font-family:'Space Grotesk',sans-serif;
  font-weight:700;
  font-size:18px;
}

.brand-logo {
  display:block;
  width:32px;
  height:32px;
  flex:0 0 32px;
  object-fit:contain;
  background:#fff;
  border-radius:6px;
}

.brand-mark span { color:white; }

.brand-name {
  font-family:'Space Grotesk',sans-serif;
  font-size:13px;
  font-weight:700;
  line-height:1.25;
  letter-spacing:.5px;
}

.brand-name small {
  display:block;
  color:var(--gold-light);
  font-size:9px;
  letter-spacing:2px;
}

.nav {
  display:flex;
  align-items:center;
  gap:22px;
}

.nav a {
  color:var(--muted);
  text-decoration:none;
  font-size:12px;
  font-weight:600;
}

.nav a:hover { color:var(--gold-light); }

.submit-link {
  color:var(--gold-light);
  text-decoration:none;
  font-size:12px;
  font-weight:700;
  white-space:nowrap;
}

.menu-toggle {
  display:none;
  width:42px;
  height:40px;
  background:transparent;
  border:1px solid var(--line);
  border-radius:8px;
  color:var(--gold-light);
  cursor:pointer;
}

.menu-toggle span {
  display:block;
  width:19px;
  height:2px;
  background:var(--gold-light);
  margin:4px auto;
}

.search-area {
  width:min(100% - 36px,1100px);
  margin:25px auto;
}

.search-box {
  display:flex;
  align-items:center;
  gap:12px;
  padding:13px 17px;
  background:var(--panel);
  border:1px solid var(--line);
  border-radius:10px;
}

.search-box span {
  color:var(--gold-light);
  font-size:21px;
}

.search-box input {
  width:100%;
  background:transparent;
  border:0;
  outline:none;
  color:white;
  font-size:14px;
}

.search-box input::placeholder { color:#817b73; }

.container {
  width:min(100% - 36px,1100px);
  margin:35px auto 65px;
}

.breadcrumb {
  display:flex;
  flex-wrap:wrap;
  gap:9px;
  margin-bottom:24px;
  color:var(--muted);
  font-size:12px;
}

.breadcrumb a {
  color:var(--gold-light);
  text-decoration:none;
}

.breadcrumb span { color:#625d55; }

.article-layout {
  display:grid;
  grid-template-columns:minmax(0,1fr) 310px;
  gap:35px;
  align-items:start;
}

.main-article { min-width:0; }

.article-category {
  display:inline-block;
  color:var(--gold-light);
  font-size:10px;
  font-weight:800;
  letter-spacing:2px;
  margin-bottom:12px;
}

.article-title {
  font-family:'Space Grotesk',sans-serif;
  font-size:clamp(29px,5vw,43px);
  line-height:1.18;
  letter-spacing:-.8px;
  overflow-wrap:anywhere;
  margin:0 0 12px;
}

.article-artist {
  margin:0;
  color:var(--gold-light);
  font-size:17px;
  font-weight:600;
}

.article-meta {
  display:flex;
  flex-wrap:wrap;
  gap:16px;
  color:var(--muted);
  font-size:12px;
  margin-top:13px;
}

.article-meta span {
  display:flex;
  align-items:center;
  gap:5px;
}

.gold-line {
  width:55px;
  height:2px;
  background:var(--gold);
  margin:24px 0;
}

.artwork-wrap {
  width:100%;
  max-width:560px;
  margin:0 auto 26px;
  padding:10px;
  background:var(--panel);
  border:1px solid var(--line);
  border-radius:14px;
}

.artwork {
  display:block;
  width:100%;
  aspect-ratio:1/1;
  object-fit:cover;
  border-radius:9px;
  background:var(--panel-light);
}

.artwork-placeholder {
  width:100%;
  aspect-ratio:1;
  display:grid;
  place-items:center;
  background:var(--panel-light);
  color:var(--gold-light);
  font-size:70px;
  border-radius:9px;
}

.player-section {
  padding:23px;
  background:var(--panel);
  border:1px solid var(--line);
  border-radius:12px;
  margin-top:24px;
}

.section-label {
  color:var(--gold-light);
  font-family:'Space Grotesk',sans-serif;
  font-size:15px;
  font-weight:700;
  margin:0 0 16px;
}

audio {
  display:block;
  width:100%;
  height:48px;
}

.actions {
  display:grid;
  grid-template-columns:1fr 1fr;
  gap:13px;
  margin-top:19px;
}

.action-btn {
  display:flex;
  justify-content:center;
  align-items:center;
  gap:9px;
  min-height:54px;
  padding:13px;
  border-radius:8px;
  font-size:14px;
  font-weight:800;
  text-decoration:none;
  cursor:pointer;
  transition:background .2s,color .2s,border-color .2s;
}

.download-btn {
  color:#090909;
  background:var(--gold);
  border:1px solid var(--gold);
}

.download-btn:hover { background:var(--gold-light); }

.share-btn {
  color:var(--gold-light);
  background:transparent;
  border:1px solid var(--gold);
}

.share-btn:hover {
  color:#080808;
  background:var(--gold-light);
}

.tags-section {
  margin-top:20px;
  padding:20px;
  background:var(--panel);
  border:1px solid var(--line);
  border-radius:12px;
}

.tags-section h2 {
  margin:0 0 14px;
  font-family:'Space Grotesk',sans-serif;
  font-size:17px;
}

.song-tags {
  display:flex;
  flex-wrap:wrap;
  gap:9px;
}

.song-tag {
  display:inline-flex;
  align-items:center;
  max-width:100%;
  padding:7px 12px;
  border:1px solid #555;
  border-radius:6px;
  background:#151515;
  color:#f5f3ef;
  font-size:12px;
  cursor:pointer;
  overflow-wrap:anywhere;
  transition:.2s ease;
}

.song-tag:hover,
.song-tag.active {
  border-color:var(--gold-light);
  background:#292117;
  color:var(--gold-light);
}

.tag-empty {
  color:var(--muted);
  font-size:12px;
}

.description-section {
  margin-top:28px;
  padding:24px;
  background:var(--panel);
  border:1px solid var(--line);
  border-radius:12px;
}

.description-section h2 {
  margin:0 0 13px;
  font-family:'Space Grotesk',sans-serif;
  font-size:19px;
}

.description-section p {
  color:var(--muted);
  font-size:14px;
  line-height:1.9;
  white-space:pre-wrap;
  overflow-wrap:anywhere;
  margin:0;
}

.sidebar {
  position:sticky;
  top:95px;
  min-width:0;
}

.sidebar-section {
  padding:20px;
  margin-bottom:20px;
  background:var(--panel);
  border:1px solid var(--line);
  border-radius:12px;
}

.sidebar-heading {
  display:flex;
  align-items:center;
  justify-content:space-between;
  gap:10px;
  padding-bottom:14px;
  border-bottom:1px solid var(--line);
  margin-bottom:14px;
}

.sidebar-heading h2 {
  margin:0;
  font-family:'Space Grotesk',sans-serif;
  font-size:16px;
}

.sidebar-heading span {
  color:var(--gold-light);
  font-size:10px;
  letter-spacing:1px;
}

.song-list {
  display:flex;
  flex-direction:column;
  gap:14px;
}

.mini-song {
  display:flex;
  align-items:center;
  gap:11px;
  min-width:0;
  text-decoration:none;
}

.mini-cover {
  width:65px;
  height:65px;
  flex:0 0 65px;
  object-fit:cover;
  border-radius:7px;
  background:var(--panel-light);
}

.mini-placeholder {
  display:grid;
  place-items:center;
  color:var(--gold-light);
  font-size:24px;
}

.mini-info {
  min-width:0;
  flex:1;
}

.mini-info h3 {
  color:var(--text);
  font-size:12px;
  line-height:1.4;
  margin:0 0 5px;
  overflow-wrap:anywhere;
}

.mini-info p {
  color:var(--muted);
  font-size:11px;
  margin:0;
}

.mini-song:hover h3 { color:var(--gold-light); }

.article-bottom {
  margin-top:40px;
  padding-top:30px;
  border-top:1px solid var(--line);
}

.article-bottom h2 {
  font-family:'Space Grotesk',sans-serif;
  font-size:23px;
  margin:0 0 20px;
}

.related-grid {
  display:grid;
  grid-template-columns:repeat(3,minmax(0,1fr));
  gap:16px;
}

.related-card {
  display:block;
  min-width:0;
  padding:11px;
  background:var(--panel);
  border:1px solid var(--line);
  border-radius:10px;
  text-decoration:none;
  transition:border-color .2s;
}

.related-card:hover { border-color:var(--gold); }

.related-cover {
  display:block;
  width:100%;
  aspect-ratio:1;
  object-fit:cover;
  border-radius:7px;
  background:var(--panel-light);
  margin-bottom:11px;
}

.related-card h3 {
  font-size:13px;
  line-height:1.45;
  margin:0 0 5px;
  overflow-wrap:anywhere;
}

.related-card p {
  color:var(--muted);
  font-size:11px;
  margin:0;
}

.search-results {
  display:none;
  margin-top:12px;
  padding:15px;
  background:var(--panel);
  border:1px solid var(--line);
  border-radius:10px;
}

.search-results.active { display:block; }

.search-results a {
  display:block;
  padding:10px 0;
  border-bottom:1px solid var(--line);
  color:var(--text);
  font-size:13px;
  text-decoration:none;
}

.search-results a:last-child { border-bottom:0; }
.search-results a:hover { color:var(--gold-light); }

.empty-message {
  color:var(--muted);
  font-size:12px;
}

footer {
  padding:35px 20px;
  text-align:center;
  border-top:1px solid var(--line);
  color:var(--muted);
  font-size:12px;
}

.footer-brand {
  justify-content:center;
  margin-bottom:15px;
}

.footer-note { margin:8px 0; }
footer a { color:var(--gold-light); text-decoration:none; }

#dzShareOverlay {
  position:fixed;
  inset:0;
  z-index:999999;
  display:flex;
  align-items:flex-end;
  justify-content:center;
  background:rgba(0,0,0,.78);
  padding:15px;
}

#dzSharePanel {
  width:100%;
  max-width:430px;
  padding:25px 20px;
  background:#141414;
  border:1px solid rgba(181,138,69,.4);
  border-radius:18px;
  color:#fff;
  box-shadow:0 10px 50px rgba(0,0,0,.6);
}

#dzSharePanel h2 {
  margin:0 0 5px;
  font-size:20px;
  font-family:'Space Grotesk',sans-serif;
}

#dzSharePanel p {
  color:#aaa49a;
  font-size:12px;
  margin:0 0 18px;
  overflow-wrap:anywhere;
}

.dz-share-grid {
  display:grid;
  grid-template-columns:repeat(3,1fr);
  gap:12px;
}

.dz-share-option {
  display:flex;
  flex-direction:column;
  align-items:center;
  justify-content:center;
  gap:9px;
  min-height:85px;
  padding:12px 5px;
  border:1px solid rgba(181,138,69,.25);
  border-radius:11px;
  background:#1d1d1d;
  color:white;
  text-decoration:none;
  font-size:11px;
  font-weight:700;
  cursor:pointer;
}

.dz-share-icon { font-size:27px; }
.dz-share-option:active { background:#342719; }

#dzShareClose {
  display:block;
  width:100%;
  margin-top:18px;
  padding:13px;
  border:1px solid #66502f;
  border-radius:9px;
  background:transparent;
  color:#c49a59;
  font-weight:700;
  cursor:pointer;
}

#dzShareStatus {
  margin-top:15px!important;
  text-align:center;
  min-height:20px;
}

@media(min-width:600px) {
  #dzShareOverlay { align-items:center; }
}

@media(max-width:850px) {
  .article-layout {
    grid-template-columns:minmax(0,1fr) 270px;
    gap:20px;
  }

  .nav { gap:12px; }
  .nav a { font-size:11px; }
}

@media(max-width:680px) {
  .topbar { padding:11px 17px; }

  .menu-toggle { display:block; }

  .nav {
    display:none;
    position:absolute;
    top:100%;
    left:0;
    right:0;
    flex-direction:column;
    align-items:stretch;
    gap:0;
    padding:8px 18px;
    background:#101010;
    border-bottom:1px solid var(--line);
  }

  .nav.open { display:flex; }

  .nav a {
    padding:13px 5px;
    border-bottom:1px solid var(--line);
    font-size:13px;
  }

  .submit-link { display:none; }

  .article-layout {
    display:flex;
    flex-direction:column;
  }

  .main-article,
  .sidebar { width:100%; }

  .sidebar {
    position:static;
    margin-top:25px;
  }

  .container { margin-top:22px; }

  .article-title { font-size:clamp(27px,8vw,36px); }

  .artwork-wrap { max-width:440px; }

  .related-grid {
    grid-template-columns:repeat(2,minmax(0,1fr));
  }

  .player-section,
  .description-section { padding:18px; }
}

@media(max-width:380px) {
  .actions { grid-template-columns:1fr; }
  .related-grid { gap:10px; }

  .mini-cover {
    width:55px;
    height:55px;
    flex-basis:55px;
  }
}
</style>
</head>

<body>

<div class="site-banner">
  <a href="/" aria-label="Dee Zambia Music Promos home">
    <img src="/dee-zambia-banner.png" alt="Dee Zambia Music Promos">
  </a>
</div>

<header class="topbar">
  <a class="brand" href="/">
    <img class="brand-logo" src="/dee-zambia-logo.png" alt="Dee Zambia Music Promos">
    <span class="brand-name">DEE ZAMBIA<small>MUSIC PROMOS</small></span>
  </a>

  <button class="menu-toggle" type="button"
    aria-label="Open navigation menu"
    aria-expanded="false"
    aria-controls="siteNav">
    <span></span><span></span><span></span>
  </button>

  <nav class="nav" id="siteNav">
    <a href="/">Home</a>
    <a href="/#discover">Discover</a>
    <a href="/#about">About</a>
    <a href="/#trending">Trending</a>
    <a href="/#latest">Latest Music</a>
  </nav>

  <a class="submit-link" href="/#contact">Submit music ↗</a>
</header>

<div class="search-area">
  <label class="search-box">
    <span>⌕</span>
    <input id="musicSearch"
      type="search"
      placeholder="Search songs or artists..."
      aria-label="Search songs or artists">
  </label>

  <div class="search-results" id="searchResults"></div>
</div>

<main class="container">
  <div class="breadcrumb">
    <a href="/">Home</a>
    <span>/</span>
    <a href="/#latest">Latest Music</a>
    <span>/</span>
    <span>${title}</span>
  </div>

  <div class="article-layout">
    <article class="main-article">
      <span class="article-category">MUSIC RELEASE / DEE ZAMBIA MUSIC PROMOS</span>

      <h1 class="article-title">${title}</h1>
      <p class="article-artist">${artist}</p>

      <div class="article-meta">
        <span>♫ Music release</span>
        <span>◉ <span id="viewCount">Loading views...</span></span>
        <span>MP3 / Audio</span>
      </div>

      <div class="gold-line"></div>

      <div class="artwork-wrap">
        ${coverUrl
          ? '<img class="artwork" src="' + escapeHtml(coverUrl) +
            '" alt="' + title + ' cover artwork">'
          : '<div class="artwork-placeholder">♫</div>'
        }
      </div>

      <section class="player-section">
        <h2 class="section-label">Listen to the Song</h2>

        <audio id="songAudio" controls preload="none"
          src="${escapeHtml(audioUrl)}">
          Your browser does not support audio playback.
        </audio>

        <div class="actions">
          <a class="action-btn download-btn"
            href="${escapeHtml(downloadUrl)}">
            ↓ Download Song
          </a>

          <button class="action-btn share-btn"
            id="shareButton"
            type="button">
            ↗ Share Song
          </button>
        </div>
      </section>

      ${tagsSection}

      <section class="description-section">
        <h2>About This Song</h2>
        <p>${bio || "Enjoy this release on Dee Zambia Music Promos. Discover more music, explore new artists and keep up with the latest releases."}</p>
      </section>

      <section class="article-bottom">
        <h2>Related Music</h2>
        <div class="related-grid" id="relatedSongs">
          <p class="empty-message">Discovering related releases...</p>
        </div>
      </section>
    </article>

    <aside class="sidebar">
      <section class="sidebar-section">
        <div class="sidebar-heading">
          <h2>Trending Music</h2>
          <span>POPULAR</span>
        </div>

        <div class="song-list" id="trendingSongs">
          <p class="empty-message">Loading trending music...</p>
        </div>
      </section>

      <section class="sidebar-section">
        <div class="sidebar-heading">
          <h2>Latest Music</h2>
          <span>NEW MUSIC</span>
        </div>

        <div class="song-list" id="latestSongs">
          <p class="empty-message">Loading latest releases...</p>
        </div>
      </section>
    </aside>
  </div>
</main>

<footer>
  <a class="brand footer-brand" href="/">
    <img class="brand-logo" src="/dee-zambia-logo.png" alt="Dee Zambia Music Promos">
    <span class="brand-name">DEE ZAMBIA<small>MUSIC PROMOS</small></span>
  </a>

  <p>Promoting the sound. Celebrating the culture.</p>
  <p class="footer-note">Discover music, support artists and share new sounds.</p>
  <p>© ${new Date().getFullYear()} Dee Zambia Music Promos. All rights reserved.</p>
</footer>

<script>
"use strict";

const songId = ${safeJson(id)};
const currentSongTitle = ${safeJson(rawTitle)};
const currentSongArtist = ${safeJson(rawArtist)};
const pageUrl = ${safeJson(pageUrl)};

const audio = document.getElementById("songAudio");
const viewDisplay = document.getElementById("viewCount");
function getDZVisitId() {
  const cookieName = "dz_visit_id";

  const existing = document.cookie
    .split("; ")
    .find(row => row.startsWith(cookieName + "="));

  if (existing) {
    return decodeURIComponent(
      existing.split("=").slice(1).join("=")
    );
  }

  const visitId = crypto.randomUUID();

  document.cookie =
    cookieName + "=" + encodeURIComponent(visitId) +
    "; path=/; SameSite=Lax; Secure";

  return visitId;
}

let viewRequestSent = false;
let allTracks = [];
let activeTagFilter = "";

const currentSongTags = ${safeJson(rawTags)};


/* =========================================
   PLAY COUNT
========================================= */

async function loadSongViews() {
  try {
    const response = await fetch(
      "/api/plays/" + encodeURIComponent(songId),
      {
        credentials: "same-origin",
        cache: "no-store"
      }
    );

    if (!response.ok) {
      throw new Error("Could not load views.");
    }

    const data = await response.json();
    const views = Number(data.views || 0);

    viewDisplay.textContent =
      views.toLocaleString() +
      (views === 1 ? " view" : " views");

  } catch (error) {
    console.error("View count error:", error);
    viewDisplay.textContent = "Views unavailable";
  }
}

loadSongViews();

audio.addEventListener("play", async function () {
  if (viewRequestSent) return;

  // Prevent duplicate requests while this request is running.
  viewRequestSent = true;

  try {
    const response = await fetch(
      "/api/plays/" + encodeURIComponent(songId),
      {
  method: "POST",
  credentials: "same-origin",
  cache: "no-store",
  headers: {
    "X-DZ-Visit": getDZVisitId()
  }
}
    );

    if (!response.ok) {
      throw new Error("Could not record song view.");
    }

    // Refresh the displayed count after a successful request.
    await loadSongViews();

  } catch (error) {
    console.error("Play count error:", error);

    // Allow another attempt when the listener presses Play again.
    viewRequestSent = false;
  }
});

/* =========================================
   SONG SHARING
========================================= */

const shareButton = document.getElementById("shareButton");

const shareText =
  currentSongArtist + "\n" +
  currentSongTitle + " mp3\n" +
  "Listen and download on Dee Zambia Music Promos:";

const shareData = {
  title: currentSongArtist + " - " + currentSongTitle + " mp3",
  text: shareText,
  url: pageUrl
};

function createShareOption(label, icon, url) {
  const link = document.createElement("a");

  link.className = "dz-share-option";
  link.href = url;
  link.target = "_blank";
  link.rel = "noopener noreferrer";

  const symbol = document.createElement("span");
  symbol.className = "dz-share-icon";
  symbol.textContent = icon;

  const text = document.createElement("span");
  text.textContent = label;

  link.append(symbol, text);

  return link;
}

function createShareButton(label, icon, id) {
  const button = document.createElement("button");

  button.className = "dz-share-option";
  button.type = "button";
  button.id = id;

  const symbol = document.createElement("span");
  symbol.className = "dz-share-icon";
  symbol.textContent = icon;

  const text = document.createElement("span");
  text.textContent = label;

  button.append(symbol, text);

  return button;
}

async function copySongLink() {
  let copied = false;

  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(pageUrl);
      copied = true;
    }
  } catch (error) {
    console.warn("Clipboard API unavailable:", error);
  }

  if (!copied) {
    const input = document.createElement("textarea");

    input.value = pageUrl;
    input.setAttribute("readonly", "");
    input.setAttribute("aria-hidden", "true");

    input.style.position = "fixed";
    input.style.left = "-9999px";
    input.style.top = "0";
    input.style.opacity = "0";
    input.style.fontSize = "16px";

    document.body.appendChild(input);

    input.focus();
    input.select();
    input.setSelectionRange(0, input.value.length);

    try {
      copied = document.execCommand("copy");
    } catch (error) {
      console.error("Fallback copy error:", error);
    }

    input.remove();
  }

  return copied;
}

function showShareMenu() {
  if (document.getElementById("dzShareOverlay")) return;

  const overlay = document.createElement("div");
  overlay.id = "dzShareOverlay";

  const panel = document.createElement("div");
  panel.id = "dzSharePanel";

  const heading = document.createElement("h2");
  heading.textContent = "Share This Song";

  const description = document.createElement("p");
  description.textContent =
    currentSongArtist + " - " + currentSongTitle;

  const grid = document.createElement("div");
  grid.className = "dz-share-grid";

  const whatsappUrl =
  "https://wa.me/?text=" +
  encodeURIComponent(pageUrl);

  const facebookUrl =
    "https://www.facebook.com/sharer/sharer.php?u=" +
    encodeURIComponent(pageUrl);

  const telegramUrl =
    "https://t.me/share/url?url=" +
    encodeURIComponent(pageUrl) +
    "&text=" +
    encodeURIComponent(shareText);

  grid.appendChild(
    createShareOption("WhatsApp", "🟢", whatsappUrl)
  );

  grid.appendChild(
    createShareOption("Facebook", "🔵", facebookUrl)
  );

  grid.appendChild(
    createShareOption("Telegram", "✈️", telegramUrl)
  );

  const nativeButton = createShareButton(
    "Android Share",
    "📲",
    "dzNativeShare"
  );

  const copyButton = createShareButton(
    "Copy Link",
    "🔗",
    "dzCopyShare"
  );

  grid.append(nativeButton, copyButton);

  const status = document.createElement("p");
  status.id = "dzShareStatus";
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");

  const closeButton = document.createElement("button");
  closeButton.id = "dzShareClose";
  closeButton.type = "button";
  closeButton.textContent = "Close";

  panel.append(
    heading,
    description,
    grid,
    status,
    closeButton
  );

  overlay.appendChild(panel);
  document.body.appendChild(overlay);

  function closeMenu() {
    overlay.remove();
  }

  closeButton.addEventListener("click", closeMenu);

  overlay.addEventListener("click", function (event) {
    if (event.target === overlay) {
      closeMenu();
    }
  });

  nativeButton.addEventListener("click", async function () {
    if (!navigator.share) {
      status.textContent =
        "Native sharing is not available in this browser. Use WhatsApp, Facebook, Telegram or Copy Link.";
      return;
    }

    try {
      await navigator.share(shareData);
      closeMenu();

    } catch (error) {
      if (error.name !== "AbortError") {
        console.error("Native share error:", error);

        status.textContent =
          "Sharing could not open. Please try another option.";
      }
    }
  });

  copyButton.addEventListener("click", async function () {
    status.textContent = "Copying link...";

    const copied = await copySongLink();

    if (copied) {
      status.textContent =
        "✓ Song sharing link copied successfully!";
    } else {
      status.textContent =
        "Automatic copying is unavailable. Please use WhatsApp or another sharing option.";
    }
  });

  function escapeHandler(event) {
    if (event.key === "Escape") {
      closeMenu();
      document.removeEventListener("keydown", escapeHandler);
    }
  }

  document.addEventListener("keydown", escapeHandler);
}

shareButton.addEventListener("click", showShareMenu);


/* =========================================
   MUSIC LISTS
========================================= */

function getTrackId(track) {
  return String(track.key || "")
    .replace(/\.(mp3|wav)$/i, "");
}

function createSongLink(track) {
  const trackId = getTrackId(track);

  if (!/^[a-f0-9-]+$/i.test(trackId)) {
    return "#";
  }

  return "/song/" + encodeURIComponent(trackId);
}

function createMiniSong(track) {
  const link = document.createElement("a");

  link.className = "mini-song";
  link.href = createSongLink(track);

  if (track.cover) {
    const cover = document.createElement("img");

    cover.className = "mini-cover";
    cover.src = track.cover;
    cover.alt = (track.title || "Song") + " artwork";
    cover.loading = "lazy";

    link.appendChild(cover);
  } else {
    const placeholder = document.createElement("div");

    placeholder.className = "mini-cover mini-placeholder";
    placeholder.textContent = "♫";

    link.appendChild(placeholder);
  }

  const info = document.createElement("div");
  info.className = "mini-info";

  const title = document.createElement("h3");
  title.textContent = track.title || "Untitled song";

  const artist = document.createElement("p");
  artist.textContent = track.artist || "Unknown artist";

  info.append(title, artist);
  link.appendChild(info);

  return link;
}

function createRelatedCard(track) {
  const link = document.createElement("a");

  link.className = "related-card";
  link.href = createSongLink(track);

  if (track.cover) {
    const cover = document.createElement("img");

    cover.className = "related-cover";
    cover.src = track.cover;
    cover.alt = (track.title || "Song") + " cover artwork";
    cover.loading = "lazy";

    link.appendChild(cover);
  } else {
    const placeholder = document.createElement("div");

    placeholder.className =
      "related-cover artwork-placeholder";

    placeholder.textContent = "♫";
    link.appendChild(placeholder);
  }

  const title = document.createElement("h3");
  title.textContent = track.title || "Untitled song";

  const artist = document.createElement("p");
  artist.textContent = track.artist || "Unknown artist";

  link.append(title, artist);

  return link;
}

function renderMusicLists() {
  const validTracks = allTracks.filter(track =>
    /^[a-f0-9-]+$/i.test(getTrackId(track))
  );

  const otherTracks = validTracks.filter(track =>
    getTrackId(track) !== songId
  );

  const displayTracks = otherTracks.length
    ? otherTracks
    : validTracks;

  // Trending: most played songs.
  const trending = [...displayTracks]
    .sort((a, b) =>
      Number(b.views || 0) - Number(a.views || 0)
    )
    .slice(0, 6);

  // Latest: newest uploads, including the current song.
const latest = [...validTracks]
  .sort((a, b) => {
    const dateA = Number(a.uploadedAt || 0);
    const dateB = Number(b.uploadedAt || 0);

    return dateB - dateA;
  })
  .slice(0, 6);

  // Related songs: matching tags, artist and play counts.
  const relatedPool = activeTagFilter
    ? otherTracks.filter(track =>
        Array.isArray(track.tags) &&
        track.tags.some(tag =>
          String(tag).trim().toLowerCase() === activeTagFilter
        )
      )
    : otherTracks;

  const related = [...relatedPool]
    .sort((a, b) => {
      const aTags = Array.isArray(a.tags) ? a.tags : [];
      const bTags = Array.isArray(b.tags) ? b.tags : [];

      const aMatches = currentSongTags.filter(tag =>
        aTags.some(item =>
          String(item).trim().toLowerCase() ===
          String(tag).trim().toLowerCase()
        )
      ).length;

      const bMatches = currentSongTags.filter(tag =>
        bTags.some(item =>
          String(item).trim().toLowerCase() ===
          String(tag).trim().toLowerCase()
        )
      ).length;

      const aArtist =
        String(a.artist || "").trim().toLowerCase() ===
        String(currentSongArtist || "").trim().toLowerCase()
          ? 1 : 0;

      const bArtist =
        String(b.artist || "").trim().toLowerCase() ===
        String(currentSongArtist || "").trim().toLowerCase()
          ? 1 : 0;

      return (
        bMatches - aMatches ||
        bArtist - aArtist ||
        Number(b.views || 0) - Number(a.views || 0)
      );
    })
    .slice(0, 6);

  const trendingContainer =
    document.getElementById("trendingSongs");

  const latestContainer =
    document.getElementById("latestSongs");

  const relatedContainer =
    document.getElementById("relatedSongs");

  if (!trendingContainer || !latestContainer || !relatedContainer) {
    console.error("One or more music list containers are missing.");
    return;
  }

  trendingContainer.replaceChildren();
  latestContainer.replaceChildren();
  relatedContainer.replaceChildren();

  if (!validTracks.length) {
    trendingContainer.textContent = "No music available yet.";
    latestContainer.textContent = "No music available yet.";
    relatedContainer.textContent = "No related songs yet.";
    return;
  }

  trending.forEach(track => {
    trendingContainer.appendChild(createMiniSong(track));
  });

  latest.forEach(track => {
    latestContainer.appendChild(createMiniSong(track));
  });

  if (!related.length) {
    relatedContainer.textContent = "No related songs yet.";
    return;
  }

  related.forEach(track => {
    relatedContainer.appendChild(createRelatedCard(track));
  });
}


/* =========================================
   CLICKABLE SONG TAGS
========================================= */

const songTagsContainer = document.getElementById("songTags");

if (songTagsContainer) {
  songTagsContainer.querySelectorAll(".song-tag").forEach(button => {
    button.addEventListener("click", function () {
      const selectedTag =
        String(this.dataset.songTag || "").toLowerCase();

      activeTagFilter =
        activeTagFilter === selectedTag ? "" : selectedTag;

      songTagsContainer.querySelectorAll(".song-tag")
        .forEach(tagButton => {
          const isActive =
            String(tagButton.dataset.songTag || "").toLowerCase() ===
            activeTagFilter;

          tagButton.classList.toggle("active", isActive);
          tagButton.setAttribute("aria-pressed", String(isActive));
        });

      renderMusicLists();

      document.getElementById("relatedSongs")
        .scrollIntoView({
          behavior:"smooth",
          block:"center"
        });
    });
  });
}


/* =========================================
   LOAD MUSIC LIBRARY
========================================= */

async function loadMusicLibrary() {
  try {
    const response = await fetch("/api/music", {
      cache:"no-store"
    });

    if (!response.ok) {
      throw new Error("Could not load music library.");
    }

    const data = await response.json();

    allTracks = Array.isArray(data.tracks)
      ? data.tracks
      : [];

    renderMusicLists();

  } catch (error) {
    console.error("Related music error:", error);

    document.getElementById("trendingSongs").textContent =
      "Trending music temporarily unavailable.";

    document.getElementById("latestSongs").textContent =
      "Latest music temporarily unavailable.";

    document.getElementById("relatedSongs").textContent =
      "Related music temporarily unavailable.";
  }
}

loadMusicLibrary();


/* =========================================
   SEARCH ALL MUSIC
========================================= */

const searchInput = document.getElementById("musicSearch");
const searchResults = document.getElementById("searchResults");

searchInput.addEventListener("input", function () {
  const query = searchInput.value.trim().toLowerCase();

  searchResults.replaceChildren();

  if (!query) {
    searchResults.classList.remove("active");
    return;
  }

  const matches = allTracks.filter(track => {
    const title = String(track.title || "").toLowerCase();
    const artist = String(track.artist || "").toLowerCase();

    const tags = Array.isArray(track.tags)
      ? track.tags.join(" ").toLowerCase()
      : "";

    return (
      title.includes(query) ||
      artist.includes(query) ||
      tags.includes(query)
    );
  }).slice(0, 10);

  searchResults.classList.add("active");

  if (!matches.length) {
    const message = document.createElement("p");

    message.className = "empty-message";
    message.textContent = "No matching songs found.";

    searchResults.appendChild(message);
    return;
  }

  matches.forEach(track => {
    const link = document.createElement("a");

    link.href = createSongLink(track);
    link.textContent =
      (track.title || "Untitled song") +
      " — " +
      (track.artist || "Unknown artist");

    searchResults.appendChild(link);
  });
});


/* =========================================
   MOBILE NAVIGATION
========================================= */

const menuToggle = document.querySelector(".menu-toggle");
const siteNav = document.getElementById("siteNav");

if (menuToggle && siteNav) {
  menuToggle.addEventListener("click", function () {
    const isOpen = siteNav.classList.toggle("open");

    menuToggle.setAttribute(
      "aria-expanded",
      String(isOpen)
    );

    menuToggle.setAttribute(
      "aria-label",
      isOpen ? "Close navigation menu" : "Open navigation menu"
    );
  });

  siteNav.querySelectorAll("a").forEach(link => {
    link.addEventListener("click", function () {
      siteNav.classList.remove("open");

      menuToggle.setAttribute("aria-expanded", "false");
      menuToggle.setAttribute(
        "aria-label",
        "Open navigation menu"
      );
    });
  });

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") {
      siteNav.classList.remove("open");

      menuToggle.setAttribute("aria-expanded", "false");
      menuToggle.setAttribute(
        "aria-label",
        "Open navigation menu"
      );
    }
  });
}
</script>

</body>
</html>`, {
      headers: {
        "Content-Type": "text/html; charset=UTF-8",
        "Cache-Control": "no-store"
      }
    });

  } catch (error) {
    console.error("Song page error:", error);

    return new Response("Unable to load song.", {
      status: 500
    });
  }
}
