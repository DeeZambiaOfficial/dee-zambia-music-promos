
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
          } catch (error) {}
        }

        const encodedKey = encodeURIComponent(object.key);

        return {
          key: object.key,
          title: details.title || object.key.replace(/\.[^/.]+$/, ""),
          artist: details.artist || "Dee Zambia Music",
          bio: details.bio || "",
          cover: details.coverKey
            ? `/api/stream?key=${encodeURIComponent(details.coverKey)}`
            : "",
          url: `/api/stream?key=${encodedKey}`,
          downloadUrl: `/api/stream?key=${encodedKey}&download=1&filename=${encodeURIComponent(details.title || object.key.replace(/\.[^/.]+$/, ""))}`
        };
      })
    );

    let featuredKey = "";

    const featuredFile = await env.MUSIC_BUCKET.get(
      "_settings/featured.json"
    );

    if (featuredFile) {
      try {
        const settings = JSON.parse(await featuredFile.text());
        featuredKey = settings.key || "";
      } catch (error) {}
    }

    return Response.json({ tracks, featuredKey });

  } catch (error) {
    return Response.json(
      { error: "Unable to load music library." },
      { status: 500 }
    );
  }
}
