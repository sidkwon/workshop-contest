import Navigation from "@/components/Navigation";
import Dashboard from "@/components/Dashboard";
import { getAllSubmissionsWithDetails, getUserVotes } from "@/lib/db";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";

// Force dynamic rendering to fetch live updates from database
export const dynamic = "force-dynamic";

export default async function Home() {
  const session = await getServerSession(authOptions);
  const currentUserId = session?.user ? (session.user as any).id || null : null;

  // Fetch all submissions from Firestore
  const submissions = await getAllSubmissionsWithDetails();

  // Query this active user's voted submission IDs
  let userVotes: string[] = [];
  if (currentUserId) {
    userVotes = await getUserVotes(currentUserId);
  }

  return (
    <>
      <Navigation />
      <main className="container">
        <Dashboard
          initialSubmissions={submissions}
          currentUserId={currentUserId}
          initialUserVotes={userVotes}
        />
      </main>
    </>
  );
}
