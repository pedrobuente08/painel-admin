import NextAuth from "next-auth";
import Keycloak from "next-auth/providers/keycloak";

export const { handlers, signIn, signOut, auth } = NextAuth({
  providers: [
    Keycloak({
      clientId: process.env.KEYCLOAK_CLIENT_ID!,
      clientSecret: process.env.KEYCLOAK_CLIENT_SECRET!,
      issuer: `${process.env.KEYCLOAK_URL}/realms/${process.env.KEYCLOAK_REALM}`,
    }),
  ],
  callbacks: {
    async jwt({ token, account, profile }) {
      if (account && profile) {
        const p = profile as any;
        // Keycloak inclui realm_access no ID token apenas se configurado explicitamente.
        // Fallback: decodifica o access token, que sempre contém realm_access.roles.
        if (p.realm_access?.roles) {
          token.roles = p.realm_access.roles;
        } else if (account.access_token) {
          try {
            const payload = JSON.parse(
              Buffer.from(account.access_token.split(".")[1], "base64").toString()
            );
            token.roles = payload.realm_access?.roles ?? [];
          } catch {
            token.roles = [];
          }
        } else {
          token.roles = [];
        }
      }
      return token;
    },
    async session({ session, token }) {
      (session as any).roles = token.roles ?? [];
      return session;
    },
  },
});