import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions, getAuthenticatedUserId } from "@/lib/auth";
import { createSubmission } from "@/lib/db";
import { uploadScreenshotToGCS } from "@/lib/storage";
import { generateSummary, evaluateSubmission } from "@/lib/gemini";
import path from "path";
import crypto from "crypto";

export async function POST(req: NextRequest) {
  try {
    // 1. Authenticate user and ensure DB record exists
    const session = await getServerSession(authOptions);
    const userId = await getAuthenticatedUserId(session);
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized. Please log in first." }, { status: 401 });
    }

    // 2. Parse Form Data
    const formData = await req.formData();
    const name = formData.get("name") as string;
    const description = formData.get("description") as string;
    const instructions = formData.get("instructions") as string || formData.get("chatLog") as string;

    if (!name || !name.trim()) {
      return NextResponse.json({ error: "Agent Designer Name is required." }, { status: 400 });
    }
    if (!instructions || !instructions.trim()) {
      return NextResponse.json({ error: "Agent Designer instructions is required." }, { status: 400 });
    }

    // 3. Process Gemini Summary
    let title = name.trim();
    let summary = description ? description.trim() : "";
    let hashtags: string[] = [];
    try {
      const result = await generateSummary(instructions, title, summary);
      if (!title) title = result.title;
      if (!summary) summary = result.description;
      hashtags = result.hashtags;
    } catch (err: any) {
      console.error("Gemini summary error:", err);
      return NextResponse.json({ error: err.message || "Failed to generate project summary." }, { status: 500 });
    }

    // 4. Process Uploaded Files (Screenshots)
    const files = formData.getAll("screenshots") as File[];
    const validFiles = files.filter(file => file && file.name && file.size > 0);

    if (validFiles.length > 3) {
      return NextResponse.json({ error: "You can upload a maximum of 3 screenshots." }, { status: 400 });
    }

    const savedPaths: string[] = [];
    const imageParts: { inlineData: { data: string; mimeType: string } }[] = [];

    for (const file of validFiles) {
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

    // 4.5. Evaluate Submission using Gemini
    let score = 0.0;
    let evaluationReason = "";
    try {
      const evalResult = await evaluateSubmission(title, summary, imageParts, instructions);
      score = evalResult.score;
      evaluationReason = evalResult.reason;
    } catch (err: any) {
      console.error("Gemini evaluation error:", err);
    }

    // 5. Store in Firestore
    const submission = await createSubmission({
      userId,
      title: title.trim(),
      rawChatLog: instructions,
      summary,
      screenshots: JSON.stringify(savedPaths),
      hashtags: JSON.stringify(hashtags),
      score,
      evaluationReason,
    });

    return NextResponse.json({ success: true, submission }, { status: 200 });
  } catch (error: any) {
    console.error("Registration endpoint error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
