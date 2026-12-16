
import { verifyAdminSession } from "../../_utils/admin-auth.js";

const PREFIX = "news/articles/";
const COVER_PREFIX = "news/covers/";
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

const noStore = {
  "Cache-Control": "no-store"
};

function validId(id) {
  return typeof id === "string" &&
    /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(id);
}

function jsonError(message, status = 400) {
  return Response.json(
    { error: message },
    { status, headers: noStore }
  );
}

async function readImage(file) {
  if (!(file instanceof File) || !file.size) {
    throw new Error("Please select a valid cover image.");
  }

  if (file.size > MAX_IMAGE_SIZE) {
    throw new Error("Cover image must be smaller than 5 MB.");
  }

  const types = {
    "image/jpeg": {
      extension: "jpg",
      valid: bytes =>
        bytes[0] === 0xFF &&
        bytes[1] === 0xD8 &&
        bytes[2] === 0xFF
    },
    "image/png": {
      extension: "png",
      valid: bytes =>
        bytes[0] === 0x89 &&
        bytes[1] === 0x50 &&
        bytes[2] === 0x4E &&
        bytes[3] === 0x47 &&
        bytes[4] === 0x0D &&
        bytes[5] === 0x0A &&
        bytes[6] === 0x1A &&
        bytes[7] === 0x0A
    },
    "image/webp": {
      extension: "webp",
      valid: bytes =>
        bytes[0] === 0x52 &&
        bytes[1] === 0x49 &&
        bytes[2] === 0x46 &&
        bytes[3] === 0x46 &&
        bytes[8] === 0x57 &&
        bytes[9] === 0x45 &&
        bytes[10] === 0x42 &&
        bytes[11] === 0x50
    }
  };

  const type = types[file.type];

  if (!type) {
    throw new Error("Cover must be JPG, PNG or WebP.");
  }

  const header = new Uint8Array(
    await file.slice(0, 12).arrayBuffer()
  );

  if (!type.valid(header)) {
    throw new Error("The cover file does not match its image format.");
  }

  return type.extension;
}

function validCoverKey(key, id) {
  return typeof key === "string" &&
    new RegExp(
      `^${COVER_PREFIX}${id}\\.(jpg|png|webp)$`,
      "i"
    ).test(key);
}

// GET: Load all articles for the authenticated admin.
export async function onRequestGet({ request, env }) {
  try {
    if (!env.MUSIC_BUCKET) {
      return jsonError("News storage is unavailable.", 500);
    }

    if (!(await verifyAdminSession(request, env))) {
      return jsonError("Please log in again.", 401);
    }

    const articles = [];
    let cursor;

    do {
      const listed = await env.MUSIC_BUCKET.list(
        cursor
          ? { prefix: PREFIX, cursor }
          : { prefix: PREFIX }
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
              Array.isArray(article)
            ) {
              return null;
            }

            const id = object.key
              .slice(PREFIX.length)
              .replace(/\.json$/i, "");

            return {
              id,
              title: typeof article.title === "string" ? article.title : "",
              excerpt: typeof article.excerpt === "string" ? article.excerpt : "",
              content: typeof article.content === "string" ? article.content : "",
              category: typeof article.category === "string" ? article.category : "News",
              published: article.published === true,
              publishedAt: Number.isFinite(article.publishedAt)
                ? article.publishedAt
                : null,
              createdAt: Number.isFinite(article.createdAt)
                ? article.createdAt
                : 0,
              updatedAt: Number.isFinite(article.updatedAt)
                ? article.updatedAt
                : 0,
              cover: validCoverKey(article.coverKey, id)
                ? `/api/news-image?id=${encodeURIComponent(id)}`
                : ""
            };
          } catch {
            return null;
          }
        })
      );

      articles.push(...results.filter(Boolean));

      cursor = listed.truncated ? listed.cursor : undefined;
    } while (cursor);

    articles.sort((a, b) => b.updatedAt - a.updatedAt);

    return Response.json(
      { articles },
      { headers: noStore }
    );

  } catch (error) {
    console.error("Admin news loading error:", error);
    return jsonError("Unable to load news articles.", 500);
  }
}

