
const year = document.getElementById("year");
if (year) year.textContent = new Date().getFullYear();

const trackList = document.getElementById("trackList");
const popularTrackList = document.getElementById("popularTracks");
const searchInput = document.getElementById("searchInput");

console.log("SEARCH BAR DETECTED:", !!searchInput);

let tracks = [];
let featuredKey = "";

/* =========================================
   SONG DETAIL POPUP
========================================= */

const modalStyle = document.createElement("style");

modalStyle.textContent = `
  .dz-song-overlay {
    position: fixed;
    inset: 0;
    z-index: 99999;
    display: none;
    align-items: center;
    justify-content: center;
    padding: 18px;
    background: rgba(0,0,0,.86);
    backdrop-filter: blur(9px);
    overflow-y: auto;
  }

  .dz-song-overlay.active {
    display: flex;
  }

  .dz-song-modal {
    position: relative;
    width: 100%;
    max-width: 560px;
    max-height: calc(100vh - 36px);
    overflow-y: auto;
    padding: 26px;
    background: #111;
    color: #f5f3ef;
    border: 1px solid rgba(181,138,69,.4);
    border-radius: 18px;
    box-shadow: 0 25px 90px rgba(0,0,0,.7);
    animation: dzSongAppear .22s ease;
  }

  @keyframes dzSongAppear {
    from { opacity: 0; transform: translateY(15px) scale(.98); }
    to { opacity: 1; transform: translateY(0) scale(1); }
  }

  .dz-song-close {
    position: absolute;
    top: 12px;
    right: 14px;
    z-index: 2;
    width: 40px;
    height: 40px;
    border: 1px solid rgba(181,138,69,.4);
    border-radius: 50%;
    background: #1b1916;
    color: #C49A59;
    font-size: 25px;
    cursor: pointer;
  }

  .dz-song-artwork {
    display: block;
    width: min(100%, 320px);
    aspect-ratio: 1;
    object-fit: cover;
    margin: 18px auto 22px;
    border-radius: 13px;
    border: 1px solid rgba(181,138,69,.3);
    background: #1b1916;
  }

  .dz-song-heading {
    text-align: center;
    padding-bottom: 20px;
    border-bottom: 1px solid rgba(181,138,69,.25);
  }

  .dz-song-heading h2 {
    margin: 0 0 8px;
    color: #f5f3ef;
    font-family: 'Space Grotesk', sans-serif;
    font-size: clamp(22px, 5vw, 30px);
    line-height: 1.25;
    overflow-wrap: anywhere;
  }

  .dz-song-artist {
    margin: 0;
    color: #C49A59;
    font-size: 15px;
  }

  .dz-song-views {
    margin: 8px 0 0;
    color: #aaa49a;
    font-size: 12px;
  }

  .dz-song-section {
    margin-top: 18px;
    padding: 18px;
    background: #0b0b0b;
    border: 1px solid rgba(181,138,69,.2);
    border-radius: 12px;
  }

  .dz-song-section h3 {
    margin: 0 0 12px;
    color: #C49A59;
    font-size: 15px;
  }

  .dz-song-description {
    margin: 0;
    color: #aaa49a;
    font-size: 14px;
    line-height: 1.7;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }

  .dz-song-audio {
    display: block;
    width: 100%;
    margin-top: 8px;
  }

  .dz-song-actions {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
    margin-top: 20px;
  }

  .dz-song-action {
    display: flex;
    justify-content: center;
    align-items: center;
    min-height: 49px;
    padding: 12px;
    border: 1px solid #B58A45;
    border-radius: 9px;
    font-size: 14px;
    font-weight: 700;
    text-decoration: none;
    cursor: pointer;
    transition: .2s;
  }

  .dz-song-download {
    background: #B58A45;
    color: #080808;
  }

  .dz-song-share {
    background: transparent;
    color: #C49A59;
  }

  .dz-song-action:hover {
    background: #C49A59;
    color: #080808;
  }

  @media(max-width: 520px) {
    .dz-song-overlay {
      padding: 9px;
      align-items: center;
    }

    .dz-song-modal {
      max-height: calc(100vh - 18px);
      padding: 17px;
      border-radius: 14px;
    }

    .dz-song-artwork {
      width: min(100%, 260px);
      margin-top: 20px;
    }

    .dz-song-actions {
      grid-template-columns: 1fr;
    }
  }
`;

document.head.appendChild(modalStyle);

const songOverlay = document.createElement("div");
songOverlay.className = "dz-song-overlay";
songOverlay.id = "dzSongOverlay";
songOverlay.setAttribute("role", "dialog");
songOverlay.setAttribute("aria-modal", "true");
songOverlay.setAttribute("aria-label", "Song details");

