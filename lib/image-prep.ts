// Browser-only helpers for photos people upload.
//
// Phone camera photos are often 3 to 6 MB, over our 4 MB limit, and iPhones
// may save HEIC. Re-drawing the photo onto a canvas and saving it as JPEG
// fixes both: the result is usually well under 1 MB and always JPEG.

const MAX_SIDE = 2000; // pixels; plenty to read an ID or a permit
const QUALITY = 0.85;

async function decode(file: Blob): Promise<{ source: CanvasImageSource; width: number; height: number; close: () => void }> {
  if (typeof createImageBitmap === "function") {
    try {
      // "from-image" applies the photo's rotation (EXIF), so it isn't sideways.
      const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
      return { source: bmp, width: bmp.width, height: bmp.height, close: () => bmp.close() };
    } catch {
      // fall through to <img>
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("decode_failed"));
      el.src = url;
    });
    return { source: img, width: img.naturalWidth, height: img.naturalHeight, close: () => URL.revokeObjectURL(url) };
  } catch (e) {
    URL.revokeObjectURL(url);
    throw e;
  }
}

function toJpeg(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("encode_failed"))), "image/jpeg", QUALITY)
  );
}

// Shrinks a photo and turns it into a JPEG. PDFs are returned unchanged.
// Throws Error("unreadable") if the browser can't open the image.
export async function prepareImage(file: File, baseName = "photo"): Promise<File> {
  if (file.type === "application/pdf") return file;
  let decoded;
  try {
    decoded = await decode(file);
  } catch {
    throw new Error("unreadable");
  }
  try {
    const scale = Math.min(1, MAX_SIDE / Math.max(decoded.width, decoded.height));
    const w = Math.max(1, Math.round(decoded.width * scale));
    const h = Math.max(1, Math.round(decoded.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("unreadable");
    ctx.drawImage(decoded.source, 0, 0, w, h);
    const blob = await toJpeg(canvas);
    return new File([blob], `${baseName}.jpg`, { type: "image/jpeg" });
  } finally {
    decoded.close();
  }
}

// From the in-page camera: grabs the current video frame as a JPEG.
export async function captureVideoFrame(video: HTMLVideoElement, baseName = "photo"): Promise<File> {
  const scale = Math.min(1, MAX_SIDE / Math.max(video.videoWidth, video.videoHeight));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(video.videoWidth * scale);
  canvas.height = Math.round(video.videoHeight * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("unreadable");
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
  const blob = await toJpeg(canvas);
  return new File([blob], `${baseName}.jpg`, { type: "image/jpeg" });
}