// POST: Create a new article.
export async function onRequestPost({ request, env }) {
  const uploadedKeys = [];

  try {
    if (!env.MUSIC_BUCKET) {
      return jsonError("News storage is unavailable.", 500);
    }

    if (!(await verifyAdminSession(request, env))) {
      return jsonError("Please log in again.", 401);
    }

    if (!request.headers.get("content-type")?.toLowerCase().startsWith("multipart/form-data")) {
      return jsonError("Invalid news upload request.", 415);
    }

    const length = Number(request.headers.get("content-length"));

    if (Number.isFinite(length) && length > 7 * 1024 * 1024) {
      return jsonError("News upload is too large.", 413);
    }

    const form = await request.formData();

    const titleValue = form.get("title");
    const excerptValue = form.get("excerpt");
    const contentValue = form.get("content");
    const categoryValue = form.get("category");
    const publishedValue = form.get("published");

    if (
      typeof titleValue !== "string" ||
      typeof excerptValue !== "string" ||
      typeof contentValue !== "string" ||
      typeof categoryValue !== "string"
    ) {
      return jsonError("Invalid article details.");
    }

    const title = titleValue.trim();
    const excerpt = excerptValue.trim();
    const content = contentValue.trim();
    const category = categoryValue.trim() || "News";

    if (!title || !content) {
      return jsonError("Please enter an article title and content.");
    }

    if (
      title.length > 120 ||
      excerpt.length > 300 ||
      content.length > 10000 ||
      category.length > 40
    ) {
      return jsonError("Please shorten the article details.");
    }

    if (
      publishedValue !== null &&
      publishedValue !== "true" &&
      publishedValue !== "false"
    ) {
      return jsonError("Invalid publication status.");
    }

    const published = publishedValue === "true";
    const id = crypto.randomUUID();
    const now = Date.now();

    let coverKey = null;
    const cover = form.get("cover");

    if (cover !== null && !(cover instanceof File)) {
      return jsonError("Invalid cover upload.");
    }

    if (cover instanceof File && cover.size > 0) {
      const extension = await readImage(cover);
      coverKey = `${COVER_PREFIX}${id}.${extension}`;

      await env.MUSIC_BUCKET.put(coverKey, cover.stream(), {
        httpMetadata: {
          contentType: cover.type
        }
      });

      uploadedKeys.push(coverKey);
    }

    const article = {
      title,
      excerpt,
      content,
      category,
      published,
      publishedAt: published ? now : null,
      createdAt: now,
      updatedAt: now,
      coverKey
    };

    const articleKey = `${PREFIX}${id}.json`;

    await env.MUSIC_BUCKET.put(
      articleKey,
      JSON.stringify(article),
      {
        httpMetadata: {
          contentType: "application/json"
        }
      }
    );

    uploadedKeys.push(articleKey);

    return Response.json(
      {
        success: true,
        message: "News article created successfully.",
        id
      },
      { headers: noStore }
    );

  } catch (error) {
    if (env.MUSIC_BUCKET && uploadedKeys.length) {
      await Promise.allSettled(
        uploadedKeys.map(key => env.MUSIC_BUCKET.delete(key))
      );
    }

    if (
      error.message === "Please select a valid cover image." ||
      error.message === "Cover image must be smaller than 5 MB." ||
      error.message === "Cover must be JPG, PNG or WebP." ||
      error.message === "The cover file does not match its image format."
    ) {
      return jsonError(error.message);
    }

    console.error("News creation error:", error);
    return jsonError("Unable to create news article.", 500);
  }
}

