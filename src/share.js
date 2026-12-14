// Photos -> tiny thumbnails -> link hash. No server: the link is the storage.
// Shape: Photo = { mime: "image/webp" | "image/jpeg", b64: string /* base64url */ }

export const MIN_PHOTOS = 3;
export const MAX_PHOTOS = 6;
const PER_PHOTO_BYTES = 8000;
const TIERS = [[192, 0.62], [176, 0.55], [160, 0.5], [144, 0.45], [128, 0.4], [112, 0.35]];

const toB64url = (bytes) => {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
const fromB64url = (b64) => {
  const std = b64.replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(std + "=".repeat((4 - (std.length % 4)) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
};
const MIME_CODE = { "image/webp": "w", "image/jpeg": "j" };
const CODE_MIME = { w: "image/webp", j: "image/jpeg" };

export const photoUrl = (p) => `data:${p.mime};base64,${p.b64.replace(/-/g, "+").replace(/_/g, "/")}${"=".repeat((4 - (p.b64.length % 4)) % 4)}`;

const decode = async (file) => {
  try { return await createImageBitmap(file, { imageOrientation: "from-image" }); }
  catch {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      return img;
    } finally { URL.revokeObjectURL(url); }
  }
};

const encodeSquare = (src, size, quality) => {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const w = src.width, h = src.height, s = Math.min(w, h);
  c.getContext("2d").drawImage(src, (w - s) / 2, (h - s) / 2, s, s, 0, 0, size, size);
  return new Promise((resolve) => c.toBlob(async (blob) => {
    const mime = blob.type === "image/webp" ? "image/webp" : "image/jpeg";
    if (blob.type !== mime) return c.toBlob(async (b) => resolve({ mime, bytes: new Uint8Array(await b.arrayBuffer()) }), mime, quality);
    resolve({ mime, bytes: new Uint8Array(await blob.arrayBuffer()) });
  }, "image/webp", quality));
};

/** Center-crop to a square and shrink until it fits PER_PHOTO_BYTES. */
export async function fileToPhoto(file) {
  const src = await decode(file);
  let last;
  for (const [size, q] of TIERS) {
    last = await encodeSquare(src, size, q);
    if (last.bytes.length <= PER_PHOTO_BYTES) break;
  }
  src.close?.();
  return { mime: last.mime, b64: toB64url(last.bytes) };
}

export function encodeShare(photos, title) {
  const p = photos.map((x) => MIME_CODE[x.mime] + x.b64).join(".");
  return `v1&t=${encodeURIComponent(title)}&p=${p}`;
}

/** Returns { photos, title } or null when the hash is not a valid globe. */
export function decodeShare(hash) {
  const h = hash.replace(/^#/, "");
  if (!h.startsWith("v1&")) return null;
  const params = new URLSearchParams(h.slice(3));
  const raw = params.get("p");
  if (!raw) return null;
  const photos = raw.split(".").slice(0, MAX_PHOTOS).map((s) => ({ mime: CODE_MIME[s[0]], b64: s.slice(1) }));
  if (photos.length < MIN_PHOTOS || photos.some((p) => !p.mime || !/^[A-Za-z0-9_-]+$/.test(p.b64))) return null;
  return { photos, title: (params.get("t") || "").slice(0, 28) };
}

/** Short stable fingerprint, used to show two globes hold the same photos. */
export const fingerprint = (p) => {
  let h = 2166136261;
  for (let i = 0; i < p.b64.length; i++) h = Math.imul(h ^ p.b64.charCodeAt(i), 16777619);
  return (h >>> 0).toString(16);
};
