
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
    const file = form.get("file");

    if (password !== env.ADMIN_PASSWORD) {
      return Response.json(
        { error: "Incorrect password." },
        { status: 401 }
      );
    }

    if (!(file instanceof File) || file.size === 0) {
      return Response.json(
        { error: "Please select a file." },
        { status: 400 }
      );
    }

    const allowedTypes = [
      "audio/mpeg",
      "audio/mp3",
      "audio/wav",
      "audio/x-wav",
      "image/jpeg",
      "image/png",
      "image/webp"
    ];

    if (!allowedTypes.includes(file.type)) {
      return Response.json(
        { error: "Only MP3, WAV, JPG, PNG and WebP files are allowed." },
        { status: 400 }
      );
    }

    const maxSize = file.type.startsWith("audio/") 
      ? 30 * 1024 * 1024 
      : 5 * 1024 * 1024;

    if (file.size > maxSize) {
      return Response.json(
        { error: "File is too large." },
        { status: 413 }
      );
    }

    const extension = file.name.split(".").pop().toLowerCase();
    const key = `${crypto.randomUUID()}.${extension}`;

    await env.MUSIC_BUCKET.put(key, file.stream(), {
      httpMetadata: { contentType: file.type }
    });

    return Response.json({
      success: true,
      message: "Upload successful.",
      filename: key
    });
  } catch (error) {
    return Response.json(
      { error: "Upload failed." },
      { status: 500 }
    );
  }
}
