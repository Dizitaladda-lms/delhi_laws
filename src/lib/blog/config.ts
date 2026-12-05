import { BUSINESS_CONTACT, BUSINESS_NAME } from "@/lib/site-details";

export interface BrandBlogConfig {
  brandName: string;
  logo: string;
  favicon: string;
  colors: {
    primary: string;
    secondary: string;
    background: string;
    surface: string;
    text: string;
    muted: string;
    border: string;
  };
  fonts: {
    heading: string;
    body: string;
  };
  apiBaseUrl: string;
  siteUrl: string;
  homepageUrl: string;
  defaultPublisher: string;
  defaultAuthor: string;
  socialLinks: {
    instagram: string;
    email: string;
    phone: string;
  };
  footerContent: {
    tagline: string;
    copyright: string;
  };
  defaultMeta: {
    title: string;
    description: string;
    keywords: string[];
  };
  blog: {
    postsPerPage: number;
    maxUploadSizeBytes: number;
    maxUploadSizeLabel: string;
    allowedImageMimeTypes: readonly string[];
    categories: readonly string[];
    cacheTtlMs: number;
  };
}

const rawSiteUrl =
  process.env.SITE_URL ||
  process.env.NEXT_PUBLIC_SITE_URL ||
  process.env.FRONTEND_URL ||
  "https://delhilawschool.com";

const normalizedSiteUrl = rawSiteUrl.replace(/\/+$/, "");

const parsedMaxSize = Number(process.env.BLOG_UPLOAD_MAX_SIZE || 3.5 * 1024 * 1024);
const maxUploadSizeBytes =
  Number.isFinite(parsedMaxSize) && parsedMaxSize > 0
    ? parsedMaxSize
    : 3.5 * 1024 * 1024;

export const BLOG_CONFIG: BrandBlogConfig = {
  brandName: BUSINESS_NAME,
  logo: "/logo.jpeg",
  favicon: "/favicon.ico",
  colors: {
    primary: "#142B45",
    secondary: "#263B50",
    background: "#F5F1E8",
    surface: "#D8D0C2",
    text: "#142B45",
    muted: "#263B50",
    border: "#D8D0C2",
  },
  fonts: {
    heading: "var(--font-inter), Inter, system-ui, sans-serif",
    body: "var(--font-inter), Inter, system-ui, sans-serif",
  },
  apiBaseUrl: process.env.NEXT_PUBLIC_API_BASE_URL || "/api",
  siteUrl: normalizedSiteUrl,
  homepageUrl: normalizedSiteUrl,
  defaultPublisher: BUSINESS_NAME,
  defaultAuthor: `${BUSINESS_NAME} Editorial Team`,
  socialLinks: {
    instagram: BUSINESS_CONTACT.instagram.href,
    email: BUSINESS_CONTACT.email.href,
    phone: BUSINESS_CONTACT.phone.href,
  },
  footerContent: {
    tagline:
      "Thoughtful preparation for CLAT and AILET, and the legal mind you're building along the way.",
    copyright: `© ${new Date().getFullYear()} ${BUSINESS_NAME}. All rights reserved.`,
  },
  defaultMeta: {
    title: `Our Latest Blogs — CLAT, AILET & Law Entrance Insights | ${BUSINESS_NAME}`,
    description:
      `Expert articles, legal reasoning guides, current affairs analysis, and preparation strategies for CLAT, AILET, and top NLU admissions by ${BUSINESS_NAME}.`,
    keywords: [
      "CLAT blog",
      "CLAT preparation tips",
      "AILET strategy",
      "legal reasoning guide",
      "NLU admission",
      "law entrance exam",
      BUSINESS_NAME,
    ],
  },
  blog: {
    postsPerPage: 9,
    maxUploadSizeBytes,
    maxUploadSizeLabel: `${(maxUploadSizeBytes / (1024 * 1024)).toFixed(1)}MB`,
    allowedImageMimeTypes: ["image/jpeg", "image/jpg", "image/png", "image/webp"],
    categories: [
      "CLAT preparation",
      "SLAT Preparation",
      "AILET Preperation",
      "Other Law Entrance exam",
      "Judiciary & Judicial Services",
      "Legal Education & Career",
      "Law School & Admission",
      "Exam Updates & Notification",
      "Legal Awareness & Current Affairs",
      "Study Material & Resources",
    ],
    cacheTtlMs: 60 * 1000,
  },
};
