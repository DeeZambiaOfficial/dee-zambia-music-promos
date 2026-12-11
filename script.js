
const year = document.getElementById("year");
if (year) year.textContent = new Date().getFullYear();

const trackList = document.getElementById("trackList");
const searchInput = document.getElementById("searchInput");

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
    const card = document.createElement("div");
    card.className = "track-card";

    if (track.cover) {
      const cover = document.createElement("img");
      cover.src = track.cover;
      cover.alt = `${track.title} cover artwork`;
      cover.className = "track-cover";
      card.appendChild(cover);
    }

    const title = document.createElement("h3");
    title.textContent = track.title;

    const artist = document.createElement("p");
    artist.textContent = track.artist;

    const bio = document.createElement("p");
    bio.textContent = track.bio;
    bio.style.cssText = "color:#aaa;line-height:1.6;";

    const audio = document.createElement("audio");
    audio.controls = true;
    audio.preload = "none";
    audio.src = track.url;
    audio.style.width = "100%";

    const download = document.createElement("a");
    download.href = track.downloadUrl;
download.download = `${track.title}.mp3`;
    download.textContent = "Download song";
    download.setAttribute("download", "");
    download.style.cssText =
      "display:inline-block;margin-top:12px;color:#d9a441;";

    const share = document.createElement("button");
    share.textContent = "Share song";
    share.type = "button";
    share.style.cssText =
      "display:inline-block;margin:12px 0 0 12px;padding:10px 16px;background:#d9a441;color:#111;border:0;border-radius:8px;cursor:pointer;";

    share.addEventListener("click", async () => {
      const songLink = `${window.location.origin}/song/${track.key.replace(/\.(mp3|wav)$/i, "")}`;
      const shareData = {
        title: `${track.title} - ${track.artist}`,
        text: `Listen to ${track.title} by ${track.artist} on Dee Zambia Music Promos`,
        url: songLink
      };

      try {
        if (navigator.share) {
          await navigator.share(shareData);
        } else if (navigator.clipboard) {
          await navigator.clipboard.writeText(songLink);
          share.textContent = "Link copied!";
        } else {
          window.prompt("Copy this song link:", songLink);
        }
      } catch (error) {
        if (error.name !== "AbortError") {
          window.prompt("Copy this song link:", songLink);
        }
      }
    });

    card.append(title, artist, bio, audio, download, share);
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
  audio.src = track.url;
  audio.style.width = "100%";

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
    const query = searchInput.value.toLowerCase().trim();

    displayTracks(tracks.filter(track =>
      track.title.toLowerCase().includes(query) ||
      track.artist.toLowerCase().includes(query)
    ));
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
  siteNav.querySelectorAll("a").forEach(link => {
    link.addEventListener("click", () => {
      siteNav.classList.remove("open");
      menuToggle.setAttribute("aria-expanded", "false");
      menuToggle.setAttribute("aria-label", "Open navigation menu");
    });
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