songOverlay.innerHTML = `
  <article class="dz-song-modal">
    <button class="dz-song-close" type="button"
      aria-label="Close song details">&times;</button>

    <img class="dz-song-artwork" id="dzSongArtwork"
      alt="Song cover artwork" hidden>

    <div class="dz-song-heading">
      <h2 id="dzSongTitle"></h2>
      <p class="dz-song-artist" id="dzSongArtist"></p>
      <p class="dz-song-views" id="dzSongViews">Loading views...</p>
    </div>

    <section class="dz-song-section">
      <h3>About This Song</h3>
      <p class="dz-song-description" id="dzSongDescription"></p>
    </section>

    <section class="dz-song-section">
      <h3>Listen to the Song</h3>
      <audio class="dz-song-audio" id="dzSongAudio"
        controls preload="none"></audio>
    </section>

    <div class="dz-song-actions">
      <a class="dz-song-action dz-song-download"
        id="dzSongDownload" href="#">Download Song</a>

      <button class="dz-song-action dz-song-share"
        id="dzSongShare" type="button">Share Song</button>
    </div>
  </article>
`;

document.body.appendChild(songOverlay);

const songModal = songOverlay.querySelector(".dz-song-modal");
const songClose = songOverlay.querySelector(".dz-song-close");
const songArtwork = document.getElementById("dzSongArtwork");
const songTitle = document.getElementById("dzSongTitle");
const songArtist = document.getElementById("dzSongArtist");
const songViews = document.getElementById("dzSongViews");
const songDescription = document.getElementById("dzSongDescription");
const songAudio = document.getElementById("dzSongAudio");
const songDownload = document.getElementById("dzSongDownload");
const songShare = document.getElementById("dzSongShare");

let activeSong = null;
let viewRequestSent = false;
let previousBodyOverflow = "";

function getSongId(track) {
  return String(track.key || "").replace(/\.(mp3|wav)$/i, "");
}

function getSongPageUrl(track) {
  return `${window.location.origin}/song/${encodeURIComponent(getSongId(track))}`;
}

function closeSongPopup() {
  songOverlay.classList.remove("active");
  songAudio.pause();
  songAudio.removeAttribute("src");
  songAudio.load();

  document.body.style.overflow = previousBodyOverflow;
  activeSong = null;
}

function openSongPopup(track) {
  if (!track || !track.key || !track.url) {
    console.error("Song details are incomplete:", track);
    return;
  }

  activeSong = track;
  viewRequestSent = false;

  const title = track.title || "Untitled song";
  const artist = track.artist || "Unknown artist";
  const songId = getSongId(track);
  const downloadName = `${artist} - ${title}`;

  songTitle.textContent = title;
  songArtist.textContent = artist;
  songDescription.textContent =
    track.bio || "Enjoy this release on Dee Zambia Music Promos.";

  if (track.cover) {
    songArtwork.src = track.cover;
    songArtwork.alt = `${title} cover artwork`;
    songArtwork.hidden = false;
  } else {
    songArtwork.removeAttribute("src");
    songArtwork.hidden = true;
  }

  const audioUrl = new URL(track.url, window.location.origin);
  audioUrl.searchParams.set("filename", downloadName);

  songAudio.src = audioUrl.toString();

  const downloadUrl = new URL("/api/stream", window.location.origin);
  downloadUrl.searchParams.set("key", track.key);
  downloadUrl.searchParams.set("download", "1");
  downloadUrl.searchParams.set("filename", downloadName);

  songDownload.href = downloadUrl.toString();
  songDownload.setAttribute("download", downloadName);

  songViews.textContent = "Loading views...";

  previousBodyOverflow = document.body.style.overflow;
  document.body.style.overflow = "hidden";

  songOverlay.classList.add("active");

  loadPopupViews(songId);

  setTimeout(() => songClose.focus(), 50);
}

async function loadPopupViews(songId) {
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

    songViews.textContent =
      `${Number(data.views || 0).toLocaleString()} ${
        Number(data.views) === 1 ? "view" : "views"
      }`;

  } catch (error) {
    console.error("Song views error:", error);
    songViews.textContent = "Views unavailable";
  }
}

songAudio.addEventListener("play", async () => {
  if (!activeSong || viewRequestSent) return;

  viewRequestSent = true;

  const songId = getSongId(activeSong);

  try {
    const response = await fetch(
      "/api/plays/" + encodeURIComponent(songId),
      {
        method: "POST",
        credentials: "same-origin"
      }
    );

    if (!response.ok) throw new Error("Could not record play.");

    const data = await response.json();

    songViews.textContent =
      `${Number(data.views || 0).toLocaleString()} ${
        Number(data.views) === 1 ? "view" : "views"
      }`;

  } catch (error) {
    console.error("Song play count error:", error);
    viewRequestSent = false;
  }
});

