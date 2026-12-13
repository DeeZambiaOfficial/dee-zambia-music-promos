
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

    return Response.json({
      songId: id,
      views: result?.play_count || 0
    });

  } catch (error) {
    return Response.json(
      { error: "Unable to retrieve view count." },
      { status: 500 }
    );
  }
}

export async function onRequestPost({ params, env }) {
  try {
    const id = params.id;

    if (!/^[a-f0-9-]+$/i.test(id)) {
      return Response.json(
        { error: "Song not found." },
        { status: 404 }
      );
    }

    await env.PLAYS_DB.prepare(`
      INSERT INTO song_plays (song_id, play_count)
      VALUES (?, 1)
      ON CONFLICT(song_id)
      DO UPDATE SET play_count = play_count + 1
    `).bind(id).run();

    const result = await env.PLAYS_DB.prepare(
      "SELECT play_count FROM song_plays WHERE song_id = ?"
    ).bind(id).first();

    return Response.json({
      songId: id,
      views: result.play_count
    });

  } catch (error) {
    return Response.json(
      { error: "Unable to record view." },
      { status: 500 }
    );
  }
}
