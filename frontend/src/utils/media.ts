import type React from "react";
import { MODEL_CATALOG } from "../data/models";

const CLOUDINARY_TRANSFORM_TOKEN =
  /^(?:a|ac|af|ar|b|bo|br|c|co|cs|d|dl|dn|dpr|du|e|eo|f|fl|fps|g|h|if|ki|l|o|p|pg|q|r|so|sp|t|u|vc|vs|w|x|y|z)_/i;

const LOCAL_MODEL_TO_CLOUDINARY: Record<string, string> = Object.fromEntries(
  MODEL_CATALOG.filter((m) => m.localUrl && m.cloudinaryUrl).map((m) => [
    m.localUrl,
    m.cloudinaryUrl,
  ])
);

const highResSessionUrls = new Map<string, { width: number; url: string }>();

function getCanonicalCloudinaryKey(url: string): string {
  return url.replace(
    /\/image\/upload\/(?:[^/]+\/)?(v\d+\/)/,
    "/image/upload/$1"
  );
}

function hasCloudinaryTransforms(afterUpload: string): boolean {
  const firstSegment = afterUpload.split("/")[0] || "";
  if (!firstSegment || /^v\d+$/i.test(firstSegment)) {
    return false;
  }
  return firstSegment
    .split(",")
    .some((token) => CLOUDINARY_TRANSFORM_TOKEN.test(token));
}

function canOptimizeCloudinaryImage(url: string): boolean {
  if (!url.includes("res.cloudinary.com") || !url.includes("/image/upload/")) {
    return false;
  }
  const idx = url.indexOf("/image/upload/");
  const afterUpload = url.slice(idx + "/image/upload/".length);
  return !hasCloudinaryTransforms(afterUpload);
}

function canOptimizeCloudinaryVideo(url: string): boolean {
  if (!url.includes("res.cloudinary.com") || !url.includes("/video/upload/")) {
    return false;
  }
  const idx = url.indexOf("/video/upload/");
  const afterUpload = url.slice(idx + "/video/upload/".length);
  return !hasCloudinaryTransforms(afterUpload);
}

function buildCloudinaryImageUrl(url: string, safeWidth: number): string {
  return url.replace(
    "/image/upload/",
    `/image/upload/f_auto,q_auto,c_limit,w_${safeWidth}/`
  );
}

/**
 * Resolves static `/images/models/model-*.jpg` paths to their MD5-verified
 * Cloudinary URLs so category covers and legacy references benefit from CDN
 * resizing and modern formats without requiring database migrations.
 */
function resolveCanonicalSource(trimmed: string): string {
  return LOCAL_MODEL_TO_CLOUDINARY[trimmed] || trimmed;
}

export function optimizeCloudinaryUrl(url: string, maxWidth: number = 1200): string {
  if (!canOptimizeCloudinaryImage(url)) {
    return url;
  }

  const safeWidth = Number.isFinite(maxWidth) && maxWidth > 0 ? Math.round(maxWidth) : 1200;
  const canonicalKey = getCanonicalCloudinaryKey(url);
  const existing = highResSessionUrls.get(canonicalKey);

  // If this exact asset was already requested at a higher or equal width in this session
  // (e.g. single-URL hero/detail asset at 1200px reused in a smaller slot),
  // return the already-loaded URL so the browser reuses its memory/HTTP cache.
  if (existing && existing.width >= safeWidth) {
    return existing.url;
  }

  // c_limit ensures smaller originals (e.g. 1080px) are never upscaled
  const transformed = buildCloudinaryImageUrl(url, safeWidth);

  if (safeWidth >= 1000) {
    highResSessionUrls.set(canonicalKey, { width: safeWidth, url: transformed });
  }

  return transformed;
}

export function optimizeCloudinaryVideoUrl(url: string): string {
  if (!canOptimizeCloudinaryVideo(url)) {
    return url;
  }
  return url.replace("/video/upload/", "/video/upload/f_auto,q_auto/");
}

/**
 * Resolves static and uploaded media URLs properly across both
 * local development and production deployments.
 * Blocks dangerous schemes (javascript:, vbscript:, arbitrary data:).
 */
export function getMediaUrl(src?: string, maxWidth: number = 1200): string {
  if (!src) return "/images/placeholder.jpg";
  const trimmed = src.trim();
  const lower = trimmed.toLowerCase();

  // Block dangerous pseudo-protocols
  if (
    lower.startsWith("javascript:") ||
    lower.startsWith("vbscript:") ||
    lower.startsWith("file:")
  ) {
    return "/images/placeholder.jpg";
  }

  // Safe data URIs (images and videos only)
  if (lower.startsWith("data:")) {
    if (lower.startsWith("data:image/") || lower.startsWith("data:video/")) {
      return trimmed;
    }
    return "/images/placeholder.jpg";
  }

  const resolved = resolveCanonicalSource(trimmed);
  const resolvedLower = resolved.toLowerCase();

  if (resolvedLower.startsWith("https://") || resolvedLower.startsWith("http://")) {
    if (resolvedLower.includes("res.cloudinary.com")) {
      if (resolvedLower.includes("/image/upload/")) {
        return optimizeCloudinaryUrl(resolved, maxWidth);
      }
      if (resolvedLower.includes("/video/upload/")) {
        return optimizeCloudinaryVideoUrl(resolved);
      }
    }
    return resolved;
  }

  if (resolved.startsWith("/uploads/")) {
    const rawApiUrl = (import.meta.env.VITE_API_URL || "").trim().replace(/\/+$/, "");
    if (rawApiUrl) {
      return `${rawApiUrl}${resolved}`;
    }
    if (
      import.meta.env.PROD ||
      (typeof window !== "undefined" &&
        window.location.hostname !== "localhost" &&
        window.location.hostname !== "127.0.0.1")
    ) {
      return `https://ms-fashion-closet.onrender.com${resolved}`;
    }
    return resolved;
  }

  // Relative internal path (e.g. /images/placeholder.jpg)
  if (resolved.startsWith("/")) {
    return resolved;
  }

  return resolved;
}

