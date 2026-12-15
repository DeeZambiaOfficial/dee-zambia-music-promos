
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

    // Load play counts.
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

        const title =
          typeof details.title === "string" &&
          details.title.trim()
            ? details.title.trim().slice(0, 100)
            : songId;

        const artist =
          typeof details.artist === "string" &&
          details.artist.trim()
            ? details.artist.trim().slice(0, 100)
            : "Dee Zambia Music";

        const bio =
          typeof details.bio === "string"
            ? details.bio.slice(0, 1000)
            : "";
        const tags = Array.isArray(details.tags)
  ? [...new Set(
      details.tags
        .filter(tag => typeof tag === "string")
        .map(tag => tag.trim())
        .filter(tag => tag.length > 0 && tag.length <= 40)
        .map(tag => tag.slice(0, 40))
    )].slice(0, 30)
  : [];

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

        // R2 upload date, expressed as Unix milliseconds.
        const uploadedAt = object.uploaded
          ? new Date(object.uploaded).getTime()
          : 0;

        return {
          key: object.key,
title,
artist,
views,
bio,
tags,
cover,

          uploadedAt: Number.isFinite(uploadedAt)
            ? uploadedAt
            : 0,
          url: `/api/stream?key=${encodedKey}`,
          downloadUrl: `/api/stream?key=${encodedKey}&download=1&filename=${encodeURIComponent(title)}`
        };
      })
    );

    // Sort newest uploads first.
    tracks.sort((a, b) => b.uploadedAt - a.uploadedAt);

    // Validate the featured song and its 48-hour expiry.
    const audioKeys = new Set(
      audioFiles.map(object => object.key)
    );

    let featuredKey = "";
    let featuredExpiresAt = null;

    const featuredFile = await env.MUSIC_BUCKET.get(
      "_settings/featured.json"
    );

    if (featuredFile) {
      try {
        const settings = JSON.parse(
          await featuredFile.text()
        );

        const validSettings =
          settings &&
          typeof settings === "object" &&
          !Array.isArray(settings) &&
          typeof settings.key === "string" &&
          Number.isFinite(settings.featuredAt) &&
          Number.isFinite(settings.expiresAt) &&
          settings.expiresAt > settings.featuredAt &&
          settings.expiresAt - settings.featuredAt ===
            48 * 60 * 60 * 1000;

        if (
          validSettings &&
          settings.expiresAt > Date.now() &&
          audioKeys.has(settings.key)
        ) {
          featuredKey = settings.key;
          featuredExpiresAt = settings.expiresAt;

        } else {
          await env.MUSIC_BUCKET.delete(
            "_settings/featured.json"
          );
        }

      } catch {
        await env.MUSIC_BUCKET.delete(
          "_settings/featured.json"
        );
      }
    }

    return Response.json(
      {
        tracks,
        featuredKey,
        featuredExpiresAt
      },
      {
        headers: {
          "Cache-Control": "no-store"
        }
      }
    );

  } catch (error) {
    console.error("Music library error:", error);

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
