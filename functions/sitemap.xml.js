
export async function onRequestGet({ env, request }) {
  try {
    const origin = new URL(request.url).origin;
    const listed = await env.MUSIC_BUCKET.list();

    const audioFiles = listed.objects.filter(object =>
      /\.(mp3|wav)$/i.test(object.key)
    );

    const urls = await Promise.all(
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

        const id = object.key.replace(/\.(mp3|wav)$/i, "");

        return `
  <url>
    <loc>${origin}/song/${id}</loc>
    <changefreq>weekly</changefreq>
  </url>`;
      })
    );

    const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${origin}/</loc>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
  </url>
  ${urls.join("")}
</urlset>`;

    return new Response(sitemap, {
      headers: {
        "Content-Type": "application/xml; charset=UTF-8",
        "Cache-Control": "public, max-age=300"
      }
    });
  } catch (error) {
    return new Response("Unable to generate sitemap.", {
      status: 500
    });
  }
}
