
const year = document.getElementById("year");
if (year) year.textContent = new Date().getFullYear();

const trackList = document.getElementById("trackList");
const searchInput = document.getElementById("searchInput");
console.log("SEARCH BAR DETECTED:", !!searchInput);

let tracks = [];
let featuredKey = "";


function displayTracks(items) {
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
    const songId = String(track.key || "").replace(/\.(mp3|wav)$/i, "");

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

    const cover = document.createElement("img");
    cover.src = track.cover || "";
    cover.alt = `${track.title} cover artwork`;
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
    title.textContent = track.title;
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
    artist.textContent = track.artist;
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
views.textContent = `${Number(track.views || 0)} views`;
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
      "width:100%;max-width:260px;border-radius:14px;object-fit:cover;";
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
audioUrl.searchParams.set("filename", `${track.artist} - ${track.title}`);
audio.src = audioUrl.toString();
  audio.style.width = "100%";
  const songId = String(track.key || "").replace(/\.(mp3|wav)$/i, "");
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
}

async function loadMusic() {
  try {
    const response = await fetch("/api/music");

    if (!response.ok) throw new Error("Music could not load.");

    const data = await response.json();
    tracks = data.tracks || [];
    featuredKey = data.featuredKey || "";
    displayFeaturedMusic(tracks);

    displayTracks(tracks);
  } catch (error) {
    trackList.innerHTML = `
      <div class="empty-state">
        <h3>Music is temporarily unavailable.</h3>
        <p>Please try again later.</p>
      </div>`;
  }
}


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

    menuToggle.setAttribute("aria-expanded", isOpen);
    menuToggle.setAttribute(
      "aria-label",
      isOpen ? "Close navigation menu" : "Open navigation menu"
    );
  });

  // Close menu after selecting a navigation link
  siteNav.addEventListener("click", (event) => {
  if (event.target.closest("a")) {
    siteNav.classList.remove("open");
    menuToggle.setAttribute("aria-expanded", "false");
    menuToggle.setAttribute("aria-label", "Open navigation menu");
  }
});

  // Close menu when pressing Escape
  document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      siteNav.classList.remove("open");
      menuToggle.setAttribute("aria-expanded", "false");
      menuToggle.setAttribute("aria-label", "Open navigation menu");
    }
  });

}
