
export async function onRequestGet({ params, env }) {
  try {
    const id = params.id;

    if (!/^[a-f0-9-]+$/i.test(id)) {
      return Response.json(
        { error: "Song not found." },
        { status: 404 }
      );
    }

    const result = await env.PLAYS_DB.prepare(
      "SELECT play_count FROM song_plays WHERE song_id = ?"
    ).bind(id).first();

    return Response.json(
      {
        songId: id,
        views: result?.play_count || 0
      },
      {
        headers: { "Cache-Control": "no-store" }
      }
    );

  } catch (error) {
    return Response.json(
      { error: "Unable to retrieve view count." },
      { status: 500 }
    );
  }
}

export async function onRequestPost({ params, request, env }) {
  try {
    const id = params.id;

    if (!/^[a-f0-9-]+$/i.test(id)) {
      return Response.json(
        { error: "Song not found." },
        { status: 404 }
      );
    }

    // Confirm that the requested song exists.
    const mp3 = await env.MUSIC_BUCKET.head(`${id}.mp3`);
    const wav = mp3 ? null : await env.MUSIC_BUCKET.head(`${id}.wav`);

    if (!mp3 && !wav) {
      return Response.json(
        { error: "Song not found." },
        { status: 404 }
      );
    }

    // Read the anonymous visitor cookie.
    const cookies = request.headers.get("Cookie") || "";
    const match = cookies.match(
      /(?:^|;\s*)dz_visitor=([a-f0-9-]{36})(?:;|$)/i
    );

    const visitorId = match
      ? match[1]
      : crypto.randomUUID();

    const isNewVisitor = !match;

    const now = Date.now();
    const cutoff = now - (24 * 60 * 60 * 1000);

    // Count this visitor only once per song every 24 hours.
    const counted = await env.PLAYS_DB.prepare(`
      INSERT INTO song_view_visitors
        (song_id, visitor_id, last_viewed)
      VALUES (?, ?, ?)
      ON CONFLICT(song_id, visitor_id)
      DO UPDATE SET last_viewed = excluded.last_viewed
      WHERE song_view_visitors.last_viewed <= ?
      RETURNING visitor_id
    `).bind(id, visitorId, now, cutoff).first();

    // Increase the public play count only when eligible.
    if (counted) {
      await env.PLAYS_DB.prepare(`
        INSERT INTO song_plays (song_id, play_count)
        VALUES (?, 1)
        ON CONFLICT(song_id)
        DO UPDATE SET play_count = play_count + 1
      `).bind(id).run();
    }

    const result = await env.PLAYS_DB.prepare(
      "SELECT play_count FROM song_plays WHERE song_id = ?"
    ).bind(id).first();

    const headers = new Headers({
      "Cache-Control": "no-store"
    });

    if (isNewVisitor) {
      headers.set(
        "Set-Cookie",
        `dz_visitor=${visitorId}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=31536000`
      );
    }

    return Response.json(
      {
        songId: id,
        views: result?.play_count || 0
      },
      { headers }
    );

  } catch (error) {
    return Response.json(
      { error: "Unable to record view." },
      { status: 500 }
    );
  }
}
