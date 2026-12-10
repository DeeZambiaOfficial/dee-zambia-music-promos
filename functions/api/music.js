export async function onRequestGet({ env }) {
  try {
    const listed = await env.MUSIC_BUCKET.list();

    const tracks = listed.objects
      .filter(object => /\.(mp3|wav)$/i.test(object.key))
      .map(object => ({
        title: object.key.replace(/\.[^/.]+$/, ""),
        artist: "Dee Zambia Music",
        url: `/api/stream?key=${encodeURIComponent(object.key)}`,
        downloadUrl: `/api/stream?key=${encodeURIComponent(object.key)}&download=1`
      }));

    return Response.json({ tracks });
  } catch (error) {
    return Response.json(
      { error: "Unable to load music library." },
      { status: 500 }
    );
  }
}
