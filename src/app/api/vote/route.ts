import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions, getAuthenticatedUserId } from "@/lib/auth";
import { getSubmissionById, hasUserVoted, countUserVotes, createVote, deleteVote } from "@/lib/db";

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    const userId = await getAuthenticatedUserId(session);
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized. Please log in." }, { status: 401 });
    }

    const { submissionId } = await req.json();
    if (!submissionId) {
      return NextResponse.json({ error: "Submission ID is required." }, { status: 400 });
    }

    // Check if submission exists
    const submission = await getSubmissionById(submissionId);
    if (!submission) {
      return NextResponse.json({ error: "Submission not found." }, { status: 404 });
    }

    // Check if user is the author of the submission
    if (submission.userId === userId) {
      return NextResponse.json({ error: "본인이 등록한 결과물에는 투표할 수 없습니다." }, { status: 400 });
    }

    // Check if already voted for this submission
    const existing = await hasUserVoted(userId, submissionId);
    if (existing) {
      return NextResponse.json({ error: "You have already voted for this submission." }, { status: 400 });
    }

    // Check user's current total vote count (max 3 votes)
    const voteCount = await countUserVotes(userId);
    if (voteCount >= 3) {
      return NextResponse.json({ error: "You can cast a maximum of 3 votes in total." }, { status: 400 });
    }

    // Save the vote
    const vote = await createVote(userId, submissionId);

    return NextResponse.json({ success: true, vote }, { status: 200 });
  } catch (error: any) {
    console.error("Voting POST endpoint error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    const userId = await getAuthenticatedUserId(session);
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized. Please log in." }, { status: 401 });
    }

    const { submissionId } = await req.json();
    if (!submissionId) {
      return NextResponse.json({ error: "Submission ID is required." }, { status: 400 });
    }

    await deleteVote(userId, submissionId);

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error: any) {
    console.error("Voting DELETE endpoint error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
