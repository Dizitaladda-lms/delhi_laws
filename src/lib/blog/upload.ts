import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { BLOG_CONFIG } from "./config";
import { extractCloudinaryPublicId } from "./sanitize";
import { validateImageFile } from "./validation";

export interface UploadResult {
  url: string;
  publicId: string | null;
  provider: "cloudinary" | "local";
}

function isCloudinaryConfigured(): boolean {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET
  );
}

function getExtensionFromMime(mime: string, originalName?: string): string {
  if (mime === "image/png") return "png";
  if (mime === "image/webp") return "webp";
  if (mime === "image/jpeg" || mime === "image/jpg") return "jpg";
  if (originalName && /\.(png|webp|jpe?g)$/i.test(originalName)) {
    return originalName.split(".").pop()!.toLowerCase();
  }
  return "jpg";
}

export async function uploadBlogImage(
  file: File,
  folder = "blog-covers"
): Promise<UploadResult> {
  const validation = validateImageFile({
    type: file.type,
    size: file.size,
    name: file.name,
  });
  if (!validation.valid) {
    throw new Error(validation.error || "Invalid image file.");
  }

  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  if (isCloudinaryConfigured()) {
    const cloudName = process.env.CLOUDINARY_CLOUD_NAME!;
    const apiKey = process.env.CLOUDINARY_API_KEY!;
    const apiSecret = process.env.CLOUDINARY_API_SECRET!;
    const timestamp = Math.floor(Date.now() / 1000);
    const fullFolder = `dls-blog/${folder}`;

    const paramsToSign = `folder=${fullFolder}&timestamp=${timestamp}${apiSecret}`;
    const signature = crypto.createHash("sha1").update(paramsToSign).digest("hex");

    const formData = new FormData();
    formData.append("file", new Blob([buffer], { type: file.type }), file.name || "image");
    formData.append("api_key", apiKey);
    formData.append("timestamp", String(timestamp));
    formData.append("folder", fullFolder);
    formData.append("signature", signature);

    const response = await fetch(
      `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
      {
        method: "POST",
        body: formData,
      }
    );

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Cloudinary upload failed: ${errText}`);
    }

    const payload = (await response.json()) as {
      secure_url: string;
      public_id: string;
    };

    return {
      url: payload.secure_url,
      publicId: payload.public_id,
      provider: "cloudinary",
    };
  }

  // Local development fallback -> public/uploads/blog/
  const ext = getExtensionFromMime(file.type, file.name);
  const safeBase = (file.name || "image")
    .replace(/\.[^/.]+$/, "")
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .slice(0, 40);
  const uniqueName = `${safeBase || "img"}-${Date.now()}-${crypto.randomBytes(4).toString("hex")}.${ext}`;
  const uploadDir = path.join(process.cwd(), "public", "uploads", "blog");

  if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
  }
  fs.writeFileSync(path.join(uploadDir, uniqueName), buffer);

  return {
    url: `/uploads/blog/${uniqueName}`,
    publicId: null,
    provider: "local",
  };
}

export async function deleteBlogImage(imageUrl: string | null | undefined): Promise<void> {
  if (!imageUrl) return;

  const publicId = extractCloudinaryPublicId(imageUrl);
  if (publicId && isCloudinaryConfigured()) {
    try {
      const cloudName = process.env.CLOUDINARY_CLOUD_NAME!;
      const apiKey = process.env.CLOUDINARY_API_KEY!;
      const apiSecret = process.env.CLOUDINARY_API_SECRET!;
      const timestamp = Math.floor(Date.now() / 1000);
      const signature = crypto
        .createHash("sha1")
        .update(`public_id=${publicId}&timestamp=${timestamp}${apiSecret}`)
        .digest("hex");

      const formData = new FormData();
      formData.append("public_id", publicId);
      formData.append("api_key", apiKey);
      formData.append("timestamp", String(timestamp));
      formData.append("signature", signature);

      await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/destroy`, {
        method: "POST",
        body: formData,
      });
    } catch (err) {
      console.warn("Cloudinary cleanup warning:", err);
    }
    return;
  }

  if (imageUrl.startsWith("/uploads/blog/")) {
    const filename = path.basename(imageUrl);
    const targetPath = path.join(process.cwd(), "public", "uploads", "blog", filename);
    const allowedRoot = path.join(process.cwd(), "public", "uploads", "blog");
    if (targetPath.startsWith(allowedRoot) && fs.existsSync(targetPath)) {
      try {
        fs.unlinkSync(targetPath);
      } catch {
        // Ignore cleanup failure
      }
    }
  }
}

export function getUploadConstraints() {
  return {
    maxBytes: BLOG_CONFIG.blog.maxUploadSizeBytes,
    maxLabel: BLOG_CONFIG.blog.maxUploadSizeLabel,
    allowedTypes: BLOG_CONFIG.blog.allowedImageMimeTypes,
  };
}
