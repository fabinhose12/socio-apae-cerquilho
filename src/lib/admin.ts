import {
  createHash,
  createHmac,
  randomBytes,
  scrypt,
  timingSafeEqual,
} from "node:crypto";
import { promisify } from "node:util";
import type { NextRequest } from "next/server";
import { APAE_EMAIL } from "@/lib/contato";
import { prisma } from "@/lib/prisma";
import type { Colaborador } from "@prisma/client";

export const COOKIE_SESSAO = "sessao-secretaria";
export const SESSAO_SEGUNDOS = 8 * 60 * 60;

const HORA = 60 * 60 * 1000;
const JANELA_LOGIN = 15 * 60 * 1000;
const MAX_TENTATIVAS = 10;
const MAX_PEDIDOS = 3;
// Para gastar o mesmo tempo quando o e-mail não existe.
const HASH_FALSO = `${"0".repeat(32)}:${"0".repeat(128)}`;

const scryptAsync = promisify<string, string, number, Buffer>(scrypt);
const sha256 = (texto: string) => createHash("sha256").update(texto).digest();
const iguais = (a: string, b: string) => timingSafeEqual(sha256(a), sha256(b));

async function gerarHash(senha: string, sal = randomBytes(16).toString("hex")) {
  return `${sal}:${(await scryptAsync(senha, sal, 64)).toString("hex")}`;
}

/** IP real (a Vercel sobrescreve o cabeçalho) e aparelho de quem acessa. */
function origem(request: NextRequest) {
  const ua = request.headers.get("user-agent") ?? "";
  const achar = (opcoes: [RegExp, string][]) =>
    opcoes.find(([regra]) => regra.test(ua))?.[1];
  const navegador = achar([
    [/Edg/, "Edge"],
    [/OPR\//, "Opera"],
    [/SamsungBrowser/, "Samsung Internet"],
    [/Firefox|FxiOS/, "Firefox"],
    [/Chrome|CriOS/, "Chrome"],
    [/Safari/, "Safari"],
  ]);
  const sistema = achar([
    [/Android/, "Android"],
    [/iPhone|iPad/, "iOS"],
    [/Windows/, "Windows"],
    [/Mac OS/, "Mac"],
    [/Linux/, "Linux"],
  ]);
  return {
    ip: request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local",
    dispositivo: `${navegador ?? "Navegador desconhecido"}, ${sistema ?? "sistema desconhecido"}`,
  };
}

export async function registrar(
  request: NextRequest,
  quem: Pick<Colaborador, "numero" | "nome" | "email"> | string,
  acao: string,
  socio?: string,
) {
  const pessoa =
    typeof quem === "string"
      ? await prisma.colaborador.findUnique({ where: { email: quem } })
      : quem;
  await prisma.registroAcesso.create({
    data: {
      colaborador: pessoa?.numero,
      nome: pessoa?.nome,
      email: pessoa?.email ?? (String(quem).slice(0, 120) || "(vazio)"),
      acao,
      socio,
      ...origem(request),
    },
  });
}

// A chave deriva da senha: trocá-la derruba as sessões abertas da pessoa.
const assinar = (id: string, expira: string, senhaHash: string) =>
  createHmac("sha256", senhaHash).update(`${id}.${expira}`).digest("hex");

/** Quem está com a sessão aberta, conferido no banco a cada pedido. */
export async function colaboradorAtual(
  request: NextRequest,
): Promise<Colaborador | null> {
  const [id, expira, assinatura] =
    request.cookies.get(COOKIE_SESSAO)?.value.split(".") ?? [];
  if (!id || !assinatura || !(Number(expira) > Date.now())) return null;
  const pessoa = await prisma.colaborador.findUnique({ where: { id } });
  if (!pessoa?.ativo || !pessoa.senhaHash) return null;
  return iguais(assinatura, assinar(id, expira, pessoa.senhaHash))
    ? pessoa
    : null;
}

/** Devolve o valor do cookie, ou por que não entrou. */
export async function entrar(
  request: NextRequest,
  email: string,
  senha: string,
): Promise<{ sessao: string } | { erro: "bloqueado" | "senha" }> {
  // Limita por IP e por conta. Conta antes de conferir, para tentativas
  // simultâneas não furarem o limite.
  const chaves = [origem(request).ip, email.slice(0, 120)];
  await prisma.tentativaLogin.deleteMany({
    where: { criadaEm: { lt: new Date(Date.now() - JANELA_LOGIN) } },
  });
  await prisma.tentativaLogin.createMany({
    data: chaves.map((ip) => ({ ip })),
  });
  const totais = await Promise.all(
    chaves.map((ip) => prisma.tentativaLogin.count({ where: { ip } })),
  );
  if (Math.max(...totais) > MAX_TENTATIVAS) {
    // Um aviso por janela, para ninguém inundar o registro.
    const acao = "Bloqueado por excesso de tentativas";
    const jaAvisou = await prisma.registroAcesso.findFirst({
      where: {
        acao,
        criadoEm: { gt: new Date(Date.now() - JANELA_LOGIN) },
        OR: [{ ip: chaves[0] }, { email: chaves[1] }],
      },
    });
    if (!jaAvisou) await registrar(request, email, acao);
    return { erro: "bloqueado" };
  }

  const pessoa = await prisma.colaborador.findUnique({ where: { email } });
  const hash = pessoa?.senhaHash ?? HASH_FALSO;
  const confere = iguais(await gerarHash(senha, hash.split(":")[0]), hash);
  if (!confere || !pessoa?.senhaHash || !pessoa.ativo) {
    await registrar(
      request,
      pessoa ?? email,
      pessoa && !pessoa.ativo
        ? "Tentou entrar com a conta desativada"
        : "Errou a senha ou o e-mail",
    );
    return { erro: "senha" };
  }

  // Sem registro não há sessão: se a gravação falhar, ninguém entra.
  await registrar(request, pessoa, "Entrou no painel");
  await prisma.tentativaLogin.deleteMany({ where: { ip: { in: chaves } } });
  const expira = String(Date.now() + SESSAO_SEGUNDOS * 1000);
  return {
    sessao: `${pessoa.id}.${expira}.${assinar(pessoa.id, expira, pessoa.senhaHash)}`,
  };
}

/**
 * Contas principais: o e-mail da APAE e os de EMAILS_RECUPERACAO. São sempre
 * administradoras e não podem ser desativadas, para ninguém ficar trancado fora.
 */
export function contaPrincipal(email: string): boolean {
  return [APAE_EMAIL, ...(process.env.EMAILS_RECUPERACAO ?? "").split(",")]
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean)
    .includes(email);
}

