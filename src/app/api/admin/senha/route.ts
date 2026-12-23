import { NextRequest, NextResponse } from "next/server";
import {
  cancelarRecuperacao,
  criarRecuperacao,
  redefinirSenha,
} from "@/lib/admin";
import { APAE_EMAIL, SENHA_MINIMA } from "@/lib/contato";
import { enviarRecuperacao } from "@/lib/email";

/** "Esqueci a senha": o link vai sempre, e só, para o e-mail oficial da APAE. */
export async function POST(request: NextRequest) {
  try {
    const token = await criarRecuperacao();
    if (!token) {
      return NextResponse.json(
        { error: `Já enviamos links há pouco. Procure em ${APAE_EMAIL}, inclusive no spam.` },
        { status: 429 },
      );
    }
    const producao = process.env.VERCEL_PROJECT_PRODUCTION_URL;
    const site = producao ? `https://${producao}` : request.nextUrl.origin;
    try {
      // Depois do "#", o token não vai para os registros do servidor.
      await enviarRecuperacao(`${site}/redefinir-senha#${token}`);
    } catch (error) {
      await cancelarRecuperacao(token);
      throw error;
    }
    return NextResponse.json({
      notice: `Enviamos um link para ${APAE_EMAIL}. Ele vale por 1 hora. Se não aparecer, olhe o spam.`,
    });
  } catch (error) {
    console.error("Erro ao enviar a recuperação de senha:", error);
    return NextResponse.json(
      { error: "Não foi possível enviar o link agora. Tente novamente." },
      { status: 500 },
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const nomeColaborador = String(body.nomeColaborador || "").trim();
    const senha = String(body.senha || "");

    if (nomeColaborador.length < 3 || nomeColaborador.length > 80) {
      return NextResponse.json(
        { error: "Informe seu nome (de 3 a 80 caracteres)." },
        { status: 400 },
      );
    }
    if (senha.length < SENHA_MINIMA || senha.length > 200) {
      return NextResponse.json(
        { error: `A senha precisa ter pelo menos ${SENHA_MINIMA} caracteres.` },
        { status: 400 },
      );
    }
    if (!(await redefinirSenha(String(body.token || ""), senha, nomeColaborador))) {
      return NextResponse.json(
        { error: "Este link já foi usado ou venceu. Peça um novo em Esqueci a senha." },
        { status: 400 },
      );
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Erro ao redefinir a senha:", error);
    return NextResponse.json(
      { error: "Não foi possível trocar a senha agora. Tente novamente." },
      { status: 500 },
    );
  }
}
