import api from "./api";
import type { ApiResponse, Category } from "../types";

const STORAGE_KEY_ALL_CATEGORIES = "khilatkari_cached_all_categories";
const STORAGE_KEY_HOMEPAGE_CATEGORIES = "khilatkari_cached_homepage_categories";
const CACHE_TTL_MS = 2 * 60 * 1000; // 2 minutes session TTL

let cachedAllCategories: Category[] | null = null;
let cachedAllTimestamp = 0;
let inFlightAllPromise: Promise<ApiResponse<Category[]>> | null = null;

let cachedHomepageCategories: Category[] | null = null;
let cachedHomepageTimestamp = 0;
let inFlightHomepagePromise: Promise<ApiResponse<Category[]>> | null = null;

function invalidateCategoryCaches() {
  cachedAllCategories = null;
  cachedAllTimestamp = 0;
  cachedHomepageCategories = null;
  cachedHomepageTimestamp = 0;
  if (typeof window !== "undefined") {
    try {
      localStorage.removeItem(STORAGE_KEY_ALL_CATEGORIES);
      localStorage.removeItem(STORAGE_KEY_HOMEPAGE_CATEGORIES);
    } catch {}
  }
}

export const categoriesService = {
  getCachedAll(): Category[] | null {
    if (cachedAllCategories) return cachedAllCategories;
    if (typeof window !== "undefined") {
      try {
        const raw = localStorage.getItem(STORAGE_KEY_ALL_CATEGORIES);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed) && parsed.length > 0) {
            cachedAllCategories = parsed;
            return parsed;
          }
        }
      } catch {}
    }
    return null;
  },

  getCachedHomepage(): Category[] | null {
    if (cachedHomepageCategories) return cachedHomepageCategories;
    if (typeof window !== "undefined") {
      try {
        const raw = localStorage.getItem(STORAGE_KEY_HOMEPAGE_CATEGORIES);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed) && parsed.length > 0) {
            cachedHomepageCategories = parsed;
            return parsed;
          }
        }
      } catch {}
    }
    return null;
  },

  // Public
  async getAll(forceRefresh: boolean = false): Promise<ApiResponse<Category[]>> {
    const now = Date.now();
    if (!forceRefresh && cachedAllCategories && now - cachedAllTimestamp < CACHE_TTL_MS) {
      return { success: true, message: "OK (cached)", data: cachedAllCategories };
    }
    if (!forceRefresh && inFlightAllPromise) {
      return inFlightAllPromise;
    }

    inFlightAllPromise = api
      .get("/categories")
      .then((res) => {
        const body = res.data as ApiResponse<Category[]>;
        if (body.success && Array.isArray(body.data) && body.data.length > 0) {
          cachedAllCategories = body.data;
          cachedAllTimestamp = Date.now();
          if (typeof window !== "undefined") {
            try {
              localStorage.setItem(STORAGE_KEY_ALL_CATEGORIES, JSON.stringify(body.data));
            } catch {}
          }
        }
        return body;
      })
      .finally(() => {
        inFlightAllPromise = null;
      });

    return inFlightAllPromise;
  },

  async getHomepage(forceRefresh: boolean = false): Promise<ApiResponse<Category[]>> {
    const now = Date.now();
    if (!forceRefresh && cachedHomepageCategories && now - cachedHomepageTimestamp < CACHE_TTL_MS) {
      return { success: true, message: "OK (cached)", data: cachedHomepageCategories };
    }
    if (!forceRefresh && inFlightHomepagePromise) {
      return inFlightHomepagePromise;
    }

    inFlightHomepagePromise = api
      .get("/categories/homepage")
      .then((res) => {
        const body = res.data as ApiResponse<Category[]>;
        if (body.success && Array.isArray(body.data)) {
          cachedHomepageCategories = body.data;
          cachedHomepageTimestamp = Date.now();
          if (typeof window !== "undefined") {
            try {
              if (body.data.length > 0) {
                localStorage.setItem(STORAGE_KEY_HOMEPAGE_CATEGORIES, JSON.stringify(body.data));
              } else {
                localStorage.removeItem(STORAGE_KEY_HOMEPAGE_CATEGORIES);
              }
            } catch {}
          }
        }
        return body;
      })
      .finally(() => {
        inFlightHomepagePromise = null;
      });

    return inFlightHomepagePromise;
  },

  async getBySlugOrId(key: string): Promise<ApiResponse<Category>> {
    const res = await api.get(`/categories/${encodeURIComponent(key)}`);
    return res.data;
  },

  // Admin
  async adminGetAll(): Promise<ApiResponse<Category[]>> {
    const res = await api.get("/admin/categories");
    return res.data;
  },

  async adminCreate(data: Partial<Category>): Promise<ApiResponse<Category>> {
    const res = await api.post("/admin/categories", data);
    invalidateCategoryCaches();
    return res.data;
  },

  async adminUpdate(id: string, data: Partial<Category>): Promise<ApiResponse<Category>> {
    const res = await api.put(`/admin/categories/${id}`, data);
    invalidateCategoryCaches();
    return res.data;
  },

  async adminDelete(id: string): Promise<ApiResponse<null>> {
    const res = await api.delete(`/admin/categories/${id}`);
    invalidateCategoryCaches();
    return res.data;
  },

  async adminReassign(sourceCategoryName: string, targetCategoryName: string): Promise<ApiResponse<{ reassignedCount: number }>> {
    const res = await api.post("/admin/categories/reassign", {
      sourceCategoryName,
      targetCategoryName,
    });
    invalidateCategoryCaches();
    return res.data;
  },
};
