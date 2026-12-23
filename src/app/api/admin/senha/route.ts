import { NextRequest, NextResponse } from "next/server";
import {
  cancelarRecuperacao,
  criarRecuperacao,
  enderecoDoSite,
  podeRecuperar,
  redefinirSenha,
  registrar,
} from "@/lib/admin";
import { SENHA_MINIMA } from "@/lib/contato";
import { enviarRecuperacao } from "@/lib/email";

/** "Esqueci a senha": o link só vai para e-mails autorizados. */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const email = String(body.email || "")
      .trim()
      .toLowerCase();
    // Resposta igual para todos: não revela quais e-mails são autorizados.
    const resposta = NextResponse.json({
      notice:
        "Se este e-mail for autorizado, o link chega em instantes e vale por 1 hora. Se não aparecer, olhe o spam.",
    });
    if (!(await podeRecuperar(email))) return resposta;
    const token = await criarRecuperacao(email);
    if (!token) return resposta; // no limite, os links já enviados ainda valem

    try {
      // Depois do "#", o token não vai para os registros do servidor.
      await enviarRecuperacao(
        `${enderecoDoSite(request)}/redefinir-senha#${token}`,
        email,
      );
    } catch (error) {
      await cancelarRecuperacao(token);
      throw error;
    }
    await registrar(request, email, "Pediu link para trocar a senha");
    return resposta;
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
    const senha = String(body.senha || "");

    if (senha.length < SENHA_MINIMA || senha.length > 200) {
      return NextResponse.json(
        { error: `A senha precisa ter pelo menos ${SENHA_MINIMA} caracteres.` },
        { status: 400 },
      );
    }
    const pessoa = await redefinirSenha(String(body.token || ""), senha);
    if (!pessoa) {
      return NextResponse.json(
        {
          error:
            "Este link já foi usado ou venceu. Peça um novo em Esqueci a senha.",
        },
        { status: 400 },
      );
    }
    await registrar(request, pessoa, "Criou uma nova senha");
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Erro ao redefinir a senha:", error);
    return NextResponse.json(
      { error: "Não foi possível trocar a senha agora. Tente novamente." },
      { status: 500 },
    );
  }
}
