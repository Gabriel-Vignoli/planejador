import { NextResponse, type NextRequest } from "next/server";

// Só organiza a navegação: quem protege os dados é a checagem de sessão em cada rota da API.
export function proxy(request: NextRequest) {
  const signedIn = request.cookies.has("planejador_session");
  if (!signedIn && request.nextUrl.pathname !== "/entrar")
    return NextResponse.redirect(new URL("/entrar", request.url));
  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!api|_next|\\.well-known|icon|apple-icon|manifest|favicon).*)",
  ],
};
