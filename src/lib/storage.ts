import { Storage } from "@google-cloud/storage";

const storage = new Storage({
  projectId: process.env.GOOGLE_CLOUD_PROJECT || process.env.GCLOUD_PROJECT || "YOUR_GCP_PROJECT_ID",
});

const BUCKET_NAME = process.env.GCS_BUCKET_NAME || 
  (process.env.GOOGLE_CLOUD_PROJECT ? `workshop-contest-uploads-${process.env.GOOGLE_CLOUD_PROJECT}` : "workshop-contest-uploads");

export async function uploadScreenshotToGCS(buffer: Buffer, filename: string, mimeType: string): Promise<string> {
  const bucket = storage.bucket(BUCKET_NAME);
  const file = bucket.file(filename);

  await file.save(buffer, {
    metadata: {
      contentType: mimeType,
      cacheControl: "public, max-age=31536000",
    },
  });

  return `https://storage.googleapis.com/${BUCKET_NAME}/${filename}`;
}

export async function deleteScreenshotFromGCS(url: string): Promise<void> {
  if (!url.startsWith(`https://storage.googleapis.com/${BUCKET_NAME}/`)) return;
  const filename = url.replace(`https://storage.googleapis.com/${BUCKET_NAME}/`, "");
  try {
    await storage.bucket(BUCKET_NAME).file(filename).delete();
  } catch (err) {
    console.warn(`Could not delete GCS file ${filename}:`, err);
  }
}
