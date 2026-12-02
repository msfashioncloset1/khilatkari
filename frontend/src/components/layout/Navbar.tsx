import { useState, useEffect } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { Menu, X, MessageCircle } from "lucide-react";
import InstagramIcon from "../ui/InstagramIcon";
import { BRAND, NAV_LINKS, WHATSAPP_URL } from "../../data/constants";
import { prefetchRoute } from "../../utils/routePrefetch";

export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    setMenuOpen(false);
  }, [location]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [menuOpen]);

  useEffect(() => {
    if (menuOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [menuOpen]);

  return (
    <>
      <header
        className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
          scrolled
            ? "bg-[#FAF8F5]/95 backdrop-blur-md shadow-xs border-b border-[#E0D8CE]"
            : "bg-[#FAF8F5]/90 backdrop-blur-sm"
        }`}
      >
        <div className="container-main">
          <div className="flex items-center justify-between h-16 md:h-20 gap-2">
            {/* Logo & Brand */}
            <Link to="/" className="flex items-center gap-2 sm:gap-3 group shrink min-w-0">
              <div className="w-9 h-9 min-[360px]:w-10 min-[360px]:h-10 sm:w-11 sm:h-11 md:w-12 md:h-12 shrink-0 rounded-full overflow-hidden border border-[#C9A96E]/50 shadow-xs flex items-center justify-center bg-[#FAF8F5]">
                <picture className="w-full h-full flex items-center justify-center">
                  <source srcSet="/images/logo-circle.webp" type="image/webp" />
                  <img
                    src="/images/logo-circle.png"
                    alt="KhilatKari"
                    className="w-full h-full object-cover object-center transition-transform duration-300 group-hover:scale-105"
                    width="192"
                    height="192"
                    decoding="async"
                  />
                </picture>
              </div>
              <div className="flex flex-col items-start min-w-0">
                <div className="flex items-baseline gap-1.5 min-w-0">
                  <span
                    className="font-display text-[0.9375rem] min-[360px]:text-base sm:text-xl md:text-2xl font-semibold tracking-wide text-[#1C1814] leading-tight whitespace-nowrap"
                    style={{ fontFamily: "var(--font-display)" }}
                  >
                    KhilatKari
                  </span>
                  <span
                    className="font-urdu text-[0.68rem] min-[360px]:text-[0.75rem] sm:text-xs text-[#C9A96E] leading-normal select-none shrink-0 inline-block"
                    title="خلعت کاری"
                  >
                    خلعت کاری
                  </span>
                </div>
                <span className="text-[0.5rem] min-[360px]:text-[0.54rem] sm:text-[0.58rem] tracking-[0.16em] sm:tracking-[0.18em] uppercase text-[#C9A96E] hidden min-[360px]:block font-medium truncate">
                  Heritage in Every Stitch
                </span>
              </div>
            </Link>

            {/* Desktop Nav */}
            <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-8 shrink-0">
              {NAV_LINKS.map((link) => (
                <NavLink
                  key={link.href}
                  to={link.href}
                  onMouseEnter={() => prefetchRoute(link.href)}
                  onFocus={() => prefetchRoute(link.href)}
                  onTouchStart={() => prefetchRoute(link.href)}
                  className={({ isActive }) =>
                    `text-xs font-medium tracking-[0.1em] uppercase transition-colors duration-200 ${
                      isActive
                        ? "text-[#C9A96E]"
                        : "text-[#6B5B4E] hover:text-[#1C1814]"
                    }`
                  }
                >
                  {link.label}
                </NavLink>
              ))}
            </nav>

            {/* Right actions */}
            <div className="flex items-center gap-1.5 sm:gap-2.5 md:gap-3 shrink-0">
              {/* Instagram on Desktop */}
              <a
                href={BRAND.instagram}
                target="_blank"
                rel="noopener noreferrer"
                className="hidden md:flex items-center justify-center w-9 h-9 text-[#6B5B4E] hover:text-[#1C1814] transition-colors"
                aria-label="Instagram"
              >
                <InstagramIcon size={18} />
              </a>

              {/* Desktop Appointment CTA (Hidden on mobile devices, visible on laptop/desktop) */}
              <Link
                to="/appointments"
                onMouseEnter={() => prefetchRoute("/appointments")}
                onFocus={() => prefetchRoute("/appointments")}
                onTouchStart={() => prefetchRoute("/appointments")}
                className="hidden lg:inline-flex items-center justify-center h-9 px-5 text-xs tracking-[0.1em] font-medium uppercase bg-[#1C1814] text-[#FAF8F5] border border-[#1C1814] hover:bg-[#C9A96E] hover:border-[#C9A96E] transition-all rounded-xs shrink-0 whitespace-nowrap shadow-xs"
                aria-label="Book Appointment"
              >
                Book Appointment
              </Link>

              {/* Quick WhatsApp icon for concierge */}
              <a
                href={WHATSAPP_URL("Hello! I'd like to enquire about KhilatKari.")}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 text-[#25D366] hover:text-[#1C1814] transition-colors shrink-0"
                aria-label="WhatsApp Concierge"
              >
                <MessageCircle size={19} />
              </a>

              {/* Mobile menu toggle */}
              <button
                type="button"
                id="mobile-menu-toggle"
                onClick={() => setMenuOpen(!menuOpen)}
                className="lg:hidden w-8 h-8 sm:w-9 sm:h-9 text-[#1C1814] flex items-center justify-center cursor-pointer shrink-0"
                aria-label={menuOpen ? "Close menu" : "Open menu"}
                aria-expanded={menuOpen}
                aria-controls="mobile-menu"
              >
                {menuOpen ? <X size={22} /> : <Menu size={22} />}
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Mobile Menu Overlay */}
      {menuOpen && (
        <div
          className="fixed inset-x-0 top-16 md:top-20 bottom-0 z-40 bg-[#FAF8F5] overflow-y-auto flex flex-col justify-between p-6 sm:p-8 animate-fade-up"
          id="mobile-menu"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation menu"
        >
          <div className="flex flex-col gap-1">
            <p className="text-[0.65rem] tracking-[0.2em] uppercase text-[#9B8B7E] font-medium mb-2">
              Menu
            </p>
            {NAV_LINKS.map((link) => (
              <NavLink
                key={link.href}
                to={link.href}
                onMouseEnter={() => prefetchRoute(link.href)}
                onTouchStart={() => prefetchRoute(link.href)}
                className={({ isActive }) =>
                  `py-3.5 text-xl border-b border-[#E0D8CE]/70 font-display font-medium transition-colors flex items-center justify-between ${
                    isActive ? "text-[#C9A96E]" : "text-[#1C1814]"
                  }`
                }
                style={{ fontFamily: "var(--font-display)" }}
              >
                <span>{link.label}</span>
                <span className="text-sm font-sans text-[#C9A96E]">→</span>
              </NavLink>
            ))}

            <div className="pt-6 pb-2 space-y-3">
              <Link
                to="/appointments"
                onClick={() => setMenuOpen(false)}
                className="btn-gold w-full text-center block"
              >
                Book a Private Appointment
              </Link>
              <div className="grid grid-cols-2 gap-3">
                <a
                  href={WHATSAPP_URL()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-primary w-full text-center flex items-center justify-center gap-2"
                >
                  <MessageCircle size={15} />
                  <span>WhatsApp</span>
                </a>
                <a
                  href={BRAND.instagram}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-outline w-full text-center flex items-center justify-center gap-2"
                >
                  <InstagramIcon size={15} />
                  <span>Instagram</span>
                </a>
              </div>
            </div>
          </div>

          <div className="pt-6 border-t border-[#E0D8CE] text-center space-y-1">
            <div className="flex items-center justify-center gap-2">
              <span className="text-[0.7rem] tracking-[0.2em] uppercase text-[#C9A96E] font-medium">
                KhilatKari
              </span>
              <span className="font-urdu text-xs text-[#C9A96E]">خلعت کاری</span>
            </div>
            <p className="text-[0.65rem] tracking-[0.15em] uppercase text-[#9B8B7E]">
              Heritage in Every Stitch
            </p>
            <p className="text-[0.72rem] text-[#9B8B7E]">
              Private Consultations across Lahore, Islamabad, Rawalpindi &amp; Peshawar
            </p>
          </div>
        </div>
      )}
    </>
  );
}
