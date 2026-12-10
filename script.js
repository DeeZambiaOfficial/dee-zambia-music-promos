
const year = document.getElementById("year");
if (year) year.textContent = new Date().getFullYear();

const trackList = document.getElementById("trackList");
const searchInput = document.getElementById("searchInput");

let tracks = [];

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
      cover.style.cssText =
        "width:100%;max-width:220px;aspect-ratio:1;object-fit:cover;border-radius:12px;";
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
    download.textContent = "Download song";
    download.setAttribute("download", "");
    download.style.cssText =
      "display:inline-block;margin-top:12px;color:#d9a441;";

    card.append(title, artist, bio, audio, download);
    trackList.appendChild(card);
  });
}

async function loadMusic() {
  try {
    const response = await fetch("/api/music");

    if (!response.ok) throw new Error("Music could not load.");

    const data = await response.json();
    tracks = data.tracks || [];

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
