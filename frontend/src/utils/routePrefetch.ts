import { productsService } from "../services/products";
import { categoriesService } from "../services/categories";
import { homepageService } from "../services/homepage";

const prefetchedRoutes = new Set<string>();

export function prefetchRoute(path: string): void {
  const cleanPath = path.split("?")[0].replace(/\/+$/, "") || "/";
  if (prefetchedRoutes.has(cleanPath)) return;
  prefetchedRoutes.add(cleanPath);

  if (cleanPath === "/collections") {
    import("../pages/CollectionsPage").catch(() => {});
    homepageService.getPublic().catch(() => {});
    categoriesService.getAll().catch(() => {});
    productsService.getAll({ page: 1, limit: 12 }).catch(() => {});
  } else if (cleanPath === "/about") {
    import("../pages/AboutPage").catch(() => {});
    homepageService.getPublic().catch(() => {});
  } else if (cleanPath === "/appointments") {
    import("../pages/AppointmentPage").catch(() => {});
    categoriesService.getAll().catch(() => {});
  } else if (cleanPath === "/contact") {
    import("../pages/ContactPage").catch(() => {});
  } else if (cleanPath.startsWith("/products/")) {
    import("../pages/ProductDetailPage").catch(() => {});
  }
}

export function scheduleIdleRoutePrefetch(): () => void {
  if (typeof window === "undefined") return () => {};

  let cancelled = false;
  const run = () => {
    if (cancelled) return;
    // Preload the lazy JS chunks for the top public navigation links during idle time
    import("../pages/CollectionsPage").catch(() => {});
    import("../pages/AboutPage").catch(() => {});
    import("../pages/AppointmentPage").catch(() => {});
    import("../pages/ContactPage").catch(() => {});
    import("../pages/ProductDetailPage").catch(() => {});
  };

  if ("requestIdleCallback" in window) {
    const id = (
      window as Window & {
        requestIdleCallback: (cb: () => void, opts?: { timeout: number }) => number;
        cancelIdleCallback: (id: number) => void;
      }
    ).requestIdleCallback(run, { timeout: 2500 });
    return () => {
      cancelled = true;
      (window as Window & { cancelIdleCallback: (id: number) => void }).cancelIdleCallback(id);
    };
  }

  const timer = setTimeout(run, 1800);
  return () => {
    cancelled = true;
    clearTimeout(timer);
  };
}

