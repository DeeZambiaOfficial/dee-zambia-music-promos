
export async function onRequestGet({ env }) {
  try {
    const listed = await env.MUSIC_BUCKET.list();

    const audioFiles = listed.objects.filter(object =>
      /\.(mp3|wav)$/i.test(object.key)
    );

    const tracks = await Promise.all(
      audioFiles.map(async object => {
        const metadata = await env.MUSIC_BUCKET.get(
          `${object.key}.json`
        );

        let details = {};

        if (metadata) {
          try {
            details = JSON.parse(await metadata.text());
          } catch (error) {
            details = {};
          }
        }

        const encodedKey = encodeURIComponent(object.key);

        return {
          title: details.title || object.key.replace(/\.[^/.]+$/, ""),
          artist: details.artist || "Dee Zambia Music",
          bio: details.bio || "",
          cover: details.coverKey
            ? `/api/stream?key=${encodeURIComponent(details.coverKey)}`
            : "",
          url: `/api/stream?key=${encodedKey}`,
          downloadUrl: `/api/stream?key=${encodedKey}&download=1`
        };
      })
    );

    return Response.json({ tracks });
  } catch (error) {
    return Response.json(
      { error: "Unable to load music library." },
      { status: 500 }
    );
  }
}
