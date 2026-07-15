import { Firestore } from "@google-cloud/firestore";

const firestore = new Firestore({
  projectId: process.env.GOOGLE_CLOUD_PROJECT || process.env.GCLOUD_PROJECT || "YOUR_GCP_PROJECT_ID",
});

export const db = firestore;

export interface DbUser {
  id: string;
  email: string;
  name: string | null;
  image: string | null;
  createdAt: number;
}

export interface DbSubmission {
  id: string;
  userId: string;
  title: string;
  rawChatLog: string;
  summary: string;
  screenshots: string;
  hashtags: string;
  score?: number | null;
  evaluationReason?: string | null;
  createdAt: number;
}

export interface DbVote {
  userId: string;
  submissionId: string;
}

// User helper methods
export async function findUserByEmail(email: string): Promise<DbUser | null> {
  try {
    const doc = await db.collection("users").doc(email).get();
    if (!doc.exists) return null;
    return doc.data() as DbUser;
  } catch (error) {
    console.error("Firestore findUserByEmail error:", error);
    return null;
  }
}

export async function upsertUser(email: string, data: { name?: string | null; image?: string | null }): Promise<DbUser> {
  try {
    const ref = db.collection("users").doc(email);
    const doc = await ref.get();
    if (doc.exists) {
      const existing = doc.data() as DbUser;
      const updated = {
        ...existing,
        name: data.name !== undefined ? data.name : existing.name,
        image: data.image !== undefined ? data.image : existing.image,
      };
      await ref.set(updated, { merge: true });
      return updated;
    } else {
      const newUser: DbUser = {
        id: email,
        email,
        name: data.name || "User",
        image: data.image || null,
        createdAt: Date.now(),
      };
      await ref.set(newUser);
      return newUser;
    }
  } catch (error) {
    console.error("Firestore upsertUser error:", error);
    return {
      id: email,
      email,
      name: data.name || "User",
      image: data.image || null,
      createdAt: Date.now(),
    };
  }
}

// Submissions helper methods
export async function getAllSubmissionsWithDetails() {
  try {
    const [subsSnap, usersSnap, votesSnap] = await Promise.all([
      db.collection("submissions").orderBy("createdAt", "desc").get(),
      db.collection("users").get(),
      db.collection("votes").get(),
    ]);

    const usersMap = new Map<string, DbUser>();
    usersSnap.forEach((doc) => {
      const u = doc.data() as DbUser;
      usersMap.set(u.id, u);
    });

    const votesBySub = new Map<string, DbVote[]>();
    votesSnap.forEach((doc) => {
      const v = doc.data() as DbVote;
      const list = votesBySub.get(v.submissionId) || [];
      list.push(v);
      votesBySub.set(v.submissionId, list);
    });

    const results: any[] = [];
    subsSnap.forEach((doc) => {
      const sub = doc.data() as DbSubmission;
      const u = usersMap.get(sub.userId) || { name: "참석자", image: null };
      const subVotes = votesBySub.get(sub.id) || [];
      results.push({
        ...sub,
        user: { name: u.name, image: u.image },
        votes: subVotes,
        createdAt: new Date(sub.createdAt),
      });
    });

    return results;
  } catch (error) {
    console.error("Firestore getAllSubmissionsWithDetails error:", error);
    return [];
  }
}

export async function createSubmission(data: Omit<DbSubmission, "id" | "createdAt">): Promise<DbSubmission> {
  const ref = db.collection("submissions").doc();
  const newSub: DbSubmission = {
    ...data,
    id: ref.id,
    createdAt: Date.now(),
  };
  await ref.set(newSub);
  return newSub;
}

export async function getSubmissionById(id: string): Promise<DbSubmission | null> {
  try {
    const doc = await db.collection("submissions").doc(id).get();
    if (!doc.exists) return null;
    return doc.data() as DbSubmission;
  } catch (error) {
    console.error("Firestore getSubmissionById error:", error);
    return null;
  }
}

export async function updateSubmission(id: string, data: Partial<DbSubmission>): Promise<DbSubmission | null> {
  const ref = db.collection("submissions").doc(id);
  await ref.set(data, { merge: true });
  return getSubmissionById(id);
}

export async function deleteSubmission(id: string): Promise<void> {
  await db.collection("submissions").doc(id).delete();
  const votesSnap = await db.collection("votes").where("submissionId", "==", id).get();
  if (!votesSnap.empty) {
    const batch = db.batch();
    votesSnap.forEach((doc) => {
      batch.delete(doc.ref);
    });
    await batch.commit();
  }
}

// Votes helper methods
export async function getUserVotes(userId: string): Promise<string[]> {
  try {
    const snap = await db.collection("votes").where("userId", "==", userId).get();
    const ids: string[] = [];
    snap.forEach((doc) => {
      ids.push((doc.data() as DbVote).submissionId);
    });
    return ids;
  } catch (error) {
    console.error("Firestore getUserVotes error:", error);
    return [];
  }
}

export async function hasUserVoted(userId: string, submissionId: string): Promise<boolean> {
  try {
    const doc = await db.collection("votes").doc(`${userId}_${submissionId}`).get();
    return doc.exists;
  } catch (error) {
    console.error("Firestore hasUserVoted error:", error);
    return false;
  }
}

export async function countUserVotes(userId: string): Promise<number> {
  try {
    const snap = await db.collection("votes").where("userId", "==", userId).get();
    return snap.size;
  } catch (error) {
    console.error("Firestore countUserVotes error:", error);
    return 0;
  }
}

export async function createVote(userId: string, submissionId: string): Promise<DbVote> {
  const vote: DbVote = { userId, submissionId };
  await db.collection("votes").doc(`${userId}_${submissionId}`).set({ ...vote, createdAt: Date.now() });
  return vote;
}

export async function deleteVote(userId: string, submissionId: string): Promise<void> {
  await db.collection("votes").doc(`${userId}_${submissionId}`).delete();
}
