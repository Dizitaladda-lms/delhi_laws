"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, Menu, X } from "lucide-react";
import BrandLogo from "@/components/layout/BrandLogo";

const examsMenu = {
  label: "Exams",
  links: [
    { label: "CLAT", href: "/exam/clat" },
    { label: "AILET", href: "/exam/ailet" },
    { label: "LNAT", href: "/exam/lnat" },
    { label: "SLAT", href: "/exam/slat" },
    { label: "MAH-CET Law (5 Yr. LL.B.)", href: "/exam/mah-cet-law" },
    { label: "NMIMS-LAT", href: "/exam/nmims-lat" },
  ],
};

const freeResourcesMenu = {
  label: "Free Resources",
  links: [
    { label: "Current Affairs", href: "/current-affairs" },
    { label: "Mock Tests", href: "/mock-tests" },
    { label: "Courses & Study Material", href: "/courses" },
    { label: "Faculty", href: "/faculty" },
    { label: "Results", href: "/results" },
  ],
};

const afterMenuLinks = [
  { label: "Syllabus", href: "/exam/clat" },
  { label: "Blogs", href: "/blog" },
  { label: "About us", href: "/about" },
  { label: "Contact us", href: "/enquiry" },
];

export default function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const pathname = usePathname();

  const isActive = (href: string) => {
    if (href.includes("#")) return false;
    const route = href.split("#")[0];
    return pathname === route || (route !== "/" && pathname.startsWith(`${route}/`));
  };

  const linkClass = (href: string) =>
    `editorial-navbar__link${isActive(href) ? " is-active" : ""}`;

  const menuClass = (links: { href: string }[]) =>
    `editorial-navbar__link${links.some(({ href }) => isActive(href)) ? " is-active" : ""}`;

  return (
    <header className="bg-[var(--color-paper)] border-b border-[var(--color-border)] sticky top-0 z-50 editorial-navbar">
      <div className="container-custom flex items-center h-16 gap-6 editorial-navbar__inner">
        <Link
          href="/"
          className="flex items-center flex-shrink-0 mr-4 editorial-navbar__brand"
          aria-label="Delhi Law School home"
        >
          <BrandLogo className="brand-logo--navbar" priority />
        </Link>

        {/* Desktop Navigation */}
        <nav
          className="hidden lg:flex items-center gap-1 flex-1 editorial-navbar__links"
          aria-label="Main navigation"
        >
          <Link
            href="/"
            className={linkClass("/")}
            aria-current={isActive("/") ? "page" : undefined}
          >
            Home
          </Link>

          <details className="editorial-navbar__dropdown">
            <summary className={menuClass(examsMenu.links)}>
              {examsMenu.label}
              <ChevronDown size={12} aria-hidden="true" />
            </summary>
            <div className="editorial-navbar__menu">
              {examsMenu.links.map(({ label, href }) => (
                <Link
                  key={label}
                  href={href}
                  aria-current={isActive(href) ? "page" : undefined}
                >
                  {label}
                </Link>
              ))}
            </div>
          </details>

          <details className="editorial-navbar__dropdown">
            <summary className={menuClass(freeResourcesMenu.links)}>
              {freeResourcesMenu.label}
              <ChevronDown size={12} aria-hidden="true" />
            </summary>
            <div className="editorial-navbar__menu">
              {freeResourcesMenu.links.map(({ label, href }) => (
                <Link
                  key={label}
                  href={href}
                  aria-current={isActive(href) ? "page" : undefined}
                >
                  {label}
                </Link>
              ))}
            </div>
          </details>

          {afterMenuLinks.map(({ label, href }) => (
            <Link
              key={label}
              href={href}
              className={linkClass(href)}
              aria-current={isActive(href) ? "page" : undefined}
            >
              {label}
            </Link>
          ))}
        </nav>

        <div className="hidden lg:flex items-center gap-2 ml-auto flex-shrink-0 editorial-navbar__actions">
          <Link href="/login" className="editorial-navbar__login">
            Student login
          </Link>
          <Link href="/#consultation" className="btn btn-primary text-sm editorial-navbar__cta">
            Enroll now
          </Link>
        </div>

        <button
          className="lg:hidden ml-auto p-2 rounded text-[var(--color-muted)] hover:text-[var(--color-primary)]"
          onClick={() => setMobileOpen(!mobileOpen)}
          aria-label={mobileOpen ? "Close menu" : "Open menu"}
          aria-expanded={mobileOpen}
          aria-controls="mobile-navigation"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Mobile Navigation */}
      {mobileOpen && (
        <div
          id="mobile-navigation"
          className="lg:hidden border-t border-[var(--color-border)] bg-[var(--color-paper)]"
        >
          <nav
            className="container-custom py-3 flex flex-col gap-1"
            aria-label="Mobile navigation"
          >
            <Link
              href="/"
              onClick={() => setMobileOpen(false)}
              className={`editorial-navbar__mobile-link${isActive("/") ? " is-active" : ""}`}
            >
              Home
            </Link>

            {[examsMenu, freeResourcesMenu].map((menu) => (
              <details className="editorial-navbar__mobile-dropdown" key={menu.label}>
                <summary className={menuClass(menu.links)}>
                  {menu.label}
                  <ChevronDown size={14} aria-hidden="true" />
                </summary>
                <div>
                  {menu.links.map(({ label, href }) => (
                    <Link
                      key={label}
                      href={href}
                      onClick={() => setMobileOpen(false)}
                    >
                      {label}
                    </Link>
                  ))}
                </div>
              </details>
            ))}

            {afterMenuLinks.map(({ label, href }) => (
              <Link
                key={label}
                href={href}
                onClick={() => setMobileOpen(false)}
                className={`editorial-navbar__mobile-link${isActive(href) ? " is-active" : ""}`}
              >
                {label}
              </Link>
            ))}

            <div className="editorial-navbar__mobile-actions">
              <Link
                href="/login"
                onClick={() => setMobileOpen(false)}
                className="editorial-navbar__mobile-link"
              >
                Student login
              </Link>
              <Link
                href="/#consultation"
                onClick={() => setMobileOpen(false)}
                className="btn btn-primary w-full"
              >
                Enroll now
              </Link>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