export async function podeRecuperar(email: string): Promise<boolean> {
  if (contaPrincipal(email)) return true;
  const pessoa = await prisma.colaborador.findUnique({ where: { email } });
  return !!pessoa?.ativo;
}

/**
 * Cria o token do link, ou devolve null se já houve pedidos demais. Token e
 * limite duram o mesmo: quem cai no limite ainda tem um link válido no e-mail.
 */
export async function criarRecuperacao(
  email: string,
  horas = 1,
): Promise<string | null> {
  await prisma.recuperacaoSenha.deleteMany({
    where: { expiraEm: { lt: new Date() } },
  });
  const pedidos = await prisma.recuperacaoSenha.count({ where: { email } });
  if (pedidos >= MAX_PEDIDOS) return null;
  const token = randomBytes(32).toString("hex");
  await prisma.recuperacaoSenha.create({
    data: {
      tokenHash: sha256(token).toString("hex"),
      email,
      expiraEm: new Date(Date.now() + horas * HORA),
    },
  });
  return token;
}

export async function cancelarRecuperacao(token: string) {
  await prisma.recuperacaoSenha.deleteMany({
    where: { tokenHash: sha256(token).toString("hex") },
  });
}

/** Usa o link uma única vez; devolve de quem é a conta, ou null se não vale. */
export async function redefinirSenha(
  token: string,
  senha: string,
): Promise<Colaborador | null> {
  const senhaHash = await gerarHash(senha);
  return prisma.$transaction(async (tx) => {
    const tokenHash = sha256(token).toString("hex");
    const pedido = await tx.recuperacaoSenha.findUnique({
      where: { tokenHash },
    });
    // Só quem apaga a linha usa o link, mesmo com dois envios simultâneos.
    const { count } = await tx.recuperacaoSenha.deleteMany({
      where: { tokenHash, expiraEm: { gt: new Date() } },
    });
    if (!pedido?.email || count === 0) return null;
    const { email } = pedido;

    let pessoa: Colaborador | null = null;
    if (contaPrincipal(email)) {
      pessoa = await tx.colaborador.upsert({
        where: { email },
        create: { email, nome: email, admin: true, senhaHash },
        update: { admin: true, ativo: true, senhaHash },
      });
    } else {
      [pessoa = null] = await tx.colaborador.updateManyAndReturn({
        where: { email, ativo: true },
        data: { senhaHash },
      });
    }
    await tx.recuperacaoSenha.deleteMany({ where: { email } });
    await tx.tentativaLogin.deleteMany({ where: { ip: email } });
    return pessoa;
  });
}

const DIA = 24 * HORA;

/** O registro guarda um ano; o disparo diário apaga o que passou disso. */
export async function limparRegistroAntigo() {
  await prisma.registroAcesso.deleteMany({
    where: { criadoEm: { lt: new Date(Date.now() - 365 * DIA) } },
  });
}

export function enderecoDoSite(request: NextRequest): string {
  const producao = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  return producao ? `https://${producao}` : request.nextUrl.origin;
}
