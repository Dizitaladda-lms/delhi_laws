# Delhi Law School — CLAT Platform & Blog/CMS System

A modern, full-stack Next.js (App Router, TypeScript, Tailwind CSS v4, Prisma) platform featuring a complete **SEO-first Blog & Content Management System**.

## Blog & CMS Modules

- **Public Blog Listing (`/blog`)**: Responsive 3/2/1-column grid, category filters, search, 9-per-page pagination, loading/empty/error states, FAQ section, Open Graph, Twitter cards, and JSON-LD (`Blog`, `BreadcrumbList`, `EducationalOrganization`).
- **Individual Article Page (`/blog/[slug]`)**: Sticky navbar, breadcrumbs, single `<h1>`, reading time, desktop sticky Table of Contents (footer-safe), mobile TOC accordion, allowlist-sanitized rich HTML, responsive tables & code blocks, share bar, author card, previous/next navigation, related posts, and `BlogPosting` + custom JSON-LD schemas (`noindex` on drafts).
- **Protected Admin & SEO Studio (`/admin/blogs`, `/seo/blogs`)**: Role-based access (`admin`, `seoadmin`), search/filter/sort, publish/draft toggle, duplicate, delete confirmation, pagination.
- **Rich Article Editor (`/admin/blogs/create`, `/admin/blogs/edit/[id]`)**:
  - Auto-slug with duplicate detection & suffixing + live URL preview & copy
  - TipTap rich-text editor (headings, formatting, colors, alignment, lists, blockquotes, links, tables, code blocks, inline image upload, paste-to-upload base64 images)
  - Full SEO & Open Graph metadata
  - JSON-LD schema editor with live validation and Article / FAQ / HowTo templates
  - Featured cover image upload (JPG/PNG/WEBP, max 3.5MB) to Cloudinary or local `/public/uploads/blog/` with automatic old-asset cleanup
- **SEO & AI Crawler Endpoints**: `/sitemap.xml` (auto-synced on create/update/delete, published only), `/robots.txt`, `/llms.txt`, `/llms-full.txt`.

## Environment Setup

1. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
2. Configure environment variables:
   - `JWT_SECRET`: Strong random secret for signing session cookies & bearer tokens.
   - `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `SEO_ADMIN_EMAIL`, `SEO_ADMIN_PASSWORD`: Admin & SEO Admin login credentials (or use Prisma `User` table).
   - `DATABASE_URL` & `DIRECT_URL` *(optional in local dev)*: PostgreSQL connection string. When unset, the CMS automatically uses a local JSON store (`data/blogs.json`) pre-seeded with sample CLAT articles.
   - `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` *(optional in local dev)*: Cloudinary credentials for cloud image storage; falls back to `public/uploads/blog/` locally.
   - `SITE_URL`: Canonical production domain (e.g. `https://delhilawschool.com`).

## Commands

```bash
npm install          # Install dependencies & generate Prisma client
npm run dev          # Start development server at http://localhost:3000
npm run blog:seed    # Seed sample blog articles & sync public/sitemap.xml
npm test             # Run Blog/CMS API, security, sanitization & SEO tests
npm run lint         # Run ESLint
npm run build        # Production build
```

## REST API Endpoints

- `GET /api/blogs/all?page=1&limit=9` — Paginated listing (public: published only; admin/seoadmin: all)
- `GET /api/blogs/[slug]` — Single article by slug (drafts restricted to admin/seoadmin)
- `GET /api/blogs/id/[id]` — Single article by ID (admin/seoadmin)
- `POST /api/blogs/create` — Create article (`multipart/form-data` or JSON, admin/seoadmin)
- `PUT /api/blogs/[id]` — Update article & cover image (admin/seoadmin)
- `DELETE /api/blogs/[id]` — Delete article & clean up uploaded image (admin/seoadmin)
- `POST /api/blogs/upload-image` — Upload inline/cover image (admin/seoadmin)
- `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/session`

## Brand Customization

All brand colors, fonts, publisher defaults, categories, upload limits, and default SEO metadata can be customized in one place: `src/lib/blog/config.ts`.

## Deployment (Vercel)

1. Push the repository to GitHub/GitLab and import into Vercel.
2. Add all production environment variables from `.env.example` (including `DATABASE_URL`, `JWT_SECRET`, `CLOUDINARY_*`, `SITE_URL`).
3. Run `npx prisma db push` and `npm run blog:seed` against your production database.
4. Deploy with the default Next.js build command (`prisma generate && next build`).
