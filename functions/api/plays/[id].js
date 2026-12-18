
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

    const mp3 = await env.MUSIC_BUCKET.head(`${id}.mp3`);
    const wav = mp3 ? null : await env.MUSIC_BUCKET.head(`${id}.wav`);

    if (!mp3 && !wav) {
      return Response.json(
        { error: "Song not found." },
        { status: 404 }
      );
    }

    // Get the current website visit ID.
    const visitId = request.headers.get("X-DZ-Visit");

    if (!visitId || !/^[a-f0-9-]{36}$/i.test(visitId)) {
      return Response.json(
        { error: "Invalid visit session." },
        { status: 400 }
      );
    }

    // Count only the first play of this song per visit.
    const counted = await env.PLAYS_DB.prepare(`
      INSERT INTO song_view_visitors
        (song_id, visitor_id, last_viewed)
      VALUES (?, ?, ?)
      ON CONFLICT(song_id, visitor_id)
      DO NOTHING
      RETURNING visitor_id
    `).bind(id, visitId, Date.now()).first();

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

    return Response.json(
      {
        songId: id,
        views: result?.play_count || 0,
        counted: !!counted
      },
      {
        headers: { "Cache-Control": "no-store" }
      }
    );

  } catch (error) {
    return Response.json(
      { error: "Unable to record view." },
      { status: 500 }
    );
  }
}
