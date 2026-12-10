
export async function onRequestPost({ request, env }) {
  try {
    if (!env.ADMIN_PASSWORD) {
      return Response.json(
        { error: "Admin password is not configured." },
        { status: 500 }
      );
    }

    const form = await request.formData();
    const password = form.get("password");
    const title = String(form.get("title") || "").trim();
    const artist = String(form.get("artist") || "").trim();
    const file = form.get("file");

    if (password !== env.ADMIN_PASSWORD) {
      return Response.json(
        { error: "Incorrect password." },
        { status: 401 }
      );
    }

    if (!title || !artist) {
      return Response.json(
        { error: "Please enter the song title and artist." },
        { status: 400 }
      );
    }

    if (
      title.length > 100 ||
      artist.length > 100
    ) {
      return Response.json(
        { error: "Title and artist must be under 100 characters." },
        { status: 400 }
      );
    }

    const allowedTypes = [
      "audio/mpeg",
      "audio/mp3",
      "audio/wav",
      "audio/x-wav"
    ];

    if (
      !(file instanceof File) ||
      file.size === 0 ||
      !allowedTypes.includes(file.type)
    ) {
      return Response.json(
        { error: "Please select a valid MP3 or WAV file." },
        { status: 400 }
      );
    }

    if (file.size > 30 * 1024 * 1024) {
      return Response.json(
        { error: "Song must be smaller than 30 MB." },
        { status: 413 }
      );
    }

    const extension = file.name.split(".").pop().toLowerCase();
    const key = `${crypto.randomUUID()}.${extension}`;

    await env.MUSIC_BUCKET.put(key, file.stream(), {
      httpMetadata: { contentType: file.type }
    });

    await env.MUSIC_BUCKET.put(
      `${key}.json`,
      JSON.stringify({ title, artist }),
      {
        httpMetadata: { contentType: "application/json" }
      }
    );

    return Response.json({
      success: true,
      message: "Song uploaded successfully!",
      filename: key
    });
  } catch (error) {
    return Response.json(
      { error: "Upload failed. Please try again." },
      { status: 500 }
    );
  }
}
