import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions, getAuthenticatedUserId } from "@/lib/auth";
import { getSubmissionById, deleteSubmission, updateSubmission } from "@/lib/db";
import { uploadScreenshotToGCS, deleteScreenshotFromGCS } from "@/lib/storage";
import path from "path";
import crypto from "crypto";
import { evaluateSubmission } from "@/lib/gemini";

async function getParams(req: NextRequest): Promise<{ id: string }> {
  const pathname = req.nextUrl.pathname;
  const segments = pathname.split("/");
  const id = segments[segments.length - 1];
  return { id };
}

export async function DELETE(req: NextRequest) {
  try {
    const { id: submissionId } = await getParams(req);
    const session = await getServerSession(authOptions);
    const userId = await getAuthenticatedUserId(session);
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const submission = await getSubmissionById(submissionId);

    if (!submission) {
      return NextResponse.json({ error: "Submission not found." }, { status: 404 });
    }

    if (submission.userId !== userId) {
      return NextResponse.json({ error: "You are not authorized to delete this post." }, { status: 403 });
    }

    let screenshotUrls: string[] = [];
    try {
      screenshotUrls = JSON.parse(submission.screenshots);
    } catch (e) {
      screenshotUrls = [];
    }

    for (const url of screenshotUrls) {
      await deleteScreenshotFromGCS(url);
    }

    await deleteSubmission(submissionId);

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error: any) {
    console.error("Delete submission error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const { id: submissionId } = await getParams(req);
    const session = await getServerSession(authOptions);
    const userId = await getAuthenticatedUserId(session);
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const submission = await getSubmissionById(submissionId);

    if (!submission) {
      return NextResponse.json({ error: "Submission not found." }, { status: 404 });
    }

    if (submission.userId !== userId) {
      return NextResponse.json({ error: "You are not authorized to modify this post." }, { status: 403 });
    }

    const formData = await req.formData();
    const title = formData.get("title") as string;
    const summary = formData.get("summary") as string;
    const existingScreenshotsStr = formData.get("existingScreenshots") as string;

    if (!title || !title.trim() || !summary || !summary.trim()) {
      return NextResponse.json({ error: "Title and Summary cannot be empty." }, { status: 400 });
    }

    let rawKeptScreenshots: string[] = [];
    try {
      rawKeptScreenshots = JSON.parse(existingScreenshotsStr || "[]");
    } catch (e) {
      rawKeptScreenshots = [];
    }

    let oldScreenshots: string[] = [];
    try {
      oldScreenshots = JSON.parse(submission.screenshots);
    } catch (e) {
      oldScreenshots = [];
    }

    // Security check: Only keep screenshots that legitimately belong to this submission
    const keptScreenshots = rawKeptScreenshots.filter((url) => oldScreenshots.includes(url));

    const removedScreenshots = oldScreenshots.filter((url) => !keptScreenshots.includes(url));
    for (const url of removedScreenshots) {
      await deleteScreenshotFromGCS(url);
    }

    const imageParts: { inlineData: { data: string; mimeType: string } }[] = [];
    
    for (const url of keptScreenshots) {
      if (url.startsWith("https://storage.googleapis.com/")) {
        try {
          const res = await fetch(url);
          if (res.ok) {
            const arrayBuf = await res.arrayBuffer();
            const buffer = Buffer.from(arrayBuf);
            let mimeType = "image/png";
            if (url.endsWith(".jpg") || url.endsWith(".jpeg")) mimeType = "image/jpeg";
            else if (url.endsWith(".webp")) mimeType = "image/webp";
            
            imageParts.push({
              inlineData: {
                data: buffer.toString("base64"),
                mimeType,
              },
            });
          }
        } catch (err) {
          console.warn(`Could not read file for evaluation ${url}:`, err);
        }
      }
    }

    const newFiles = formData.getAll("screenshots") as File[];
    const validNewFiles = newFiles.filter(file => file && file.name && file.size > 0);

    if (keptScreenshots.length + validNewFiles.length > 3) {
      return NextResponse.json({ error: "You can upload a maximum of 3 screenshots in total." }, { status: 400 });
    }

    const savedPaths: string[] = [...keptScreenshots];

    for (const file of validNewFiles) {
      if (file.size > 5 * 1024 * 1024) {
        return NextResponse.json({ error: `File ${file.name} exceeds the 5MB size limit.` }, { status: 400 });
      }

      const allowedMimes = ["image/png", "image/jpeg", "image/jpg", "image/webp"];
      if (!allowedMimes.includes(file.type)) {
        return NextResponse.json({ error: `Invalid file type for ${file.name}. Only PNG, JPG, JPEG, WEBP are allowed.` }, { status: 400 });
      }

      const ext = path.extname(file.name).toLowerCase();
      const allowedExts = [".png", ".jpg", ".jpeg", ".webp"];
      if (!allowedExts.includes(ext)) {
        return NextResponse.json({ error: `Invalid extension for ${file.name}.` }, { status: 400 });
      }

      const safeFilename = `${crypto.randomUUID()}${ext}`;
      const bytes = await file.arrayBuffer();
      const buffer = Buffer.from(bytes);

      const gcsUrl = await uploadScreenshotToGCS(buffer, safeFilename, file.type);
      savedPaths.push(gcsUrl);

      const base64Data = buffer.toString("base64");
      imageParts.push({
        inlineData: {
          data: base64Data,
          mimeType: file.type,
        },
      });
    }

    let score = 0.0;
    let evaluationReason = "";
    try {
      const evalResult = await evaluateSubmission(title, summary, imageParts);
      score = evalResult.score;
      evaluationReason = evalResult.reason;
    } catch (err: any) {
      console.error("Gemini evaluation error during edit:", err);
    }

    const updatedSubmission = await updateSubmission(submissionId, {
      title: title.trim(),
      summary: summary.trim(),
      screenshots: JSON.stringify(savedPaths),
      score,
      evaluationReason,
    });

    return NextResponse.json({ success: true, submission: updatedSubmission }, { status: 200 });
  } catch (error: any) {
    console.error("Update submission error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
