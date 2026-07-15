import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { generateSummary } from "@/lib/gemini";

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { chatLog, name, description, instructions } = await req.json();
    const targetInstructions = instructions || chatLog;
    if (!targetInstructions || !targetInstructions.trim()) {
      return NextResponse.json({ error: "Instructions or chat log is empty." }, { status: 400 });
    }

    const result = await generateSummary(targetInstructions, name, description);
    return NextResponse.json(result, { status: 200 });
  } catch (error: any) {
    console.error("Summarization preview error:", error);
    return NextResponse.json({ error: error.message || "Failed to generate summary." }, { status: 500 });
  }
}
