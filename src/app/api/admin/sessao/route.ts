import { NextRequest, NextResponse } from "next/server";
import { COOKIE_SESSAO, entrar, SESSAO_SEGUNDOS } from "@/lib/admin";

export async function POST(request: NextRequest) {
  try {
    const { senha } = await request.json();
    // A Vercel sobrescreve este cabeçalho com o IP real de quem acessa.
    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
    const resultado = await entrar(String(senha || ""), ip);

    if ("erro" in resultado) {
      return resultado.erro === "bloqueado"
        ? NextResponse.json(
            { error: "Muitas tentativas. Aguarde 15 minutos ou recupere a senha." },
            { status: 429 },
          )
        : NextResponse.json({ error: "Senha incorreta." }, { status: 401 });
    }

    const resposta = NextResponse.json({ ok: true });
    resposta.cookies.set(COOKIE_SESSAO, resultado.sessao, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/",
      maxAge: SESSAO_SEGUNDOS,
    });
    return resposta;
  } catch (error) {
    console.error("Erro ao entrar no painel:", error);
    return NextResponse.json(
      { error: "Não foi possível entrar agora. Tente novamente." },
      { status: 500 },
    );
  }
}

export async function DELETE() {
  const resposta = NextResponse.json({ ok: true });
  resposta.cookies.delete(COOKIE_SESSAO);
  return resposta;
}
