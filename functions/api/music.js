
export async function onRequestGet({ env }) {
  try {
    
const audioFiles = [];
let cursor;

do {
  const listed = await env.MUSIC_BUCKET.list(
    cursor ? { cursor } : {}
  );

  audioFiles.push(
    ...listed.objects.filter(object =>
      /\.(mp3|wav)$/i.test(object.key)
    )
  );

  cursor = listed.truncated ? listed.cursor : undefined;

} while (cursor);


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
        const songId = object.key.replace(/\.[^/.]+$/, "");

const playData = await env.PLAYS_DB.prepare(
  "SELECT play_count FROM song_plays WHERE song_id = ?"
).bind(songId).first();

const views = playData?.play_count || 0;

        return {
          key: object.key,
          title: details.title || object.key.replace(/\.[^/.]+$/, ""),
          artist: details.artist || "Dee Zambia Music",
          views: views,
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
