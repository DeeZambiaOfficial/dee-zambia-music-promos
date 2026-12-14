
export async function onRequestGet({ env }) {
  try {
    if (!env.MUSIC_BUCKET || !env.PLAYS_DB) {
      return Response.json(
        { error: "Music services are unavailable." },
        {
          status: 500,
          headers: { "Cache-Control": "no-store" }
        }
      );
    }

    const uuid =
      "[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}";

    // List all valid audio files from storage.
    const audioFiles = [];
    let cursor;

    do {
      const listed = await env.MUSIC_BUCKET.list(
        cursor ? { cursor } : {}
      );

      audioFiles.push(
        ...listed.objects.filter(object =>
          new RegExp(`^${uuid}\\.(mp3|wav)$`, "i").test(object.key)
        )
      );

      cursor = listed.truncated ? listed.cursor : undefined;

    } while (cursor);

    // Load play counts in one database request.
    const playData = await env.PLAYS_DB.prepare(
      "SELECT song_id, play_count FROM song_plays"
    ).all();

    const playCounts = new Map(
      (playData.results || []).map(row => [
        row.song_id,
        row.play_count
      ])
    );

    // Build the public song list.
    const tracks = await Promise.all(
      audioFiles.map(async object => {
        const metadata = await env.MUSIC_BUCKET.get(
          `${object.key}.json`
        );

        let details = {};

        if (metadata) {
          try {
            const parsed = JSON.parse(await metadata.text());

            if (
              parsed &&
              typeof parsed === "object" &&
              !Array.isArray(parsed)
            ) {
              details = parsed;
            }
          } catch {
            // Use default details if metadata is damaged.
          }
        }

        const encodedKey = encodeURIComponent(object.key);
        const songId = object.key.replace(/\.[^/.]+$/, "");
        const defaultTitle = songId;

        const title =
          typeof details.title === "string" &&
          details.title.trim()
            ? details.title.trim().slice(0, 100)
            : defaultTitle;

        const artist =
          typeof details.artist === "string" &&
          details.artist.trim()
            ? details.artist.trim().slice(0, 100)
            : "Dee Zambia Music";

        const bio =
          typeof details.bio === "string"
            ? details.bio.slice(0, 1000)
            : "";

        // Only expose cover images belonging to this song.
        const escapedKey = object.key.replace(
          /[.*+?^${}()|[\]\\]/g,
          "\\$&"
        );

        const coverPattern = new RegExp(
          `^${escapedKey}\\.cover\\.(?:${uuid}\\.)?(jpg|png|webp)$`,
          "i"
        );

        const cover =
          typeof details.coverKey === "string" &&
          coverPattern.test(details.coverKey)
            ? `/api/stream?key=${encodeURIComponent(details.coverKey)}`
            : "";

        const views = playCounts.get(songId) || 0;

        return {
          key: object.key,
          title,
          artist,
          views,
          bio,
          cover,
          url: `/api/stream?key=${encodedKey}`,
          downloadUrl: `/api/stream?key=${encodedKey}&download=1&filename=${encodeURIComponent(title)}`
        };
      })
    );

    // Accept a featured song only if it exists in the library.
    const audioKeys = new Set(
      audioFiles.map(object => object.key)
    );

    let featuredKey = "";

    const featuredFile = await env.MUSIC_BUCKET.get(
      "_settings/featured.json"
    );

    if (featuredFile) {
      try {
        const settings = JSON.parse(await featuredFile.text());

        if (
          settings &&
          typeof settings === "object" &&
          !Array.isArray(settings) &&
          typeof settings.key === "string" &&
          audioKeys.has(settings.key)
        ) {
          featuredKey = settings.key;
        }
      } catch {
        // Ignore invalid featured-song settings.
      }
    }

    return Response.json(
      { tracks, featuredKey },
      {
        headers: {
          "Cache-Control": "no-store"
        }
      }
    );

  } catch (error) {
    return Response.json(
      { error: "Unable to load music library." },
      {
        status: 500,
        headers: {
          "Cache-Control": "no-store"
        }
      }
    );
  }
}
