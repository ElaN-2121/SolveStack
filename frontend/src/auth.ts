import NextAuth from "next-auth";
import Google from "next-auth/providers/google";

// Reads AUTH_SECRET, AUTH_GOOGLE_ID and AUTH_GOOGLE_SECRET from the environment.
// No Prisma adapter: the NestJS backend owns the database.
export const { handlers, signIn, signOut, auth } = NextAuth({
  providers: [Google],
  session: { strategy: "jwt" },
  pages: { signIn: "/login", error: "/login" },
  callbacks: {
    signIn({ profile }) {
      return profile?.email_verified === true;
    },
    jwt({ token, account }) {
      // `account` is only present at sign-in
      if (account?.provider === "google") token.googleSub = account.providerAccountId;
      return token;
    },
    // session.user.id is deliberately not set: without the adapter,
    // token.sub is no longer your database user id.
    session({ session, token }) {
      return { ...session, googleSub: token.googleSub as string | undefined };
    },
  },
});