songClose.addEventListener("click", closeSongPopup);

songOverlay.addEventListener("click", event => {
  if (event.target === songOverlay) {
    closeSongPopup();
  }
});

document.addEventListener("keydown", event => {
  if (event.key === "Escape" && songOverlay.classList.contains("active")) {
    closeSongPopup();
  }
});

songShare.addEventListener("click", async () => {
  if (!activeSong) return;

  const shareData = {
    title: activeSong.title || "Untitled song",
    text: `Listen to ${activeSong.artist || "this artist"} on Dee Zambia Music Promos.`,
    url: getSongPageUrl(activeSong)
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


/* =========================================
   LATEST MUSIC DISPLAY
========================================= */

function displayTracks(items) {
  if (!trackList) return;

  trackList.innerHTML = "";

  if (!items.length) {
    trackList.innerHTML = `
      <div class="empty-state">
        <h3>No music found.</h3>
        <p>New releases will appear here.</p>
      </div>`;
    return;
  }

  items.forEach(track => {
    const card = document.createElement("a");
    const songId = getSongId(track);

    card.className = "track-card";
    card.href = `/song/${encodeURIComponent(songId)}`;
    card.style.cssText = `
      display:flex;
      flex-direction:row;
      align-items:center;
      width:100%;
      box-sizing:border-box;
      gap:16px;
      padding:14px;
      margin-bottom:12px;
      text-decoration:none;
      color:inherit;
      cursor:pointer;
    `;

    card.addEventListener("click", event => {
      event.preventDefault();
      openSongPopup(track);
    });

    const cover = document.createElement("img");
    cover.src = track.cover || "";
    cover.alt = `${track.title || "Song"} cover artwork`;
    cover.className = "track-cover";
    cover.style.cssText = `
      width:82px;
      height:82px;
      min-width:82px;
      flex:0 0 82px;
      object-fit:cover;
      border-radius:10px;
    `;

    const info = document.createElement("div");
    info.style.cssText = `
      flex:1 1 auto;
      min-width:0;
      width:100%;
      display:flex;
      flex-direction:column;
      justify-content:center;
      text-align:left;
      overflow:hidden;
    `;

    const title = document.createElement("h3");
    title.textContent = track.title || "Untitled song";
    title.style.cssText = `
      margin:0 0 7px;
      font-size:16px;
      color:#f5f3ef;
      white-space:normal;
      word-break:normal;
      overflow-wrap:break-word;
      line-height:1.4;
    `;

    const artist = document.createElement("p");
    artist.textContent = track.artist || "Unknown artist";
    artist.style.cssText = `
      margin:0;
      font-size:13px;
      color:#aaa49a;
      white-space:normal;
      word-break:normal;
      overflow-wrap:break-word;
      line-height:1.5;
    `;

    const views = document.createElement("p");
    views.textContent = `${Number(track.views || 0).toLocaleString()} views`;
    views.style.cssText = `
      margin:5px 0 0;
      font-size:12px;
      color:#C49A59;
    `;

    const arrow = document.createElement("span");
    arrow.textContent = "›";
    arrow.style.cssText = `
      font-size:28px;
      color:#C49A59;
      padding:0 5px;
    `;

    info.append(title, artist, views);

    if (track.cover) {
      card.append(cover);
    }

    card.append(info, arrow);
    trackList.appendChild(card);
  });
}


/* =========================================
   TOP 10 POPULAR SONGS
========================================= */

function displayPopularTracks(items) {
  if (!popularTrackList) return;

  popularTrackList.innerHTML = "";

  const popularTracks = [...items]
    .sort((a, b) => Number(b.views || 0) - Number(a.views || 0))
    .slice(0, 10);

  if (!popularTracks.length) {
    popularTrackList.innerHTML = `
      <p class="popular-loading">
        No popular songs available yet.
      </p>`;
    return;
  }

  popularTracks.forEach((track, index) => {
    const songId = getSongId(track);

    const card = document.createElement("a");
    card.className = "popular-card";
    card.href = `/song/${encodeURIComponent(songId)}`;

    card.addEventListener("click", event => {
      event.preventDefault();
      openSongPopup(track);
    });

    const rank = document.createElement("span");
    rank.className = "popular-rank";
    rank.textContent = String(index + 1).padStart(2, "0");

    const info = document.createElement("div");
    info.className = "popular-info";

    const title = document.createElement("h3");
    title.className = "popular-title";
    title.textContent = track.title || "Untitled";

    const artist = document.createElement("p");
    artist.className = "popular-artist";
    artist.textContent = track.artist || "Unknown artist";

    const views = document.createElement("p");
    views.className = "popular-views";
    views.textContent =
      `${Number(track.views || 0).toLocaleString()} plays`;

    info.append(title, artist, views);

    if (track.cover) {
      const cover = document.createElement("img");
      cover.className = "popular-cover";
      cover.src = track.cover;
      cover.alt = `${track.title || "Song"} cover artwork`;
      cover.loading = "lazy";
      card.append(rank, cover, info);
    } else {
      const placeholder = document.createElement("div");
      placeholder.className = "popular-cover";
      placeholder.style.cssText = `
        display:flex;
        align-items:center;
        justify-content:center;
        color:#C49A59;
        font-size:24px;
      `;
      placeholder.textContent = "♫";
      card.append(rank, placeholder, info);
    }

    const arrow = document.createElement("span");
    arrow.className = "popular-arrow";
    arrow.textContent = "›";

    card.appendChild(arrow);
    popularTrackList.appendChild(card);
  });
}


/* =========================================
   FEATURED MUSIC
========================================= */

function displayFeaturedMusic(items) {
  const featured = document.getElementById("featuredSong");

  if (!featured) return;

  featured.innerHTML = "";

  if (!items.length) {
    featured.textContent = "No featured music available yet.";
    return;
  }

  const track = items.find(item => item.key === featuredKey) || items[0];

  if (track.cover) {
    const cover = document.createElement("img");
    cover.src = track.cover;
    cover.alt = track.title + " cover";
    cover.style.cssText =
      "width:100%;max-width:260px;border-radius:14px;object-fit:cover;cursor:pointer;";
    cover.addEventListener("click", () => openSongPopup(track));
    featured.appendChild(cover);
  }

  const title = document.createElement("h3");
  title.textContent = track.title;

  const artist = document.createElement("p");
  artist.textContent = track.artist;

  const audio = document.createElement("audio");
  audio.controls = true;
  audio.preload = "none";

  const audioUrl = new URL(track.url, window.location.origin);
  audioUrl.searchParams.set(
    "filename",
    `${track.artist} - ${track.title}`
  );
  audio.src = audioUrl.toString();
  audio.style.width = "100%";

  const songId = getSongId(track);
  let viewRequestSent = false;

  audio.addEventListener("play", async () => {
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
        throw new Error("Could not record featured song play.");
      }

    } catch (error) {
      console.error("Featured play count error:", error);
      viewRequestSent = false;
    }
  });

  featured.append(title, artist, audio);

  const detailsButton = document.createElement("button");
  detailsButton.type = "button";
  detailsButton.className = "button outline";
  detailsButton.textContent = "View song details";
  detailsButton.style.marginTop = "12px";
  detailsButton.addEventListener("click", () => openSongPopup(track));

  featured.appendChild(detailsButton);
}


/* =========================================
   LOAD MUSIC
========================================= */

async function loadMusic() {
  try {
    const response = await fetch("/api/music");

    if (!response.ok) throw new Error("Music could not load.");

    const data = await response.json();

    tracks = data.tracks || [];
    featuredKey = data.featuredKey || "";

    displayFeaturedMusic(tracks);
    displayTracks(tracks);
    displayPopularTracks(tracks);

  } catch (error) {
    console.error("Music loading error:", error);

    if (trackList) {
      trackList.innerHTML = `
        <div class="empty-state">
          <h3>Music is temporarily unavailable.</h3>
          <p>Please try again later.</p>
        </div>`;
    }

    if (popularTrackList) {
      popularTrackList.innerHTML = `
        <p class="popular-loading">
          Popular songs are temporarily unavailable.
        </p>`;
    }
  }
}


/* =========================================
   MUSIC SEARCH
========================================= */

if (searchInput) {
  searchInput.addEventListener("input", () => {
    const query = searchInput.value.trim().toLowerCase();

    const filteredTracks = tracks.filter(track => {
      const title = String(track.title || "").toLowerCase();
      const artist = String(track.artist || "").toLowerCase();

      return title.includes(query) || artist.includes(query);
    });

    displayTracks(filteredTracks);
  });
}

loadMusic();


/* =========================================
   PREMIUM MOBILE NAVIGATION
========================================= */

const menuToggle = document.querySelector(".menu-toggle");
const siteNav = document.getElementById("siteNav");

if (menuToggle && siteNav) {
  menuToggle.addEventListener("click", () => {
    const isOpen = siteNav.classList.toggle("open");

    menuToggle.setAttribute("aria-expanded", String(isOpen));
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
