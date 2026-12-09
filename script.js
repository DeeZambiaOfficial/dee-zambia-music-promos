document.getElementById("year").textContent = new Date().getFullYear();
// The starter library is intentionally empty. Track cards and playback will be
// connected after your music storage and private admin upload system are set up.
const search = document.getElementById("searchInput");
search.addEventListener("input", () => {
  const empty = document.querySelector(".empty-state");
  if (empty) {
    const query = search.value.trim();
    empty.querySelector("h3").textContent = query ? "No tracks found yet." : "Your music library starts here.";
    empty.querySelector("p").textContent = query
      ? "Your library is waiting for its first releases."
      : "Song releases will appear here once music files and track details are added.";
  }
});
