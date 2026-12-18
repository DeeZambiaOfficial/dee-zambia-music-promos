
const PREFIX = "videos/items/";

const noStore = {
  "Cache-Control": "no-store"
};

export async function onRequestGet({ env }) {
  try {
    if (!env.MUSIC_BUCKET) {
      return Response.json(
        { error: "Video storage is unavailable." },
        { status: 500, headers: noStore }
      );
    }

    const videos = [];
    let cursor;

    do {
      const listed = await env.MUSIC_BUCKET.list(
        cursor
          ? { prefix: PREFIX, cursor }
          : { prefix: PREFIX }
      );

      const files = listed.objects.filter(object =>
        /^videos\/items\/[a-f0-9-]{8}-[a-f0-9-]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}\.json$/i.test(object.key)
      );

      const results = await Promise.all(
        files.map(async object => {
          const stored = await env.MUSIC_BUCKET.get(object.key);

          if (!stored) return null;

          try {
            const video = JSON.parse(await stored.text());

            if (
              !video ||
              typeof video !== "object" ||
              Array.isArray(video) ||
              video.published !== true ||
              typeof video.title !== "string" ||
              typeof video.youtubeId !== "string" ||
              !/^[a-zA-Z0-9_-]{11}$/.test(video.youtubeId)
            ) {
              return null;
            }

            const id = object.key
              .slice(PREFIX.length)
              .replace(/\.json$/i, "");

            return {
              id,
              title: video.title,
              description: typeof video.description === "string"
                ? video.description
                : "",
              youtubeId: video.youtubeId,
              createdAt: Number.isFinite(video.createdAt)
                ? video.createdAt
                : 0
            };
          } catch {
            return null;
          }
        })
      );

      videos.push(...results.filter(Boolean));

      cursor = listed.truncated ? listed.cursor : undefined;
    } while (cursor);

    videos.sort((a, b) => b.createdAt - a.createdAt);

    return Response.json(
      { videos },
      { headers: noStore }
    );

  } catch (error) {
    console.error("Public videos loading error:", error);

    return Response.json(
      { error: "Unable to load videos." },
      { status: 500, headers: noStore }
    );
  }
}
