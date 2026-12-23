import type { Colaborador } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import {
  cancelarRecuperacao,
  colaboradorAtual,
  contaPrincipal,
  criarRecuperacao,
  enderecoDoSite,
  registrar,
} from "@/lib/admin";
import { EMAIL_REGEX } from "@/lib/contato";
import { enviarConvite } from "@/lib/email";
import { prisma } from "@/lib/prisma";

const erro = (error: string, status: number) =>
  NextResponse.json({ error }, { status });

async function administrador(request: NextRequest) {
  const pessoa = await colaboradorAtual(request);
  return pessoa?.admin ? pessoa : null;
}

// A própria conta e as principais ficam, para o painel não perder o dono.
const protegida = (
  pessoa: Pick<Colaborador, "id" | "email">,
  admin: Colaborador,
) => pessoa.id === admin.id || contaPrincipal(pessoa.email);

async function listar(admin: Colaborador, notice?: string) {
  const [colaboradores, registros, entradas, recusadas] = await Promise.all([
    prisma.colaborador.findMany({ orderBy: { numero: "asc" } }),
    prisma.registroAcesso.findMany({
      orderBy: { criadoEm: "desc" },
      take: 200,
      omit: { ip: true }, // fica só no banco, para investigar um incidente
    }),
    prisma.registroAcesso.groupBy({
      by: ["colaborador"],
      where: { acao: "Entrou no painel", colaborador: { not: null } },
      _count: true,
      _max: { criadoEm: true },
    }),
    prisma.registroAcesso.count({
      where: {
        criadoEm: { gt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) },
        OR: ["Errou", "Bloqueado", "Tentou"].map((inicio) => ({
          acao: { startsWith: inicio },
        })),
      },
    }),
  ]);
  return NextResponse.json({
    notice,
    registros,
    recusadas,
    agora: new Date(),
    colaboradores: colaboradores.map(({ senhaHash, ...c }) => {
      const uso = entradas.find((e) => e.colaborador === c.numero);
      return {
        ...c,
        entradas: uso?._count ?? 0,
        ultimoAcesso: uso?._max.criadoEm ?? null,
        temSenha: !!senhaHash,
        protegida: protegida(c, admin),
      };
    }),
  });
}

export async function GET(request: NextRequest) {
  try {
    const admin = await administrador(request);
    if (!admin) return erro("Acesso negado.", 403);
    return await listar(admin);
  } catch (error) {
    console.error("Erro ao listar os acessos:", error);
    return erro("Não foi possível carregar os acessos.", 500);
  }
}

/** Cria a conta e manda o convite para a pessoa definir a própria senha. */
export async function POST(request: NextRequest) {
  try {
    const admin = await administrador(request);
    if (!admin) return erro("Acesso negado.", 403);
    const body = await request.json();
    const nome = String(body.nome || "").trim();
    const email = String(body.email || "")
      .trim()
      .toLowerCase();
    if (nome.length < 3 || nome.length > 80) {
      return erro("Informe o nome (de 3 a 80 caracteres).", 400);
    }
    if (email.length > 120 || !EMAIL_REGEX.test(email)) {
      return erro("Informe um e-mail válido.", 400);
    }
    if (
      contaPrincipal(email) ||
      (await prisma.colaborador.findUnique({ where: { email } }))
    ) {
      return erro("Já existe uma conta com este e-mail.", 409);
    }

    await prisma.colaborador.create({
      data: { nome, email, admin: body.admin === true },
    });
    await registrar(
      request,
      admin,
      `Criou a conta de ${nome} (${email})${body.admin === true ? ", administradora" : ""}`,
    );
    const token = await criarRecuperacao(email, 48);
    try {
      if (!token) throw new Error("Limite de links atingido.");
      await enviarConvite(
        `${enderecoDoSite(request)}/redefinir-senha#${token}`,
        email,
        nome,
      );
    } catch (error) {
      console.error("Erro ao enviar o convite:", error);
      if (token) await cancelarRecuperacao(token);
      return await listar(
        admin,
        `A conta de ${nome} foi criada, mas o convite não saiu. Peça que use "Esqueci a senha".`,
      );
    }
    return await listar(
      admin,
      `Convite enviado para ${email}. Vale por 48 horas.`,
    );
  } catch (error) {
    console.error("Erro ao criar colaborador:", error);
    return erro("Não foi possível criar a conta.", 500);
  }
}

/** Ativa ou desativa; desativar derruba a sessão da pessoa na hora. */
export async function PATCH(request: NextRequest) {
  try {
    const admin = await administrador(request);
    if (!admin) return erro("Acesso negado.", 403);
    const body = await request.json();
    const pessoa = await prisma.colaborador.findUnique({
      where: { id: String(body.id || "") },
    });
    if (!pessoa || typeof body.ativo !== "boolean") {
      return erro("Conta não encontrada.", 404);
    }
    if (protegida(pessoa, admin)) {
      return erro("Esta conta não pode ser desativada.", 400);
    }
    await prisma.colaborador.update({
      where: { id: pessoa.id },
      data: { ativo: body.ativo },
    });
    await registrar(
      request,
      admin,
      `${body.ativo ? "Reativou" : "Desativou"} a conta de ${pessoa.nome} (${pessoa.email})`,
    );
    return await listar(admin);
  } catch (error) {
    console.error("Erro ao mudar colaborador:", error);
    return erro("Não foi possível mudar a conta.", 500);
  }
}

/** Tira a pessoa da lista; o que ela fez continua no registro. */
export async function DELETE(request: NextRequest) {
  try {
    const admin = await administrador(request);
    if (!admin) return erro("Acesso negado.", 403);
    const { id } = await request.json();
    const pessoa = await prisma.colaborador.findUnique({
      where: { id: String(id || "") },
    });
    if (!pessoa) return erro("Conta não encontrada.", 404);
    if (protegida(pessoa, admin)) {
      return erro("Esta conta não pode ser removida.", 400);
    }
    await prisma.$transaction([
      prisma.recuperacaoSenha.deleteMany({ where: { email: pessoa.email } }),
      prisma.colaborador.deleteMany({ where: { id: pessoa.id } }),
    ]);
    await registrar(
      request,
      admin,
      `Removeu a conta de ${pessoa.nome} (${pessoa.email})`,
    );
    return await listar(admin, `${pessoa.nome} saiu da lista.`);
  } catch (error) {
    console.error("Erro ao remover colaborador:", error);
    return erro("Não foi possível remover a conta.", 500);
  }
}
