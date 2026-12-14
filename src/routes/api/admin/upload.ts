import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/api/admin/upload")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const { requireStaff } = await import("@/lib/staff.server");
          await requireStaff();
          const { getRequest } = await import("@tanstack/react-start/server");
          const origin = request.headers.get("origin");
          if (!origin || origin !== new URL(getRequest().url).origin)
            return new Response("Invalid origin", { status: 403 });
          if (
            Number(request.headers.get("content-length") ?? 0) >
            6 * 1024 * 1024
          )
            return Response.json(
              { error: "Choose an image smaller than 5 MB." },
              { status: 413 },
            );
          const file = (await request.formData()).get("file");
          if (!(file instanceof File) || file.size > 5 * 1024 * 1024)
            return Response.json(
              { error: "Choose an image smaller than 5 MB." },
              { status: 400 },
            );
          const bytes = new Uint8Array(await file.arrayBuffer());
          const jpeg = bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
          const png =
            bytes.slice(0, 8).join(",") === "137,80,78,71,13,10,26,10";
          const webp =
            new TextDecoder().decode(bytes.slice(0, 4)) === "RIFF" &&
            new TextDecoder().decode(bytes.slice(8, 12)) === "WEBP";
          if (!jpeg && !png && !webp)
            return Response.json(
              { error: "Use a JPEG, PNG or WebP image." },
              { status: 400 },
            );
          const { storage } = await import("@/lib/storage");
          const ext = jpeg ? "jpg" : png ? "png" : "webp";
          const stored = await storage.put(
            `public/products/${crypto.randomUUID()}.${ext}`,
            bytes,
            {
              contentType: jpeg
                ? "image/jpeg"
                : png
                  ? "image/png"
                  : "image/webp",
            },
          );
          return Response.json({ url: stored.url });
        } catch {
          return Response.json(
            {
              error:
                "Image upload requires administrator access and configured MonstarX storage.",
            },
            { status: 403 },
          );
        }
      },
    },
  },
});
