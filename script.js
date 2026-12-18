
/* =========================================
   DEE ZAMBIA MUSIC PROMOS
   MUSIC LIBRARY & DISCOVERY SYSTEM
========================================= */

const year = document.getElementById("year");
if (year) year.textContent = new Date().getFullYear();

const trackList = document.getElementById("trackList");
const popularTrackList = document.getElementById("popularTracks");
const freshListTracks = document.getElementById("freshListTracks");
const trendingTracks = document.getElementById("trendingTracks");
const searchInput = document.getElementById("searchInput");

let tracks = [];
let featuredKey = "";
/* =========================================
   DEE ZAMBIA VISIT SESSION
========================================= */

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

const isGospelPage = document.body.dataset.page === "gospel";

/* =========================================
   HELPERS
========================================= */

function isGospelTrack(track) {
  const tags = Array.isArray(track.tags) ? track.tags : [];

  return tags.some(tag =>
    String(tag).trim().toLowerCase().includes("gospel")
  );
}

function getVisibleTracks() {
  return isGospelPage
    ? tracks.filter(isGospelTrack)
    : tracks;
}

function getSongId(track) {
  return String(track?.key || "").replace(/\.(mp3|wav)$/i, "");
}

function getSongPageUrl(track) {
  return `/song/${encodeURIComponent(getSongId(track))}`;
}

function createElement(tag, className, textContent) {
  const element = document.createElement(tag);

  if (className) element.className = className;
  if (textContent !== undefined) {
    element.textContent = textContent;
  }

  return element;
}

function getPlayCount(track) {
  const views = Number(track.views || 0);
  return Number.isFinite(views) && views > 0 ? views : 0;
}

function getNewestTracks(items) {
  return [...items]
    .sort((a, b) =>
      Number(b.uploadedAt || 0) - Number(a.uploadedAt || 0)
    )
    .slice(0, 10);
}

function getTrendingTracks(items) {
  return [...items]
    .filter(track => getPlayCount(track) > 0)
    .sort((a, b) =>
      getPlayCount(b) - getPlayCount(a)
    )
    .slice(0, 10);
}

/* =========================================
   LATEST MUSIC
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
    const card = createElement("a", "track-card");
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

    if (track.cover) {
      const cover = createElement("img", "track-cover");
      cover.src = track.cover;
      cover.alt = `${track.title || "Song"} cover artwork`;
      cover.loading = "lazy";

      cover.style.cssText = `
        width:82px;
        height:82px;
        min-width:82px;
        flex:0 0 82px;
        object-fit:cover;
        border-radius:10px;
      `;

      card.appendChild(cover);
    }

    const info = createElement("div");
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

    const title = createElement(
      "h3",
      "",
      track.title || "Untitled song"
    );

    title.style.cssText = `
      margin:0 0 7px;
      font-size:16px;
      color:#f5f3ef;
      overflow-wrap:break-word;
      line-height:1.4;
    `;

    const artist = createElement(
      "p",
      "",
      track.artist || "Unknown artist"
    );

    artist.style.cssText = `
      margin:0;
      font-size:13px;
      color:#aaa49a;
      overflow-wrap:break-word;
    `;

    const views = createElement(
      "p",
      "",
      `${getPlayCount(track).toLocaleString()} views`
    );

    views.style.cssText = `
      margin:5px 0 0;
      font-size:12px;
      color:#C49A59;
    `;

    info.append(title, artist, views);

    const arrow = createElement("span", "", "›");
    arrow.style.cssText = `
      font-size:28px;
      color:#C49A59;
      padding:0 5px;
    `;

    card.append(info, arrow);
    trackList.appendChild(card);
  });
}

/* =========================================
   SHARED DISCOVERY TRACK CARD
========================================= */

