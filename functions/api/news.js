
export async function onRequestGet({ env }) {
  try {
    if (!env.MUSIC_BUCKET) {
      return Response.json(
        { error: "News service is unavailable." },
        {
          status: 500,
          headers: { "Cache-Control": "no-store" }
        }
      );
    }

    const prefix = "news/articles/";
    const articles = [];
    let cursor;

    // Read news articles from the dedicated R2 folder.
    do {
      const listed = await env.MUSIC_BUCKET.list(
        cursor
          ? { prefix, cursor }
          : { prefix }
      );

      const files = listed.objects.filter(object =>
        /^news\/articles\/[a-f0-9-]{36}\.json$/i.test(object.key)
      );

      const results = await Promise.all(
        files.map(async object => {
          const stored = await env.MUSIC_BUCKET.get(object.key);

          if (!stored) return null;

          try {
            const article = JSON.parse(await stored.text());

            if (
              !article ||
              typeof article !== "object" ||
              Array.isArray(article) ||
              article.published !== true
            ) {
              return null;
            }

            const id = object.key
              .slice(prefix.length)
              .replace(/\.json$/i, "");

            const title =
              typeof article.title === "string"
                ? article.title.trim().slice(0, 120)
                : "";

            const excerpt =
              typeof article.excerpt === "string"
                ? article.excerpt.trim().slice(0, 300)
                : "";

            const content =
              typeof article.content === "string"
                ? article.content.slice(0, 10000)
                : "";

            const category =
              typeof article.category === "string"
                ? article.category.trim().slice(0, 40)
                : "News";

            const publishedAt =
              Number.isFinite(article.publishedAt)
                ? article.publishedAt
                : 0;

            if (!title || !content) return null;

            // Only accept cover keys belonging to the NEWS folder.
            const validCover =
              typeof article.coverKey === "string" &&
              new RegExp(
                `^news/covers/${id}\\.(jpg|png|webp)$`,
                "i"
              ).test(article.coverKey);

            return {
              id,
              title,
              excerpt,
              content,
              category,
              publishedAt,
              cover: validCover
                ? `/api/news-image?id=${encodeURIComponent(id)}`
                : ""
            };

          } catch {
            return null;
          }
        })
      );

      articles.push(...results.filter(Boolean));

      cursor = listed.truncated
        ? listed.cursor
        : undefined;

    } while (cursor);

    // Newest published articles first.
    articles.sort(
      (a, b) => b.publishedAt - a.publishedAt
    );

    return Response.json(
      { articles },
      {
        headers: {
          "Cache-Control": "no-store"
        }
      }
    );

  } catch (error) {
    console.error("News loading error:", error);

    return Response.json(
      { error: "Unable to load news." },
      {
        status: 500,
        headers: {
          "Cache-Control": "no-store"
        }
      }
    );
  }
}
