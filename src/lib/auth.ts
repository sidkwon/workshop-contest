import { AuthOptions } from "next-auth";
import GoogleProvider from "next-auth/providers/google";
import { findUserByEmail, upsertUser } from "./db";

export const authOptions: AuthOptions = {
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID || "",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET || "",
    }),
  ],
  session: {
    strategy: "jwt",
  },
  callbacks: {
    async signIn({ user, account, profile }) {
      if (account?.provider === "google" && profile?.email) {
        // Optional domain validation
        const allowedDomainsEnv = process.env.ALLOWED_DOMAINS;
        if (allowedDomainsEnv && allowedDomainsEnv.trim() !== "") {
          const allowedDomains = allowedDomainsEnv
            .split(",")
            .map((d) => d.trim());
          if (!allowedDomains.includes("*")) {
            const emailDomain = profile.email.split("@")[1];
            if (!emailDomain || !allowedDomains.includes(emailDomain.toLowerCase())) {
              console.warn(`Sign-in rejected: domain ${emailDomain} is not allowed.`);
              return false; // Deny sign-in (Fail Close)
            }
          }
        }

        // Save/Update user in Firestore
        try {
          await upsertUser(profile.email, {
            name: profile.name || user.name,
            image: user.image || profile.image,
          });
        } catch (error) {
          console.error("Error upserting user in Firestore during signIn:", error);
          return false; // Fail Close
        }
      }
      return true;
    },
    async jwt({ token, profile }) {
      if (token.email) {
        try {
          let dbUser = await findUserByEmail(token.email);
          if (!dbUser) {
            dbUser = await upsertUser(token.email, {
              name: token.name || "User",
              image: (token.picture as string) || null,
            });
          }
          token.userId = dbUser.id;
        } catch (error) {
          console.error("Error querying/creating user in jwt callback:", error);
        }
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        // Inject DB User ID into session
        (session.user as any).id = token.userId;
      }
      return session;
    },
  },
  pages: {
    signIn: "/login",
  },
};

export async function getAuthenticatedUserId(session: any): Promise<string | null> {
  if (!session || !session.user || !session.user.email) return null;
  let userId = session.user.id;
  try {
    let dbUser = await findUserByEmail(session.user.email);
    if (!dbUser) {
      dbUser = await upsertUser(session.user.email, {
        name: session.user.name || "User",
        image: session.user.image || null,
      });
    }
    return dbUser.id;
  } catch (err) {
    console.error("Error ensuring db user in getAuthenticatedUserId:", err);
    return userId || null;
  }
}
