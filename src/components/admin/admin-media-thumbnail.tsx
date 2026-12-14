import { Film } from "lucide-react";

type ProductMediaThumbProps = {
  kind: "image" | "video";
  url: string;
  posterUrl: string | null;
  alt: string;
  className?: string;
};

export function AdminProductMediaThumbnail({
  kind,
  url,
  posterUrl,
  alt,
  className = "h-20 w-20 shrink-0 rounded-md object-cover",
}: ProductMediaThumbProps) {
  if (kind === "image") {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={url} alt={alt} className={className} />
    );
  }

  const poster = posterUrl ?? null;
  if (poster) {
    return (
      <span className="relative inline-block shrink-0">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={poster} alt={alt} className={className} />
        <span
          className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-md bg-black/25"
          aria-hidden
        >
          <Film className="h-6 w-6 text-white" />
        </span>
      </span>
    );
  }

  return (
    <span
      className={`flex shrink-0 items-center justify-center rounded-md bg-neutral-100 text-neutral-600 ${className}`}
      role="img"
      aria-label={alt}
    >
      <Film className="h-8 w-8" aria-hidden />
      <span className="sr-only">Video</span>
    </span>
  );
}

export function AdminPaymentQrThumbnail({
  qrImageUrl,
  alt,
  className = "h-20 w-20 shrink-0 rounded-md object-cover border border-neutral-200",
}: {
  qrImageUrl: string;
  alt: string;
  className?: string;
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={qrImageUrl} alt={alt} className={className} />
  );
}