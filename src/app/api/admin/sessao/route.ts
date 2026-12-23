import { NextRequest, NextResponse } from "next/server";
import {
  colaboradorAtual,
  COOKIE_SESSAO,
  entrar,
  registrar,
  SESSAO_SEGUNDOS,
} from "@/lib/admin";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const email = String(body.email || "")
      .trim()
      .toLowerCase();
    const resultado = await entrar(request, email, String(body.senha || ""));

    if ("erro" in resultado) {
      return resultado.erro === "bloqueado"
        ? NextResponse.json(
            {
              error:
                "Muitas tentativas. Aguarde 15 minutos ou recupere a senha.",
            },
            { status: 429 },
          )
        : NextResponse.json(
            { error: "E-mail ou senha incorretos." },
            { status: 401 },
          );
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

export async function DELETE(request: NextRequest) {
  try {
    const pessoa = await colaboradorAtual(request);
    if (pessoa) await registrar(request, pessoa, "Saiu do painel");
  } catch (error) {
    // Sair funciona mesmo se o registro falhar.
    console.error("Erro ao registrar a saída:", error);
  }
  const resposta = NextResponse.json({ ok: true });
  resposta.cookies.delete(COOKIE_SESSAO);
  return resposta;
}
