
const year = document.getElementById("year");
if (year) year.textContent = new Date().getFullYear();

const trackList = document.getElementById("trackList");
const popularTrackList = document.getElementById("popularTracks");
const searchInput = document.getElementById("searchInput");

let tracks = [];
let featuredKey = "";

const isGospelPage = document.body.dataset.page === "gospel";

function isGospelTrack(track) {
  const tags = Array.isArray(track.tags) ? track.tags : [];

  return tags.some(tag =>
    String(tag).trim().toLowerCase().includes("gospel")
  );
}

function getVisibleTracks() {
  return isGospelPage ? tracks.filter(isGospelTrack) : tracks;
}

/* =========================================
   SONG PAGE HELPERS
========================================= */

function getSongId(track) {
  return String(track?.key || "").replace(/\.(mp3|wav)$/i, "");
}

function getSongPageUrl(track) {
  return `/song/${encodeURIComponent(getSongId(track))}`;
}

function openSongPage(track) {
  if (!track || !track.key) {
    console.error("Song details are incomplete:", track);
    return;
  }

  window.location.href = getSongPageUrl(track);
}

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

    card.className = "track-card";
    card.href = getSongPageUrl(track);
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

    const cover = document.createElement("img");
    cover.src = track.cover || "";
    cover.alt = `${track.title || "Song"} cover artwork`;
    cover.className = "track-cover";
    cover.loading = "lazy";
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
      overflow-wrap:break-word;
      line-height:1.5;
    `;

    const views = document.createElement("p");
    views.textContent =
      `${Number(track.views || 0).toLocaleString()} views`;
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
      card.appendChild(cover);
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
    const card = document.createElement("a");

    card.className = "popular-card";
    card.href = getSongPageUrl(track);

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

  const track =
    items.find(item => item.key === featuredKey) || items[0];

  if (track.cover) {
    const coverLink = document.createElement("a");
    coverLink.href = getSongPageUrl(track);
    coverLink.style.display = "block";

    const cover = document.createElement("img");
    cover.src = track.cover;
    cover.alt = `${track.title || "Song"} cover`;
    cover.loading = "lazy";
    cover.style.cssText = `
      width:100%;
      max-width:260px;
      border-radius:14px;
      object-fit:cover;
      cursor:pointer;
    `;

    coverLink.appendChild(cover);
    featured.appendChild(coverLink);
  }

  const title = document.createElement("h3");
  title.textContent = track.title || "Untitled song";

  const artist = document.createElement("p");
  artist.textContent = track.artist || "Unknown artist";

  const audio = document.createElement("audio");
  audio.controls = true;
  audio.preload = "none";

  const audioUrl = new URL(track.url, window.location.origin);
  audioUrl.searchParams.set(
    "filename",
    `${track.artist || "Unknown artist"} - ${track.title || "Untitled song"}`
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

  const detailsLink = document.createElement("a");
  detailsLink.href = getSongPageUrl(track);
  detailsLink.className = "button outline";
  detailsLink.textContent = "View song details";
  detailsLink.style.cssText = `
    display:inline-flex;
    margin-top:12px;
    text-decoration:none;
    align-items:center;
    justify-content:center;
  `;

  featured.appendChild(detailsLink);
}

/* =========================================
   LOAD MUSIC
========================================= */


async function loadMusic() {
  try {
    const response = await fetch("/api/music");

    if (!response.ok) {
      throw new Error("Music could not load.");
    }

    const data = await response.json();

    tracks = Array.isArray(data.tracks) ? data.tracks : [];
    featuredKey = data.featuredKey || "";

    if (isGospelPage) {
      displayTracks(getVisibleTracks());
      return;
    }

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

    const filteredTracks = getVisibleTracks().filter(track => {
      const title = String(track.title || "").toLowerCase();
      const artist = String(track.artist || "").toLowerCase();

      return title.includes(query) || artist.includes(query);
    });

    displayTracks(filteredTracks);
  });
}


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

/* =========================================
   START WEBSITE
========================================= */

loadMusic();
