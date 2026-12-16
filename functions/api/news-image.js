
export async function onRequestGet({ request, env }) {
  try {
    if (!env.MUSIC_BUCKET) {
      return new Response("News service unavailable.", {
        status: 500,
        headers: { "Cache-Control": "no-store" }
      });
    }

    const url = new URL(request.url);
    const id = url.searchParams.get("id");

    const uuid =
      /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;

    if (!id || !uuid.test(id)) {
      return new Response("Image not found.", {
        status: 404,
        headers: { "Cache-Control": "no-store" }
      });
    }

    const articleObject = await env.MUSIC_BUCKET.get(
      `news/articles/${id}.json`
    );

    if (!articleObject) {
      return new Response("Image not found.", {
        status: 404,
        headers: { "Cache-Control": "no-store" }
      });
    }

    let article;

    try {
      article = JSON.parse(await articleObject.text());
    } catch {
      return new Response("Image not found.", {
        status: 404,
        headers: { "Cache-Control": "no-store" }
      });
    }

    if (
      !article ||
      article.published !== true ||
      typeof article.coverKey !== "string"
    ) {
      return new Response("Image not found.", {
        status: 404,
        headers: { "Cache-Control": "no-store" }
      });
    }

    const match = article.coverKey.match(
      new RegExp(
        `^news/covers/${id}\\.(jpg|png|webp)$`,
        "i"
      )
    );

    if (!match) {
      return new Response("Image not found.", {
        status: 404,
        headers: { "Cache-Control": "no-store" }
      });
    }

    const image = await env.MUSIC_BUCKET.get(article.coverKey);

    if (!image) {
      return new Response("Image not found.", {
        status: 404,
        headers: { "Cache-Control": "no-store" }
      });
    }

    const contentTypes = {
      jpg: "image/jpeg",
      png: "image/png",
      webp: "image/webp"
    };

    return new Response(image.body, {
      headers: {
        "Content-Type": contentTypes[match[1].toLowerCase()],
        "Cache-Control": "public, max-age=3600",
        "X-Content-Type-Options": "nosniff"
      }
    });

  } catch (error) {
    console.error("News image error:", error);

    return new Response("Unable to load image.", {
      status: 500,
      headers: { "Cache-Control": "no-store" }
    });
  }
}
