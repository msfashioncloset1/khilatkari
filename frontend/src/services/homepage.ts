import api from "./api";
import type { ApiResponse } from "../types";

export interface ImagePositionConfig {
  id?: string;
  mediaType?: "image" | "video";
  imageUrl: string;
  videoUrl?: string;
  posterUrl?: string;
  zoom: number;   // 0.5 – 3.0, default 1.0
  posX: number;   // 0 – 100, default 50
  posY: number;   // 0 – 100, default 20
  title?: string;
  subtitle?: string;
  tag?: string;
  ctaText?: string;
  ctaLink?: string;
}

export interface AboutPageConfig {
  // Hero
  heroHeadlineMain?: string;
  heroHeadlineItalic?: string;
  heroIntroText?: string;
  // Philosophy
  philosophyHeadline?: string;
  philosophyPara1?: string;
  philosophyPara2?: string;
  philosophyPara3?: string;
  // Bottom CTA
  ctaHeadline?: string;
  ctaBodyText?: string;
  // Four independently configurable collage image slots
  collageImage1?: ImagePositionConfig;
  collageImage2?: ImagePositionConfig;
  collageImage3?: ImagePositionConfig;
  collageImage4?: ImagePositionConfig;
}

export interface CollectionsPageConfig {
  label?: string;       // e.g. "Private Lookbook"
  heading?: string;     // e.g. "The Collection"
  description?: string; // e.g. "Each piece is handcrafted…"
}

export interface StatementSectionConfig {
  backgroundImage?: ImagePositionConfig;
  headlineMain?: string;    // e.g. "Discover Your Next"
  headlineItalic?: string;  // e.g. "Statement Piece."
  bodyText?: string;
  button1Text?: string;
  button1Link?: string;
  button2Text?: string;
  button2Link?: string;     // Falls back to WhatsApp URL when empty
}

export interface HomepageContentConfig {
  heroSlides: ImagePositionConfig[];
  experienceImage: ImagePositionConfig;
  galleryStrip: ImagePositionConfig[];
  statementSection?: StatementSectionConfig;
  aboutPage?: AboutPageConfig;
  collectionsPage?: CollectionsPageConfig;
  updatedAt?: string;
  expectedUpdatedAt?: string;
}

const STORAGE_KEY_CONTENT = "khilatkari_cached_homepage_content";
const CACHE_TTL_MS = 2 * 60 * 1000; // 2 minutes session TTL

let cachedPublicContent: HomepageContentConfig | null = null;
let cachedPublicTimestamp = 0;
let inFlightPublicPromise: Promise<ApiResponse<HomepageContentConfig>> | null = null;

function hydrateCachedContent(): HomepageContentConfig | null {
  if (cachedPublicContent) return cachedPublicContent;
  if (typeof window !== "undefined") {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_CONTENT);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.heroSlides)) {
          cachedPublicContent = parsed;
          return parsed;
        }
      }
    } catch {
      // Ignore storage read errors
    }
  }
  return null;
}

export const homepageService = {
  /** Synchronous cache getter for instant initial render without flash */
  getCachedPublic: (): HomepageContentConfig | null => {
    return hydrateCachedContent();
  },

  /** Public storefront — no auth required, with in-memory TTL & in-flight deduplication */
  getPublic: async (forceRefresh: boolean = false): Promise<ApiResponse<HomepageContentConfig>> => {
    const now = Date.now();
    if (!forceRefresh && cachedPublicContent && now - cachedPublicTimestamp < CACHE_TTL_MS) {
      return { success: true, message: "OK (cached)", data: cachedPublicContent };
    }
    if (!forceRefresh && inFlightPublicPromise) {
      return inFlightPublicPromise;
    }

    inFlightPublicPromise = api
      .get<ApiResponse<HomepageContentConfig>>("/homepage")
      .then((response) => {
        const body = response.data;
        if (body.success && body.data) {
          cachedPublicContent = body.data;
          cachedPublicTimestamp = Date.now();
          if (typeof window !== "undefined") {
            try {
              localStorage.setItem(STORAGE_KEY_CONTENT, JSON.stringify(body.data));
            } catch {}
          }
        }
        return body;
      })
      .finally(() => {
        inFlightPublicPromise = null;
      });

    return inFlightPublicPromise;
  },

  /** Admin — requires auth token */
  getAdmin: async (): Promise<ApiResponse<HomepageContentConfig>> => {
    const response = await api.get<ApiResponse<HomepageContentConfig>>("/admin/homepage");
    return response.data;
  },

  update: async (data: Partial<HomepageContentConfig>): Promise<ApiResponse<HomepageContentConfig>> => {
    const response = await api.put<ApiResponse<HomepageContentConfig>>("/admin/homepage", data);
    if (response.data.success && response.data.data) {
      cachedPublicContent = response.data.data;
      cachedPublicTimestamp = Date.now();
      if (typeof window !== "undefined") {
        try {
          localStorage.setItem(STORAGE_KEY_CONTENT, JSON.stringify(response.data.data));
        } catch {}
      }
    }
    return response.data;
  },

  reset: async (): Promise<ApiResponse<HomepageContentConfig>> => {
    const response = await api.post<ApiResponse<HomepageContentConfig>>("/admin/homepage/reset");
    if (response.data.success && response.data.data) {
      cachedPublicContent = response.data.data;
      cachedPublicTimestamp = Date.now();
      if (typeof window !== "undefined") {
        try {
          localStorage.setItem(STORAGE_KEY_CONTENT, JSON.stringify(response.data.data));
        } catch {}
      }
    }
    return response.data;
  },
};
