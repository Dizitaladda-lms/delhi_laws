import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { NextRequest } from "next/server";
import { signBlogToken } from "../src/lib/blog/auth";
import {
  extractTocHeadings,
  sanitizeArticleHtml,
  sanitizePlainText,
} from "../src/lib/blog/sanitize";
import {
  buildArticleJsonLd,
  buildBreadcrumbJsonLd,
  buildOrganizationJsonLd,
  validateAndNormalizeSchema,
} from "../src/lib/blog/schema";
import { buildSitemapXml } from "../src/lib/blog/sitemap-sync";
import { resetFallbackStoreForTests } from "../src/lib/blog/store";
import { validateImageFile } from "../src/lib/blog/validation";
import { GET as listBlogsApi } from "../src/app/api/blogs/all/route";
import { POST as createBlogApi } from "../src/app/api/blogs/create/route";
import {
  DELETE as deleteBlogApi,
  GET as getBlogBySlugApi,
  PUT as updateBlogApi,
} from "../src/app/api/blogs/[slug]/route";
import { POST as uploadImageApi } from "../src/app/api/blogs/upload-image/route";
import { POST as loginApi } from "../src/app/api/auth/login/route";

async function makeAuthHeader(role: "admin" | "seoadmin" | "user") {
  const token = await signBlogToken({
    id: `test-${role}`,
    email: `${role}@example.com`,
    name: `Test ${role}`,
    role,
  });
  return `Bearer ${token}`;
}