function createDiscoveryCard(track, index, showViews) {
  const card = createElement("a", "fresh-track");
  card.href = getSongPageUrl(track);

  const rank = createElement(
    "span",
    "popular-rank",
    String(index + 1).padStart(2, "0")
  );

  if (track.cover) {
    const cover = createElement("img", "fresh-track-cover");
    cover.src = track.cover;
    cover.alt = `${track.title || "Song"} cover artwork`;
    cover.loading = "lazy";
    card.append(rank, cover);
  } else {
    const cover = createElement(
      "div",
      "fresh-track-cover",
      "♫"
    );

    cover.style.cssText = `
      display:flex;
      align-items:center;
      justify-content:center;
      color:#C49A59;
      font-size:24px;
    `;

    card.append(rank, cover);
  }

  const info = createElement("div", "fresh-track-info");

  info.append(
    createElement("h4", "", track.title || "Untitled song"),
    createElement("p", "", track.artist || "Unknown artist")
  );

  if (showViews) {
    info.append(
      createElement(
        "p",
        "fresh-track-meta",
        `${getPlayCount(track).toLocaleString()} views`
      )
    );
  } else {
    const date = track.uploadedAt
      ? new Date(Number(track.uploadedAt)).toLocaleDateString()
      : "Recently uploaded";

    info.append(
      createElement("p", "fresh-track-meta", date)
    );
  }

  const arrow = createElement("span", "fresh-track-arrow", "›");

  card.append(info, arrow);

  return card;
}

/* =========================================
   ZAMBIA FRESH LIST
   10 NEWEST RELEASES
========================================= */

function displayFreshList(items) {
  if (!freshListTracks) return;

  freshListTracks.innerHTML = "";

  const freshSongs = getNewestTracks(items);

  if (!freshSongs.length) {
    freshListTracks.innerHTML = `
      <div class="fresh-empty">
        No new releases available yet.
      </div>`;
    return;
  }

  freshSongs.forEach((track, index) => {
    freshListTracks.appendChild(
      createDiscoveryCard(track, index, false)
    );
  });
}

/* =========================================
   TRENDING NOW
   10 MOST VIEWED SONGS
========================================= */

function displayTrendingTracks(items) {
  if (!trendingTracks) return;

  trendingTracks.innerHTML = "";

  const trendingSongs = getTrendingTracks(items);

  if (!trendingSongs.length) {
    trendingTracks.innerHTML = `
      <div class="fresh-empty">
        No trending songs yet.
        Songs will appear here as genuine views are recorded.
      </div>`;
    return;
  }

  trendingSongs.forEach((track, index) => {
    trendingTracks.appendChild(
      createDiscoveryCard(track, index, true)
    );
  });
}

/* =========================================
   POPULAR SONGS TOP 10
========================================= */

function displayPopularTracks(items) {
  if (!popularTrackList) return;

  popularTrackList.innerHTML = "";

  const popularSongs = getTrendingTracks(items);

  if (!popularSongs.length) {
    popularTrackList.innerHTML = `
      <p class="popular-loading">
        No popular songs available yet.
      </p>`;
    return;
  }

  popularSongs.forEach((track, index) => {
    const card = createElement("a", "popular-card");
    card.href = getSongPageUrl(track);

    const rank = createElement(
      "span",
      "popular-rank",
      String(index + 1).padStart(2, "0")
    );

    const info = createElement("div", "popular-info");

    info.append(
      createElement("h3", "popular-title", track.title || "Untitled"),
      createElement("p", "popular-artist", track.artist || "Unknown artist"),
      createElement(
        "p",
        "popular-views",
        `${getPlayCount(track).toLocaleString()} views`
      )
    );

    if (track.cover) {
      const cover = createElement("img", "popular-cover");
      cover.src = track.cover;
      cover.alt = `${track.title || "Song"} cover artwork`;
      cover.loading = "lazy";
      card.append(rank, cover, info);
    } else {
      const placeholder = createElement(
        "div",
        "popular-cover",
        "♫"
      );

      placeholder.style.cssText = `
        display:flex;
        align-items:center;
        justify-content:center;
        color:#C49A59;
        font-size:24px;
      `;

      card.append(rank, placeholder, info);
    }

    card.appendChild(
      createElement("span", "popular-arrow", "›")
    );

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
    const coverLink = createElement("a");
    coverLink.href = getSongPageUrl(track);
    coverLink.style.display = "block";

    const cover = createElement("img");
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

  const title = createElement(
    "h3",
    "",
    track.title || "Untitled song"
  );

  const artist = createElement(
    "p",
    "",
    track.artist || "Unknown artist"
  );

  const audio = createElement("audio");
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
  credentials: "same-origin",
  headers: {
    "X-DZ-Visit": getDZVisitId()
  }
}
      );

      if (!response.ok) {
        throw new Error("Could not record featured song play.");
      }

      const result = await response.json();

      const updatedTrack = tracks.find(
        item => getSongId(item) === songId
      );

      if (updatedTrack && Number.isFinite(Number(result.views))) {
        updatedTrack.views = Number(result.views);

        displayPopularTracks(tracks);
        displayTrendingTracks(tracks);
      }

    } catch (error) {
      console.error("Featured play count error:", error);
      viewRequestSent = false;
    }
  });

  featured.append(title, artist, audio);

  const detailsLink = createElement("a", "button outline", "View song details");
  detailsLink.href = getSongPageUrl(track);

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
   LOAD MUSIC FROM EXISTING API
