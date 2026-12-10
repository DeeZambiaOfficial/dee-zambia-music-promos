
document.getElementById("year").textContent = new Date().getFullYear();

const trackList = document.getElementById("trackList");
const searchInput = document.getElementById("searchInput");

let tracks = [];

function renderTracks(items) {
  trackList.innerHTML = "";

  if (!items.length) {
    trackList.innerHTML = `
      <div class="empty-state">
        <span class="empty-icon">♫</span>
        <h3>No music available yet.</h3>
        <p>New releases will appear here when uploaded.</p>
      </div>`;
    return;
  }

  items.forEach(track => {
    const card = document.createElement("article");
    card.className = "track-card";

    const title = document.createElement("h3");
    title.textContent = track.title || "Untitled song";

    const artist = document.createElement("p");
    artist.textContent = track.artist || "Unknown artist";

    const audio = document.createElement("audio");
    audio.controls = true;
    audio.preload = "none";
    audio.src = track.url;

    const download = document.createElement("a");
    download.href = track.url;
    download.textContent = "Download song";
    download.download = "";

    card.append(title, artist, audio, download);
    trackList.appendChild(card);
  });
}

async function loadMusic() {
  try {
    trackList.textContent = "Loading music...";

    const response = await fetch("/api/music");

    if (!response.ok) {
      throw new Error("Could not load music.");
    }

    const data = await response.json();
    tracks = data.tracks || [];
    renderTracks(tracks);

  } catch (error) {
    trackList.innerHTML = `
      <div class="empty-state">
        <h3>Music library unavailable.</h3>
        <p>Please try again later.</p>
      </div>`;
    console.error(error);
  }
}

searchInput.addEventListener("input", () => {
  const query = searchInput.value.toLowerCase().trim();

  const filtered = tracks.filter(track =>
    (track.title || "").toLowerCase().includes(query) ||
    (track.artist || "").toLowerCase().includes(query)
  );

  renderTracks(filtered);
});

loadMusic();