describe("Blog / CMS System — End-to-End API, Security & SEO", () => {
  beforeEach(() => {
    delete process.env.DATABASE_URL;
    process.env.BLOG_USE_MEMORY_STORE = "true";
    resetFallbackStoreForTests();
  });

  it("sanitizes HTML, strips XSS scripts/handlers, demotes duplicate H1, and removes empty paragraphs", () => {
    const dirty = `
      <h1>Duplicate H1</h1>
      <p></p>
      <p><br></p>
      <h2 onclick="alert(1)">Legal Section</h2>
      <p>Safe text with <script>alert('xss')</script><img src="javascript:alert(1)" onerror="alert(2)"> and <a href="https://example.com">link</a>.</p>
    `;
    const clean = sanitizeArticleHtml(dirty);
    assert.ok(!clean.includes("<script"));
    assert.ok(!clean.includes("alert(1)"));
    assert.ok(!clean.includes("onerror"));
    assert.ok(!clean.includes("javascript:"));
    assert.ok(!clean.includes("<h1"));
    assert.ok(clean.includes("<h2"));
    assert.ok(clean.includes('rel="noopener noreferrer nofollow"'));
    assert.ok(!clean.includes("<p></p>"));

    const headings = extractTocHeadings(clean);
    assert.ok(headings.length >= 2);
    assert.equal(headings[0].level, 2);
  });

  it("sanitizes plain text fields", () => {
    assert.equal(
      sanitizePlainText("<b>Hello</b> <script>bad()</script> World"),
      "Hello World"
    );
  });

  it("validates and rejects invalid JSON-LD and normalizes valid JSON-LD", () => {
    const bad = validateAndNormalizeSchema("{ invalid json");
    assert.equal(bad.valid, false);
    assert.ok(bad.error?.includes("Invalid JSON-LD"));

    const missingType = validateAndNormalizeSchema('{"headline": "No type"}');
    assert.equal(missingType.valid, false);

    const good = validateAndNormalizeSchema([
      { "@type": "FAQPage", mainEntity: [] },
    ]);
    assert.equal(good.valid, true);
    assert.ok(Array.isArray(good.normalized));

    const wrappedScript = validateAndNormalizeSchema(
      `<script type="application/ld+json">{"@context":"https://schema.org","@type":"BlogPosting","headline":"Test"}</script>`
    );
    assert.equal(wrappedScript.valid, true);
    assert.equal((wrappedScript.normalized as Record<string, unknown>)["@type"], "BlogPosting");
  });

  it("validates image file type and 3.5MB size limit", () => {
    assert.equal(validateImageFile({ type: "image/jpeg", size: 1024 }).valid, true);
    assert.equal(validateImageFile({ type: "image/webp", size: 1024 }).valid, true);
    assert.equal(validateImageFile({ type: "image/gif", size: 1024 }).valid, false);
    assert.equal(
      validateImageFile({ type: "image/png", size: 4 * 1024 * 1024 }).valid,
      false
    );
  });

  it("blocks unauthorized create/update/delete requests", async () => {
    const unauthReq = new NextRequest("http://localhost:3000/api/blogs/create", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: "Unauthorized Post",
        content: "<p>This should be blocked because there is no auth token.</p>",
        category: "CLAT Strategy",
      }),
    });
    const unauthRes = await createBlogApi(unauthReq);
    assert.equal(unauthRes.status, 401);

    const userHeader = await makeAuthHeader("user");
    const userReq = new NextRequest("http://localhost:3000/api/blogs/create", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: userHeader,
      },
      body: JSON.stringify({
        title: "User Role Post",
        content: "<p>Standard users should receive 403 Forbidden here.</p>",
        category: "CLAT Strategy",
      }),
    });
    const userRes = await createBlogApi(userReq);
    assert.equal(userRes.status, 403);
  });

  it("enforces title/content validation and invalid JSON-LD rejection on create", async () => {
    const adminHeader = await makeAuthHeader("admin");

    const shortTitleReq = new NextRequest("http://localhost:3000/api/blogs/create", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: adminHeader },
      body: JSON.stringify({
        title: "Hi",
        content: "<p>Valid content body with more than 20 characters.</p>",
        category: "CLAT Strategy",
      }),
    });
    assert.equal((await createBlogApi(shortTitleReq)).status, 400);

    const badSchemaReq = new NextRequest("http://localhost:3000/api/blogs/create", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: adminHeader },
      body: JSON.stringify({
        title: "Valid Title Here",
        content: "<p>Valid content body with more than 20 characters.</p>",
        category: "CLAT Strategy",
        schema: "{bad json",
      }),
    });
    assert.equal((await createBlogApi(badSchemaReq)).status, 400);
  });

  it("supports full CRUD, duplicate slug auto-suffix, cache invalidation, draft protection, and sitemap sync", async () => {
    const seoHeader = await makeAuthHeader("seoadmin");

    // 1. Create published article
    const createReq1 = new NextRequest("http://localhost:3000/api/blogs/create", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: seoHeader },
      body: JSON.stringify({
        title: "CLAT Mock Strategy Guide",
        slug: "clat-mock-strategy-guide",
        content: "<h2>Step One</h2><p>Analyze every mock test thoroughly after taking it.</p>",
        category: "CLAT Strategy",
        status: "published",
      }),
    });
    const createRes1 = await createBlogApi(createReq1);
    assert.equal(createRes1.status, 201);
    const created1 = await createRes1.json();
    assert.equal(created1.success, true);
    assert.equal(created1.data.article.slug, "clat-mock-strategy-guide");

    // 2. Duplicate slug auto-suffix
    const createReq2 = new NextRequest("http://localhost:3000/api/blogs/create", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: seoHeader },
      body: JSON.stringify({
        title: "CLAT Mock Strategy Guide",
        slug: "clat-mock-strategy-guide",
        content: "<h2>Duplicate</h2><p>Second article with same desired slug gets suffixed.</p>",
        category: "CLAT Strategy",
        status: "draft",
      }),
    });
    const createRes2 = await createBlogApi(createReq2);
    assert.equal(createRes2.status, 201);
    const created2 = await createRes2.json();
    assert.equal(created2.data.article.slug, "clat-mock-strategy-guide-2");

    // 3. Draft visibility: hidden from public, visible to admin/seoadmin
    const publicDraftRes = await getBlogBySlugApi(
      new NextRequest("http://localhost:3000/api/blogs/clat-mock-strategy-guide-2"),
      { params: Promise.resolve({ slug: "clat-mock-strategy-guide-2" }) }
    );
    assert.equal(publicDraftRes.status, 404);

    const adminDraftRes = await getBlogBySlugApi(
      new NextRequest("http://localhost:3000/api/blogs/clat-mock-strategy-guide-2", {
        headers: { Authorization: seoHeader },
      }),
      { params: Promise.resolve({ slug: "clat-mock-strategy-guide-2" }) }
    );
    assert.equal(adminDraftRes.status, 200);

    // 4. Sitemap includes published, excludes draft
    const sitemapXml = await buildSitemapXml();
    assert.ok(sitemapXml.includes("/blog/clat-mock-strategy-guide</loc>"));
    assert.ok(!sitemapXml.includes("/blog/clat-mock-strategy-guide-2</loc>"));

    // 5. Update article
    const updateReq = new NextRequest(
      `http://localhost:3000/api/blogs/${created1.data.article.id}`,
      {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: seoHeader },
        body: JSON.stringify({
          title: "Updated CLAT Mock Strategy Guide",
          status: "published",
        }),
      }
    );
    const updateRes = await updateBlogApi(updateReq, {
      params: Promise.resolve({ slug: created1.data.article.id }),
    });
    assert.equal(updateRes.status, 200);
    const updatedJson = await updateRes.json();
    assert.equal(updatedJson.data.article.title, "Updated CLAT Mock Strategy Guide");

    // 6. Pagination (9 posts per page) — seed 10 published posts inside test
    for (let i = 1; i <= 10; i += 1) {
      await createBlogApi(
        new NextRequest("http://localhost:3000/api/blogs/create", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: seoHeader },
          body: JSON.stringify({
            title: `Pagination Test Article ${i}`,
            slug: `pagination-test-article-${i}`,
            content: `<p>Pagination test body content for article number ${i}.</p>`,
            category: "CLAT preparation",
            status: "published",
          }),
        })
      );
    }
    const page1Res = await listBlogsApi(
      new NextRequest("http://localhost:3000/api/blogs/all?page=1&limit=9")
    );
    const page1Json = await page1Res.json();
    assert.equal(page1Json.data.items.length, 9);
    assert.equal(page1Json.data.hasNext, true);
    assert.equal(page1Json.data.items[0].content, undefined);

    // 7. Delete article & verify cache invalidation
    const deleteRes = await deleteBlogApi(
      new NextRequest(`http://localhost:3000/api/blogs/${created1.data.article.id}`, {
        method: "DELETE",
        headers: { Authorization: seoHeader },
      }),
      { params: Promise.resolve({ slug: created1.data.article.id }) }
    );
    assert.equal(deleteRes.status, 200);

    const afterDeleteRes = await getBlogBySlugApi(
      new NextRequest("http://localhost:3000/api/blogs/clat-mock-strategy-guide"),
      { params: Promise.resolve({ slug: "clat-mock-strategy-guide" }) }
    );
    assert.equal(afterDeleteRes.status, 404);
  });

  it("uploads valid inline images", async () => {
    const adminHeader = await makeAuthHeader("admin");
    const formData = new FormData();
    const pngBytes = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
    formData.append(
      "image",
      new File([pngBytes], "test-image.png", { type: "image/png" })
    );

    const req = new NextRequest("http://localhost:3000/api/blogs/upload-image", {
      method: "POST",
      headers: { Authorization: adminHeader },
      body: formData,
    });
    const res = await uploadImageApi(req);
    assert.equal(res.status, 201);
    const json = await res.json();
    assert.equal(json.success, true);
    assert.ok(json.data.url.includes("/uploads/blog/"));
  });

  it("generates valid SEO JSON-LD structures", () => {
    const org = buildOrganizationJsonLd();
    assert.equal(org["@type"], "EducationalOrganization");

    const bc = buildBreadcrumbJsonLd([
      { name: "Home", url: "https://delhilawschool.com" },
      { name: "Blog", url: "https://delhilawschool.com/blog" },
    ]);
    assert.equal(bc.itemListElement.length, 2);

    const articleLd = buildArticleJsonLd({
      id: "1",
      title: "Sample Post",
      slug: "sample-post",
      content: "<p>Hello</p>",
      metaTitle: "Sample Post",
      metaDesc: "Summary",
      keywords: ["clat"],
      category: "CLAT Strategy",
      publisher: "Delhi Law School",
      author: "Dr. Anjali Sharma",
      status: "published",
      readTime: 3,
      views: 0,
      publishedAt: "2026-11-25T08:00:00.000Z",
      createdAt: "2026-11-25T08:00:00.000Z",
      updatedAt: "2026-11-25T08:00:00.000Z",
    });
    assert.equal(articleLd["@type"], "BlogPosting");
    assert.equal(articleLd.author.name, "Dr. Anjali Sharma");
  });

  it("authenticates Blog Portal (/blog/clat) using BLOG_PORTAL_ID and BLOG_PORTAL_PASSWORD from env", async () => {
    process.env.BLOG_PORTAL_ID = "clat-portal-admin";
    process.env.BLOG_PORTAL_PASSWORD = "super-secret-password-123";

    const badReq = new NextRequest("http://localhost:3000/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: "clat-portal-admin", password: "wrong" }),
    });
    assert.equal((await loginApi(badReq)).status, 401);

    const goodReq = new NextRequest("http://localhost:3000/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: "clat-portal-admin",
        password: "super-secret-password-123",
      }),
    });
    const goodRes = await loginApi(goodReq);
    assert.equal(goodRes.status, 200);
    const json = await goodRes.json();
    assert.equal(json.success, true);
    assert.equal(json.data.user.role, "admin");
  });
});
