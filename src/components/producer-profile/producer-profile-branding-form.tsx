"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { createUpload } from "@mux/upchunk";

import { resizeImageFileForUpload } from "@/lib/media/client-image-resize";
import type { ProducerProfileSettingsDto } from "@/lib/producer-profile/serialize";

export function ProducerProfileBrandingForm() {
  const [profile, setProfile] = useState<ProducerProfileSettingsDto | null>(
    null,
  );
  const [slug, setSlug] = useState("");
  const [tagline, setTagline] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/producer/profile");
    const json = (await res.json()) as {
      error?: string;
      profile?: ProducerProfileSettingsDto;
    };
    if (!res.ok) {
      throw new Error(json.error ?? "Could not load profile");
    }
    if (!json.profile) throw new Error("Missing profile");
    setProfile(json.profile);
    setSlug(json.profile.slug);
    setTagline(json.profile.tagline ?? "");
  }, []);

  useEffect(() => {
  void load().catch((err) => {
    setError(err instanceof Error ? err.message : "Load failed");
  });
  }, [load]);

  const saveFields = async (patch: {
    slug?: string;
    tagline?: string | null;
    logoMediaUploadId?: string | null;
    profileVideoMediaUploadId?: string | null;
  }) => {
    setBusy(true);
    setError(null);
    setSaveMessage(null);
    try {
      const res = await fetch("/api/producer/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const json = (await res.json()) as {
        error?: string;
        profile?: ProducerProfileSettingsDto;
      };
      if (!res.ok) {
        throw new Error(json.error ?? "Save failed");
      }
      if (!json.profile) throw new Error("Missing profile");
      setProfile(json.profile);
      setSlug(json.profile.slug);
      setTagline(json.profile.tagline ?? "");
      setSaveMessage("Saved");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setBusy(false);
    }
  };

  const uploadLogo = async (file: File) => {
    setBusy(true);
    setError(null);
    try {
      const resized = await resizeImageFileForUpload(file);
      const initRes = await fetch("/api/media/uploads/producer-logo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contentType: "image/webp",
          bytes: resized.size,
          productId: null,
        }),
      });
      const initJson = (await initRes.json()) as {
        error?: string;
        upload?: { id: string; uploadUrl: string };
      };
      if (!initRes.ok) {
        throw new Error(initJson.error ?? "Could not start logo upload");
      }
      const upload = initJson.upload;
      if (!upload) throw new Error("Missing upload");

      const putRes = await fetch(upload.uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": "image/webp" },
        body: resized,
      });
      if (!putRes.ok) throw new Error("Upload failed");

      const completeRes = await fetch(
        `/api/media/uploads/${upload.id}/complete`,
        { method: "POST" },
      );
      const completeJson = (await completeRes.json()) as { error?: string };
      if (!completeRes.ok) {
        throw new Error(completeJson.error ?? "Processing failed");
      }

      await saveFields({ logoMediaUploadId: upload.id });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Logo upload failed");
      setBusy(false);
    }
  };

  const uploadVideo = async (file: File) => {
    setBusy(true);
    setError(null);
    try {
      const initRes = await fetch("/api/media/uploads/producer-profile-video", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: null }),
      });
      const initJson = (await initRes.json()) as {
        error?: string;
        upload?: {
          id: string;
          uploadUrl: string;
          muxUploadId: string;
          maxDurationSeconds: number;
        };
      };
      if (!initRes.ok) {
        throw new Error(initJson.error ?? "Could not start video upload");
      }
      const upload = initJson.upload;
      if (!upload) throw new Error("Missing upload");

      if (upload.uploadUrl.startsWith("/api/media/mux/mock-upload")) {
        await fetch(upload.uploadUrl, { method: "PUT" });
        const completeRes = await fetch(
          `/api/media/uploads/${upload.id}/complete`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              assetId: upload.muxUploadId,
              durationSeconds: 30,
            }),
          },
        );
        const completeJson = (await completeRes.json()) as { error?: string };
        if (!completeRes.ok) {
          throw new Error(completeJson.error ?? "Video processing failed");
        }
        await saveFields({ profileVideoMediaUploadId: upload.id });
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
      const completeJson = (await completeRes.json()) as { error?: string };
      if (!completeRes.ok) {
        throw new Error(completeJson.error ?? "Video processing failed");
      }
      await saveFields({ profileVideoMediaUploadId: upload.id });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Video upload failed");
      setBusy(false);
    }
  };

  if (!profile) {
    return (
      <p className="text-sm text-neutral-600">
        {error ?? "Loading public profile…"}
      </p>
    );
  }

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        void saveFields({
          slug: slug.trim().toLowerCase(),
          tagline: tagline.trim() === "" ? null : tagline.trim(),
        });
      }}
    >
      <p className="text-sm text-neutral-700">
        Your public page is visible to everyone, including logged-out visitors.
      </p>

      <label className="flex flex-col gap-1 text-sm">
        <span className="font-semibold text-neutral-900">Public URL slug</span>
        <span className="text-neutral-600">/producers/{slug || "…"}</span>
        <input
          className="min-h-11 rounded-md border border-neutral-300 px-3"
          value={slug}
          onChange={(e) => setSlug(e.target.value)}
          autoComplete="off"
        />
        {slug !== profile.suggestedSlug ? (
          <button
            type="button"
            className="self-start text-sm font-semibold text-primary"
            onClick={() => setSlug(profile.suggestedSlug)}
          >
            Use suggested: {profile.suggestedSlug}
          </button>
        ) : null}
      </label>

      <label className="flex flex-col gap-1 text-sm">
        <span className="font-semibold text-neutral-900">Tagline</span>
        <textarea
          className="min-h-20 rounded-md border border-neutral-300 px-3 py-2"
          maxLength={200}
          value={tagline}
          onChange={(e) => setTagline(e.target.value)}
        />
        <span className="text-neutral-600">{tagline.length}/200</span>
      </label>

      <section className="flex flex-col gap-2">
        <h2 className="text-sm font-semibold text-neutral-900">Logo</h2>
        {profile.logoUrl ? (
          <Image
            src={profile.logoUrl}
            alt=""
            width={72}
            height={72}
            className="h-[72px] w-[72px] rounded-full object-cover"
            unoptimized
          />
        ) : (
          <p className="text-sm text-neutral-600">No logo yet.</p>
        )}
        <input
          type="file"
          accept="image/*"
          disabled={busy}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void uploadLogo(file);
            e.target.value = "";
          }}
        />
        {profile.logoMediaUploadId ? (
          <button
            type="button"
            disabled={busy}
            className="self-start text-sm font-semibold text-primary"
            onClick={() => void saveFields({ logoMediaUploadId: null })}
          >
            Remove logo
          </button>
        ) : null}
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-sm font-semibold text-neutral-900">Profile video</h2>
        {profile.profileVideoUrl ? (
          <video
            className="w-full rounded-md border border-neutral-200"
            controls
            playsInline
            poster={profile.profileVideoPosterUrl ?? undefined}
            src={profile.profileVideoUrl}
          />
        ) : (
          <p className="text-sm text-neutral-600">No profile video yet.</p>
        )}
        <input
          type="file"
          accept="video/*"
          disabled={busy}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void uploadVideo(file);
            e.target.value = "";
          }}
        />
        {profile.profileVideoMediaUploadId ? (
          <button
            type="button"
            disabled={busy}
            className="self-start text-sm font-semibold text-primary"
            onClick={() =>
              void saveFields({ profileVideoMediaUploadId: null })
            }
          >
            Remove video
          </button>
        ) : null}
        <p className="text-xs text-neutral-600">
          Duration cap follows your plan (60s free, 180s paid). Local dev uses mock
          Mux when Mux env vars are unset.
        </p>
      </section>

      {error ? (
        <p className="text-sm font-medium text-error" role="alert">
          {error}
        </p>
      ) : null}
      {saveMessage ? (
        <p className="text-sm font-medium text-primary">{saveMessage}</p>
      ) : null}

      <button
        type="submit"
        disabled={busy}
        className="min-h-11 rounded-md bg-primary px-4 font-semibold text-white disabled:opacity-50"
      >
        Save profile
      </button>

      <Link
        href={profile.publicPath}
        className="min-h-11 text-center text-sm font-semibold text-primary"
        target="_blank"
        rel="noopener noreferrer"
      >
        Preview public page
      </Link>
    </form>
  );
}