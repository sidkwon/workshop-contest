import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { isAdmin } from "@/lib/admin";
import { getAllSubmissionsWithDetails } from "@/lib/db";

export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !isAdmin(session?.user?.email)) {
      return NextResponse.json({ error: "Forbidden. Admin access only." }, { status: 403 });
    }

    const submissions = await getAllSubmissionsWithDetails();
    return NextResponse.json(submissions, { status: 200 });
  } catch (error: any) {
    console.error("Admin report data error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
