"use client";

import { useCallback, useState } from "react";
import { createUpload } from "@mux/upchunk";

import { resizeImageFileForUpload } from "@/lib/media/client-image-resize";

export type StagedMedia = {
  uploadId: string;
  kind: "image" | "video";
  previewUrl?: string;
  posterUrl?: string;
};

type Props = {
  productId?: string;
  maxImages: number;
  maxVideos: number;
  maxVideoSeconds: number;
  staged: StagedMedia[];
  onChange: (staged: StagedMedia[]) => void;
};

export function ProductMediaUploader({
  productId,
  maxImages,
  maxVideos,
  maxVideoSeconds,
  staged,
  onChange,
}: Props) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const imageCount = staged.filter((s) => s.kind === "image").length;
  const videoCount = staged.filter((s) => s.kind === "video").length;

  const addImage = useCallback(
    async (file: File) => {
      setError(null);
      setBusy(true);
      try {
        const resized = await resizeImageFileForUpload(file);
        const initRes = await fetch("/api/media/uploads/image", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contentType: "image/webp",
            bytes: resized.size,
            productId: productId ?? null,
          }),
        });
        const initJson = (await initRes.json()) as {
          error?: string;
          upload?: { id: string; uploadUrl: string };
        };
        if (!initRes.ok) {
          throw new Error(initJson.error ?? "Could not start image upload");
        }
        const upload = initJson.upload;
        if (!upload) throw new Error("Missing upload payload");

        const putRes = await fetch(upload.uploadUrl, {
          method: "PUT",
          headers: { "Content-Type": "image/webp" },
          body: resized,
        });
        if (!putRes.ok) {
          throw new Error("Upload failed");
        }

        const completeRes = await fetch(
          `/api/media/uploads/${upload.id}/complete`,
          { method: "POST" },
        );
        const completeJson = (await completeRes.json()) as { error?: string };
        if (!completeRes.ok) {
          throw new Error(completeJson.error ?? "Processing failed");
        }

        const previewUrl = URL.createObjectURL(resized);
        onChange([
          ...staged,
          { uploadId: upload.id, kind: "image", previewUrl },
        ]);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Image upload failed");
      } finally {
        setBusy(false);
      }
    },
    [onChange, productId, staged],
  );

  const addVideo = useCallback(
    async (file: File) => {
      setError(null);
      setBusy(true);
      try {
        const initRes = await fetch("/api/media/uploads/video", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ productId: productId ?? null }),
        });
        const initJson = (await initRes.json()) as {
          error?: string;
          upload?: { id: string; uploadUrl: string; muxUploadId: string };
        };
        if (!initRes.ok) {
          throw new Error(initJson.error ?? "Could not start video upload");
        }
        const upload = initJson.upload;
        if (!upload) throw new Error("Missing upload payload");

        if (upload.uploadUrl.startsWith("/api/media/mux/mock-upload")) {
          await fetch(upload.uploadUrl, { method: "PUT" });
          const durationSeconds = 30;
          void maxVideoSeconds;
          const completeRes = await fetch(
            `/api/media/uploads/${upload.id}/complete`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                assetId: upload.muxUploadId,
                durationSeconds,
              }),
            },
          );
          const completeJson = (await completeRes.json()) as {
            error?: string;
            upload?: { posterUrl?: string };
          };
          if (!completeRes.ok) {
            throw new Error(completeJson.error ?? "Video processing failed");
          }
          onChange([
            ...staged,
            {
              uploadId: upload.id,
              kind: "video",
              posterUrl: completeJson.upload?.posterUrl,
            },
          ]);
          return;
        }

        await new Promise<void>((resolve, reject) => {
          const uploader = createUpload({
            endpoint: upload.uploadUrl,
            file,
            chunkSize: 5120,
          });
          uploader.on("error", (evt) => reject(evt.detail));
          uploader.on("success", () => resolve());
        });

        const completeRes = await fetch(
          `/api/media/uploads/${upload.id}/complete`,
          { method: "POST" },
        );
        if (!completeRes.ok) {
          const completeJson = (await completeRes.json()) as { error?: string };
          throw new Error(completeJson.error ?? "Video processing failed");
        }

        onChange([...staged, { uploadId: upload.id, kind: "video" }]);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Video upload failed");
      } finally {
        setBusy(false);
      }
    },
    [maxVideoSeconds, onChange, productId, staged],
  );

  const removeAt = (index: number) => {
    onChange(staged.filter((_, i) => i !== index));
  };

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-neutral-700">
        Up to {maxImages} photos and {maxVideos} video
        {maxVideos === 1 ? "" : "s"} (max {maxVideoSeconds}s each).
      </p>
      <div className="grid grid-cols-4 gap-2">
        {staged.map((item, index) => (
          <MediaThumb key={item.uploadId} item={item} onRemove={() => removeAt(index)} />
        ))}
        {imageCount < maxImages ? (
          <label className="flex aspect-square cursor-pointer items-center justify-center rounded-md border border-dashed border-neutral-300 bg-white text-sm text-primary">
            + Photo
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              aria-label="Add a photo"
              disabled={busy}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void addImage(file);
                e.target.value = "";
              }}
            />
          </label>
        ) : null}
      </div>
      {videoCount < maxVideos ? (
        <label className="flex min-h-11 cursor-pointer items-center justify-center rounded-md border border-neutral-200 bg-white text-sm font-semibold text-primary">
          + Add video (up to {maxVideoSeconds}s)
          <input
            type="file"
            accept="video/*"
            className="sr-only"
            aria-label="Add a video"
            disabled={busy}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void addVideo(file);
              e.target.value = "";
            }}
          />
        </label>
      ) : null}
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      {busy ? (
        <p className="text-sm text-neutral-500" role="status">
          Uploading…
        </p>
      ) : null}
    </div>
  );
}

function MediaThumb({
  item,
  onRemove,
}: {
  item: StagedMedia;
  onRemove: () => void;
}) {
  return (
    <div className="relative aspect-square overflow-hidden rounded-md border border-neutral-200 bg-neutral-100">
      {item.kind === "image" && item.previewUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={item.previewUrl}
          alt=""
          className="h-full w-full object-cover"
        />
      ) : (
        <div className="flex h-full items-center justify-center text-xs text-neutral-600">
          Video
        </div>
      )}
      <button
        type="button"
        className="absolute right-1 top-1 flex min-h-11 min-w-11 items-center justify-center rounded bg-white/90 text-xs font-semibold"
        onClick={onRemove}
        aria-label="Remove media"
      >
        ×
      </button>
    </div>
  );
}