
const SITE_URL = "https://deezambiamusicpromos.com";

function escapeXml(value) {
  return String(value).replace(/[<>&'"]/g, char => ({
    "<": "&lt;",
    ">": "&gt;",
    "&": "&amp;",
    "'": "&apos;",
    '"': "&quot;"
  })[char]);
}

export async function onRequestGet({ env }) {
  try {
    if (!env.MUSIC_BUCKET) {
      throw new Error("Music storage is unavailable.");
    }

    const songIds = new Set();
    let cursor;

    do {
      const options = cursor ? { cursor } : {};
      const listed = await env.MUSIC_BUCKET.list(options);

      for (const object of listed.objects) {
        if (!/\.(mp3|wav)$/i.test(object.key)) continue;

        const id = object.key.replace(/\.(mp3|wav)$/i, "");

        songIds.add(id);
      }

      cursor = listed.truncated ? listed.cursor : undefined;
    } while (cursor);

    const songUrls = [...songIds].map(id => `
  <url>
    <loc>${escapeXml(SITE_URL)}/song/${encodeURIComponent(id)}</loc>
    <changefreq>weekly</changefreq>
  </url>`);

    const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${SITE_URL}/</loc>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
  </url>
  ${songUrls.join("")}
</urlset>`;

    return new Response(sitemap, {
      headers: {
        "Content-Type": "application/xml; charset=UTF-8",
        "Cache-Control": "public, max-age=300"
      }
    });
  } catch (error) {
    console.error("Sitemap generation failed:", error);

    return new Response("Unable to generate sitemap.", {
      status: 500,
      headers: {
        "Cache-Control": "no-store"
      }
    });
  }
}
