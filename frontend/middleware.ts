import { auth } from "@/auth";
import { NextResponse } from "next/server";

export default auth((req) => {
  const { nextUrl, auth: session } = req as any;
  const isLoggedIn = !!session;
  const roles: string[] = (session as any)?.roles ?? [];
  const isAdminGeral = roles.includes("adminGeral");

  const isAuthPage = nextUrl.pathname.startsWith("/api/auth");
  const isAcessoNegado = nextUrl.pathname === "/acesso-negado";

  if (isAuthPage) return NextResponse.next();

  if (!isLoggedIn) {
    return NextResponse.redirect(new URL("/api/auth/signin", nextUrl));
  }

  if (!isAdminGeral && !isAcessoNegado) {
    return NextResponse.redirect(new URL("/acesso-negado", nextUrl));
  }

  return NextResponse.next();
});

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};