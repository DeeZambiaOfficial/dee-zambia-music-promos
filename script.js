
const year = document.getElementById("year");
if (year) year.textContent = new Date().getFullYear();

const trackList = document.getElementById("trackList");
const searchInput = document.getElementById("searchInput");

let tracks = [];

function displayTracks(items) {
  trackList.innerHTML = "";

  if (items.length === 0) {
    trackList.innerHTML = `
      <div class="empty-state">
        <span class="empty-icon">♫</span>
        <h3>No music found.</h3>
        <p>New releases will appear here.</p>
      </div>`;
    return;
  }

  items.forEach(track => {
    const card = document.createElement("div");
    card.className = "track-card";

    const title = document.createElement("h3");
    title.textContent = track.title;

    const artist = document.createElement("p");
    artist.textContent = track.artist;

    const audio = document.createElement("audio");
    audio.controls = true;
    audio.preload = "none";
    audio.src = track.url;

    const download = document.createElement("a");
    download.href = track.downloadUrl;
    download.textContent = "Download song";
    download.setAttribute("download", "");

    card.append(title, artist, audio, download);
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

    const filtered = tracks.filter(track =>
      track.title.toLowerCase().includes(query) ||
      track.artist.toLowerCase().includes(query)
    );

    displayTracks(filtered);
  });
}

loadMusic();
