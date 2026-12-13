
export async function onRequestPost({ request, env }) {
  try {
    if (!env.ADMIN_PASSWORD) {
      return Response.json(
        { error: "Admin password is not configured." },
        { status: 500 }
      );
    }

    const form = await request.formData();
    
    const key = String(form.get("key") || "").trim();

    if (!(await verifyAdminSession(request, env))) {
  return Response.json(
    { error: "Please log in again." },
    { status: 401 }
  );
}

    if (!key || !/\.(mp3|wav)$/i.test(key)) {
      return Response.json(
        { error: "Invalid song selection." },
        { status: 400 }
      );
    }

    const song = await env.MUSIC_BUCKET.head(key);

    if (!song) {
      return Response.json(
        { error: "Selected song was not found." },
        { status: 404 }
      );
    }

    await env.MUSIC_BUCKET.put(
      "_settings/featured.json",
      JSON.stringify({ key }),
      { httpMetadata: { contentType: "application/json" } }
    );

    return Response.json({
      success: true,
      message: "Featured song updated successfully!"
    });

  } catch (error) {
    return Response.json(
      { error: "Unable to update featured song." },
      { status: 500 }
    );
  }
}
import { verifyAdminSession } from "../_utils/admin-auth.js";