export type ResponsiveMediaPreset =
  | "hero"
  | "statement"
  | "card"
  | "category"
  | "gallery"
  | "experience"
  | "collage"
  | "detail"
  | "thumb";

// Shared canonical widths maximize Cloudflare/Cloudinary CDN cache hits across visitors.
const PRESET_CONFIG: Record<
  ResponsiveMediaPreset,
  { widths: readonly number[]; defaultWidth: number; sizes: string }
> = {
  hero: { widths: [480, 800, 1200], defaultWidth: 1200, sizes: "100vw" },
  statement: { widths: [480, 800, 1200], defaultWidth: 1200, sizes: "100vw" },
  card: {
    widths: [480, 800],
    defaultWidth: 480,
    sizes: "(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw",
  },
  category: {
    widths: [480, 800],
    defaultWidth: 480,
    sizes: "(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw",
  },
  gallery: {
    widths: [480, 800],
    defaultWidth: 480,
    sizes: "(max-width: 640px) 224px, (max-width: 768px) 256px, 20vw",
  },
  experience: {
    widths: [480, 800],
    defaultWidth: 800,
    sizes: "(max-width: 1024px) 100vw, 50vw",
  },
  collage: {
    widths: [480, 800],
    defaultWidth: 480,
    sizes: "(max-width: 640px) 50vw, (max-width: 1024px) 45vw, 25vw",
  },
  detail: {
    widths: [480, 800, 1200],
    defaultWidth: 800,
    sizes: "(max-width: 1024px) 100vw, 55vw",
  },
  thumb: { widths: [160], defaultWidth: 160, sizes: "80px" },
};

/**
 * Returns `src`, and when backed by an optimizable Cloudinary image, also
 * `srcSet` and `sizes` tuned to the UI slot.
 * If the exact asset is already cached in `highResSessionUrls` at >= defaultWidth,
 * returns that single cached URL cleanly without emitting mismatched `srcSet` descriptors.
 */
export function getResponsiveImageProps(
  src?: string,
  preset: ResponsiveMediaPreset = "card"
): { src: string; srcSet?: string; sizes?: string } {
  const cfg = PRESET_CONFIG[preset];

  if (!src) {
    return { src: getMediaUrl(src, cfg.defaultWidth) };
  }
  const resolved = resolveCanonicalSource(src.trim());
  if (cfg.widths.length <= 1 || !canOptimizeCloudinaryImage(resolved)) {
    return { src: getMediaUrl(src, cfg.defaultWidth) };
  }

  const existing = highResSessionUrls.get(getCanonicalCloudinaryKey(resolved));
  if (existing && existing.width >= cfg.defaultWidth) {
    return { src: existing.url };
  }

  const fallbackSrc = buildCloudinaryImageUrl(resolved, cfg.defaultWidth);
  const srcSet = cfg.widths
    .map((w) => `${buildCloudinaryImageUrl(resolved, w)} ${w}w`)
    .join(", ");

  return {
    src: fallbackSrc,
    srcSet,
    sizes: cfg.sizes,
  };
}

/**
 * Safe image error handler that clears `srcset` before applying fallback URLs:
 * Cloudinary model -> original local `/images/models/...` (if any) -> `/images/placeholder.jpg`.
 */
export function handleMediaImageError(
  e: React.SyntheticEvent<HTMLImageElement>,
  originalSrc?: string
): void {
  const target = e.currentTarget;
  // Clear srcset so the browser stops retrying the failed responsive candidate
  if (target.srcset) {
    target.removeAttribute("srcset");
    target.removeAttribute("sizes");
  }

  const trimmed = originalSrc?.trim() || "";
  const sourceKey = trimmed || target.getAttribute("src") || "";

  // Reset fallback progression whenever a reused <img> switches to a new source URL
  if (sourceKey && target.dataset.fallbackFor !== sourceKey) {
    target.dataset.fallbackFor = sourceKey;
    delete target.dataset.fallbackStage;
  }

  if (
    trimmed &&
    LOCAL_MODEL_TO_CLOUDINARY[trimmed] &&
    target.dataset.fallbackStage !== "local" &&
    target.dataset.fallbackStage !== "placeholder"
  ) {
    target.dataset.fallbackStage = "local";
    target.src = trimmed;
    return;
  }

  if (
    target.dataset.fallbackStage !== "placeholder" &&
    !target.src.endsWith("/images/placeholder.jpg")
  ) {
    target.dataset.fallbackStage = "placeholder";
    target.src = "/images/placeholder.jpg";
  }
}

/**
 * Validates and sanitizes external and internal CTA links.
 * Permits relative paths, https://, http://, mailto:, and tel: schemes.
 * Disallows javascript:, data:, or other untrusted protocols.
 */
export function sanitizeLinkUrl(url?: string, defaultFallback: string = "/"): string {
  if (!url) return defaultFallback;
  const trimmed = url.trim();
  const lower = trimmed.toLowerCase();

  if (
    lower.startsWith("javascript:") ||
    lower.startsWith("vbscript:") ||
    lower.startsWith("file:") ||
    lower.startsWith("data:")
  ) {
    return defaultFallback;
  }

  if (
    trimmed.startsWith("/") ||
    lower.startsWith("https://") ||
    lower.startsWith("http://") ||
    lower.startsWith("mailto:") ||
    lower.startsWith("tel:") ||
    lower.startsWith("whatsapp:")
  ) {
    return trimmed;
  }

  return defaultFallback;
}
