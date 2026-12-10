
export async function onRequestGet({ env }) {
  try {
    if (!env.MUSIC_BUCKET) {
      return Response.json(
        { error: "Music storage is not configured." },
        { status: 500 }
      );
    }

    const listed = await env.MUSIC_BUCKET.list();

    const tracks = listed.objects
      .filter(object => /\.(mp3|wav)$/i.test(object.key))
      .map(object => ({
        title: object.key.replace(/\.[^/.]+$/, ""),
        artist: "Dee Zambia Music",
        url: `/api/stream/${encodeURIComponent(object.key)}`
      }));

    return Response.json({ tracks });

  } catch (error) {
    return Response.json(
      { error: "Unable to load music library." },
      { status: 500 }
    );
  }
}
