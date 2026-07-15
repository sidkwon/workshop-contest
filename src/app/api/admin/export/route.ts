import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { isAdmin } from "@/lib/admin";
import { getAllSubmissionsWithDetails } from "@/lib/db";

function escapeCsvCell(cell: any): string {
  if (cell === null || cell === undefined) return "";
  const str = String(cell).replace(/"/g, '""');
  if (str.search(/("|,|\n|\r)/g) >= 0) {
    return `"${str}"`;
  }
  return str;
}

export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !isAdmin(session?.user?.email)) {
      return NextResponse.json({ error: "Forbidden. Admin access only." }, { status: 403 });
    }

    const submissions = await getAllSubmissionsWithDetails();
    
    // Sort by votes (descending), then score (descending)
    const sorted = [...submissions].sort((a, b) => {
      const voteDiff = (b.votes?.length || 0) - (a.votes?.length || 0);
      if (voteDiff !== 0) return voteDiff;
      return (b.score || 0) - (a.score || 0);
    });

    const headers = [
      "순위",
      "프로젝트명",
      "제출자 이름",
      "제출자 이메일",
      "Gemini 평점",
      "득표수",
      "요약 설명",
      "평가 의견",
      "해시태그",
      "등록 일시",
      "스크린샷 URL"
    ];

    const rows = sorted.map((sub, idx) => {
      let hashtagsStr = "";
      try {
        const parsed = JSON.parse(sub.hashtags || "[]");
        hashtagsStr = Array.isArray(parsed) ? parsed.join(" ") : "";
      } catch (e) {
        hashtagsStr = "";
      }

      let screenshotsStr = "";
      try {
        const parsed = JSON.parse(sub.screenshots || "[]");
        screenshotsStr = Array.isArray(parsed) ? parsed.join(" ; ") : "";
      } catch (e) {
        screenshotsStr = "";
      }

      return [
        idx + 1,
        sub.title || "",
        sub.user?.name || "참석자",
        sub.userId || "", // user email is used as userId in Firestore
        sub.score !== undefined && sub.score !== null ? sub.score.toFixed(1) : "N/A",
        sub.votes?.length || 0,
        sub.summary || "",
        sub.evaluationReason || "",
        hashtagsStr,
        new Date(sub.createdAt).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" }),
        screenshotsStr
      ].map(escapeCsvCell).join(",");
    });

    // Prefix UTF-8 BOM (\uFEFF) for Excel Korean compatibility
    const csvContent = "\uFEFF" + [headers.join(","), ...rows].join("\r\n");

    const response = new NextResponse(csvContent, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="gemini_workshop_report_${new Date().toISOString().slice(0, 10)}.csv"`,
      },
    });

    return response;
  } catch (error: any) {
    console.error("Admin export error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