// PUT: Update an existing article.
export async function onRequestPut({ request, env }) {
  let newCoverKey = null;

  try {
    if (!env.MUSIC_BUCKET) {
      return jsonError("News storage is unavailable.", 500);
    }

    if (!(await verifyAdminSession(request, env))) {
      return jsonError("Please log in again.", 401);
    }

    if (!request.headers.get("content-type")?.toLowerCase().startsWith("multipart/form-data")) {
      return jsonError("Invalid news update request.", 415);
    }

    const length = Number(request.headers.get("content-length"));

    if (Number.isFinite(length) && length > 7 * 1024 * 1024) {
      return jsonError("News upload is too large.", 413);
    }

    const form = await request.formData();
    const id = form.get("id");

    if (!validId(id)) {
      return jsonError("Invalid article ID.");
    }

    const articleKey = `${PREFIX}${id}.json`;
    const existing = await env.MUSIC_BUCKET.get(articleKey);

    if (!existing) {
      return jsonError("Article not found.", 404);
    }

    const oldArticle = JSON.parse(await existing.text());

    if (
      !oldArticle ||
      typeof oldArticle !== "object" ||
      Array.isArray(oldArticle)
    ) {
      return jsonError("Article data is invalid.", 500);
    }

    const titleValue = form.get("title");
    const excerptValue = form.get("excerpt");
    const contentValue = form.get("content");
    const categoryValue = form.get("category");
    const publishedValue = form.get("published");

    if (
      typeof titleValue !== "string" ||
      typeof excerptValue !== "string" ||
      typeof contentValue !== "string" ||
      typeof categoryValue !== "string"
    ) {
      return jsonError("Invalid article details.");
    }

    if (
      publishedValue !== "true" &&
      publishedValue !== "false"
    ) {
      return jsonError("Invalid publication status.");
    }

    const title = titleValue.trim();
    const excerpt = excerptValue.trim();
    const content = contentValue.trim();
    const category = categoryValue.trim() || "News";

    if (!title || !content) {
      return jsonError("Please enter an article title and content.");
    }

    if (
      title.length > 120 ||
      excerpt.length > 300 ||
      content.length > 10000 ||
      category.length > 40
    ) {
      return jsonError("Please shorten the article details.");
    }

    const published = publishedValue === "true";
    const now = Date.now();

    let coverKey = validCoverKey(oldArticle.coverKey, id)
      ? oldArticle.coverKey
      : null;

    const cover = form.get("cover");

    if (cover !== null && !(cover instanceof File)) {
      return jsonError("Invalid cover upload.");
    }

    if (cover instanceof File && cover.size > 0) {
      const extension = await readImage(cover);
      newCoverKey = `${COVER_PREFIX}${id}.${extension}`;

      await env.MUSIC_BUCKET.put(newCoverKey, cover.stream(), {
        httpMetadata: {
          contentType: cover.type
        }
      });

      coverKey = newCoverKey;
    }

    const article = {
      title,
      excerpt,
      content,
      category,
      published,
      publishedAt: published
        ? (
            oldArticle.published === true &&
            Number.isFinite(oldArticle.publishedAt)
              ? oldArticle.publishedAt
              : now
          )
        : null,
      createdAt: Number.isFinite(oldArticle.createdAt)
        ? oldArticle.createdAt
        : now,
      updatedAt: now,
      coverKey
    };

    await env.MUSIC_BUCKET.put(
      articleKey,
      JSON.stringify(article),
      {
        httpMetadata: {
          contentType: "application/json"
        }
      }
    );

    // Remove the previous cover only after the article update succeeds.
    if (
      newCoverKey &&
      validCoverKey(oldArticle.coverKey, id) &&
      oldArticle.coverKey !== newCoverKey
    ) {
      await env.MUSIC_BUCKET.delete(oldArticle.coverKey);
    }

    return Response.json(
      {
        success: true,
        message: "News article updated successfully."
      },
      { headers: noStore }
    );

  } catch (error) {
    console.error("News update error:", error);

    return jsonError(
      error.message === "Cover image must be smaller than 5 MB." ||
      error.message === "Cover must be JPG, PNG or WebP." ||
      error.message === "The cover file does not match its image format."
        ? error.message
        : "Unable to update news article.",
      error.message === "Cover image must be smaller than 5 MB." ||
      error.message === "Cover must be JPG, PNG or WebP." ||
      error.message === "The cover file does not match its image format."
        ? 400
        : 500
    );
  }
}

// DELETE: Remove an article and its cover image.
export async function onRequestDelete({ request, env }) {
  try {
    if (!env.MUSIC_BUCKET) {
      return jsonError("News storage is unavailable.", 500);
    }

    if (!(await verifyAdminSession(request, env))) {
      return jsonError("Please log in again.", 401);
    }

    let body;

    try {
      body = await request.json();
    } catch {
      return jsonError("Invalid delete request.");
    }

    const id = body?.id;

    if (!validId(id)) {
      return jsonError("Invalid article ID.");
    }

    const articleKey = `${PREFIX}${id}.json`;
    const existing = await env.MUSIC_BUCKET.get(articleKey);

    if (!existing) {
      return jsonError("Article not found.", 404);
    }

    let article = {};

    try {
      article = JSON.parse(await existing.text());
    } catch {
      // The article record is damaged; remove the record itself.
    }

    await env.MUSIC_BUCKET.delete(articleKey);

    if (validCoverKey(article.coverKey, id)) {
      await env.MUSIC_BUCKET.delete(article.coverKey);
    }

    return Response.json(
      {
        success: true,
        message: "News article deleted successfully."
      },
      { headers: noStore }
    );

  } catch (error) {
    console.error("News deletion error:", error);
    return jsonError("Unable to delete news article.", 500);
  }
}
