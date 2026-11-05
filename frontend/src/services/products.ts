import api from "./api";
import type { ApiResponse, Product, ProductsResponse, CollectionSummary } from "../types";

const STORAGE_KEY_FEATURED = "khilatkari_cached_featured_products";
const STORAGE_KEY_COLLECTIONS_DEFAULT = "khilatkari_cached_collections_default";
const CACHE_TTL_MS = 2 * 60 * 1000; // 2 minutes session TTL

interface CachedListEntry {
  data: ProductsResponse;
  timestamp: number;
}

const listMemoryCache = new Map<string, CachedListEntry>();
const inFlightListPromises = new Map<string, Promise<ApiResponse<ProductsResponse>>>();
const slugMemoryCache = new Map<string, { data: Product; timestamp: number }>();

function getListCacheKey(params?: {
  category?: string;
  search?: string;
  featured?: boolean;
  page?: number;
  limit?: number;
}): string {
  const cat = params?.category || "";
  const search = params?.search || "";
  const featured = params?.featured ? "1" : "0";
  const page = params?.page ?? 1;
  const limit = params?.limit ?? 12;
  return `${cat}|${search}|${featured}|${page}|${limit}`;
}

function invalidateProductCaches() {
  listMemoryCache.clear();
  slugMemoryCache.clear();
  if (typeof window !== "undefined") {
    try {
      localStorage.removeItem(STORAGE_KEY_FEATURED);
      localStorage.removeItem(STORAGE_KEY_COLLECTIONS_DEFAULT);
    } catch {}
  }
}

export const productsService = {
  /** Synchronous cache reader for CollectionsPage or ProductDetailPage instant render */
  getCachedList(params?: {
    category?: string;
    search?: string;
    featured?: boolean;
    page?: number;
    limit?: number;
  }): ProductsResponse | null {
    const key = getListCacheKey(params);
    const mem = listMemoryCache.get(key);
    if (mem) return mem.data;

    const isDefaultCollectionsQuery =
      !params?.category &&
      !params?.search &&
      !params?.featured &&
      (params?.page ?? 1) === 1 &&
      (params?.limit ?? 12) === 12;

    if (isDefaultCollectionsQuery && typeof window !== "undefined") {
      try {
        const raw = localStorage.getItem(STORAGE_KEY_COLLECTIONS_DEFAULT);
        if (raw) {
          const parsed = JSON.parse(raw) as ProductsResponse;
          if (parsed && Array.isArray(parsed.products) && parsed.products.length > 0) {
            return parsed;
          }
        }
      } catch {}
    }
    return null;
  },

  getCachedBySlug(slug: string): Product | null {
    if (!slug) return null;
    const mem = slugMemoryCache.get(slug);
    if (mem) return mem.data;

    for (const entry of listMemoryCache.values()) {
      const found = entry.data.products.find((p) => p.slug === slug);
      if (found) return found;
    }

    if (typeof window !== "undefined") {
      try {
        const rawCols = localStorage.getItem(STORAGE_KEY_COLLECTIONS_DEFAULT);
        if (rawCols) {
          const parsed = JSON.parse(rawCols) as ProductsResponse;
          const found = parsed?.products?.find((p) => p.slug === slug);
          if (found) return found;
        }
        const rawFeat = localStorage.getItem(STORAGE_KEY_FEATURED);
        if (rawFeat) {
          const parsedFeat = JSON.parse(rawFeat) as Product[];
          const found = parsedFeat?.find((p) => p.slug === slug);
          if (found) return found;
        }
      } catch {}
    }
    return null;
  },

  async getAll(params?: {
    category?: string;
    search?: string;
    featured?: boolean;
    page?: number;
    limit?: number;
  }): Promise<ApiResponse<ProductsResponse>> {
    const key = getListCacheKey(params);
    const now = Date.now();
    const cached = listMemoryCache.get(key);
    if (cached && now - cached.timestamp < CACHE_TTL_MS) {
      return { success: true, message: "OK (cached)", data: cached.data };
    }

    const existingPromise = inFlightListPromises.get(key);
    if (existingPromise) {
      return existingPromise;
    }

    const promise = api
      .get("/products", { params })
      .then((res) => {
        const body = res.data as ApiResponse<ProductsResponse>;
        if (body.success && body.data) {
          listMemoryCache.set(key, { data: body.data, timestamp: Date.now() });
          for (const item of body.data.products || []) {
            if (item.slug) {
              slugMemoryCache.set(item.slug, { data: item, timestamp: Date.now() });
            }
          }
          const isDefaultCollectionsQuery =
            !params?.category &&
            !params?.search &&
            !params?.featured &&
            (params?.page ?? 1) === 1 &&
            (params?.limit ?? 12) === 12;

          if (isDefaultCollectionsQuery && typeof window !== "undefined") {
            try {
              localStorage.setItem(STORAGE_KEY_COLLECTIONS_DEFAULT, JSON.stringify(body.data));
            } catch {}
          }
        }
        return body;
      })
      .finally(() => {
        inFlightListPromises.delete(key);
      });

    inFlightListPromises.set(key, promise);
    return promise;
  },

  async getBySlug(slug: string): Promise<ApiResponse<Product>> {
    const now = Date.now();
    const cached = slugMemoryCache.get(slug);
    if (cached && now - cached.timestamp < CACHE_TTL_MS) {
      return { success: true, message: "OK (cached)", data: cached.data };
    }
    const res = await api.get(`/products/${slug}`);
    const body = res.data as ApiResponse<Product>;
    if (body.success && body.data) {
      slugMemoryCache.set(slug, { data: body.data, timestamp: Date.now() });
    }
    return body;
  },

  async getCollections(): Promise<ApiResponse<CollectionSummary[]>> {
    const res = await api.get("/products/collections");
    return res.data;
  },

  // Admin
  async adminGetAll(params?: { page?: number; limit?: number }): Promise<ApiResponse<ProductsResponse>> {
    const res = await api.get("/admin/products", { params });
    return res.data;
  },

  async adminGetById(id: string): Promise<ApiResponse<Product>> {
    const res = await api.get(`/admin/products/${id}`);
    return res.data;
  },

  async adminCreate(data: Partial<Product>): Promise<ApiResponse<Product>> {
    const res = await api.post("/admin/products", data);
    invalidateProductCaches();
    return res.data;
  },

  async adminUpdate(id: string, data: Partial<Product>): Promise<ApiResponse<Product>> {
    const res = await api.put(`/admin/products/${id}`, data);
    invalidateProductCaches();
    return res.data;
  },

  async adminDelete(id: string): Promise<ApiResponse<null>> {
    const res = await api.delete(`/admin/products/${id}`);
    invalidateProductCaches();
    return res.data;
  },

  async adminUpload(files: File[]): Promise<string[]> {
    const formData = new FormData();
    files.forEach((file) => formData.append("files", file));
    const res = await api.post<ApiResponse<{ urls: string[] }>>("/admin/upload", formData, {
      headers: {
        "Content-Type": "multipart/form-data",
      },
    });
    return res.data.data?.urls || [];
  },
};