========================================= */

async function loadMusic() {
  try {
    const response = await fetch("/api/music", {
      cache: "no-store"
    });

    if (!response.ok) {
      throw new Error("Music could not load.");
    }

    const data = await response.json();

    tracks = Array.isArray(data.tracks)
      ? data.tracks
      : [];

    featuredKey = data.featuredKey || "";

    if (isGospelPage) {
      displayTracks(getVisibleTracks());
      return;
    }

    displayFeaturedMusic(tracks);
    displayTracks(tracks);
    displayFreshList(tracks);
    displayTrendingTracks(tracks);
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

    if (freshListTracks) {
      freshListTracks.innerHTML = `
        <div class="fresh-empty">
          Fresh releases are temporarily unavailable.
        </div>`;
    }

    if (trendingTracks) {
      trendingTracks.innerHTML = `
        <div class="fresh-empty">
          Trending songs are temporarily unavailable.
        </div>`;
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
   DEE ZAMBIA NEWS
   PUBLISHED ARTICLES
========================================= */

async function loadNews() {
  const newsContainer = document.getElementById("newsContainer");

  if (!newsContainer) return;

  newsContainer.innerHTML = `
    <div class="news-empty">
      <span>✦</span>
      <h3>Loading news...</h3>
      <p>Getting the latest stories for you.</p>
    </div>`;

  try {
    const response = await fetch("/api/news", {
      cache: "no-store"
    });

    if (!response.ok) {
      throw new Error("News could not load.");
    }

    const data = await response.json();

    const articles = Array.isArray(data.articles)
      ? data.articles
      : [];

    newsContainer.innerHTML = "";

    if (!articles.length) {
      newsContainer.innerHTML = `
        <div class="news-empty">
          <span>✦</span>
          <h3>News coming soon.</h3>
          <p>Stay connected for the latest music releases, artist updates and entertainment news.</p>
        </div>`;
      return;
    }

    articles.forEach(article => {
      const card = createElement("article", "news-card");

      if (article.cover) {
  const image = createElement("img");
  image.className = "news-card-image";

  image.src = new URL(
    article.cover,
    window.location.origin
  ).href;

  image.alt = `${article.title || "News"} cover image`;
  image.loading = "lazy";

  image.onerror = () => {
    console.error("News cover failed to load:", image.src);
    image.style.display = "none";
  };

  card.appendChild(image);
}

      const content = createElement("div", "news-card-content");

      const category = createElement(
        "span",
        "news-category",
        article.category || "News"
      );

      const dateValue = Number(article.publishedAt);
      const date = createElement(
        "span",
        "news-date",
        Number.isFinite(dateValue) && dateValue > 0
          ? new Date(dateValue).toLocaleDateString()
          : ""
      );

      const title = createElement(
        "h3",
        "",
        article.title || "Untitled article"
      );

      const excerpt = createElement(
        "p",
        "",
        article.excerpt || "Read the latest story from Dee Zambia."
      );

      const details = createElement("details", "news-details");

      const readMore = createElement(
        "summary",
        "news-read-more",
        "Read Full Article"
      );

      const fullContent = createElement(
        "p",
        "news-full-content",
        article.content || ""
      );

      fullContent.style.whiteSpace = "pre-wrap";

      details.append(readMore, fullContent);

      content.append(
        category,
        date,
        title,
        excerpt,
        details
      );

      card.appendChild(content);
      newsContainer.appendChild(card);
    });

  } catch (error) {
    console.error("NEWS loading error:", error);

    newsContainer.innerHTML = `
      <div class="news-empty">
        <span>✦</span>
        <h3>News temporarily unavailable.</h3>
        <p>Please try again later.</p>
      </div>`;
  }
}


/* =========================================
   START WEBSITE
========================================= */

loadMusic();
loadNews();
