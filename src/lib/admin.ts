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

export const COOKIE_SESSAO = "sessao-secretaria";
export const SESSAO_SEGUNDOS = 8 * 60 * 60;

const HORA = 60 * 60 * 1000;
const JANELA_LOGIN = 15 * 60 * 1000;
const MAX_TENTATIVAS = 10;
const MAX_PEDIDOS = 3;

const scryptAsync = promisify<string, string, number, Buffer>(scrypt);
const sha256 = (texto: string) => createHash("sha256").update(texto).digest();
const iguais = (a: string, b: string) => timingSafeEqual(sha256(a), sha256(b));

async function gerarHash(senha: string, sal = randomBytes(16).toString("hex")) {
  return `${sal}:${(await scryptAsync(senha, sal, 64)).toString("hex")}`;
}

/** A última troca vale; antes da primeira, vale a ADMIN_PASSWORD. */
async function credencialAtual() {
  const troca = await prisma.senhaAdmin.findFirst({
    orderBy: { trocadaEm: "desc" },
  });
  if (troca) return { hash: troca.hash };
  const inicial = process.env.ADMIN_PASSWORD;
  return inicial ? { inicial } : null;
}

type Credencial = NonNullable<Awaited<ReturnType<typeof credencialAtual>>>;

// A chave deriva da senha: trocar a senha derruba todas as sessões abertas.
function assinar(expira: string, credencial: Credencial): string {
  return createHmac("sha256", credencial.hash ?? credencial.inicial!)
    .update(expira)
    .digest("hex");
}

export async function sessaoValida(request: NextRequest): Promise<boolean> {
  const [expira, assinatura] =
    request.cookies.get(COOKIE_SESSAO)?.value.split(".") ?? [];
  if (!expira || !assinatura || !(Number(expira) > Date.now())) return false;
  const credencial = await credencialAtual();
  return !!credencial && iguais(assinatura, assinar(expira, credencial));
}

/** Devolve o valor do cookie, ou por que não entrou. */
export async function entrar(
  senha: string,
  ip: string,
): Promise<{ sessao: string } | { erro: "bloqueado" | "senha" }> {
  // Conta antes de conferir, para tentativas simultâneas não furarem o limite.
  await prisma.tentativaLogin.deleteMany({
    where: { criadaEm: { lt: new Date(Date.now() - JANELA_LOGIN) } },
  });
  await prisma.tentativaLogin.create({ data: { ip } });
  if ((await prisma.tentativaLogin.count({ where: { ip } })) > MAX_TENTATIVAS) {
    return { erro: "bloqueado" };
  }

  const credencial = await credencialAtual();
  if (!credencial) return { erro: "senha" };
  const confere = credencial.hash
    ? iguais(
        await gerarHash(senha, credencial.hash.split(":")[0]),
        credencial.hash,
      )
    : iguais(senha, credencial.inicial!);
  if (!confere) return { erro: "senha" };

  await prisma.tentativaLogin.deleteMany({ where: { ip } });
  const expira = String(Date.now() + SESSAO_SEGUNDOS * 1000);
  return { sessao: `${expira}.${assinar(expira, credencial)}` };
}

/** O e-mail da APAE e os extras de EMAILS_RECUPERACAO, separados por vírgula. */
export function podeRecuperar(email: string): boolean {
  return [APAE_EMAIL, ...(process.env.EMAILS_RECUPERACAO ?? "").split(",")]
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean)
    .includes(email);
}

/**
 * Cria o token do link, ou devolve null se já houve pedidos demais. Token e
 * limite duram uma hora: quem cai no limite ainda tem um link válido no e-mail.
 */
export async function criarRecuperacao(email: string): Promise<string | null> {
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
      expiraEm: new Date(Date.now() + HORA),
    },
  });
  return token;
}

export async function cancelarRecuperacao(token: string) {
  await prisma.recuperacaoSenha.deleteMany({
    where: { tokenHash: sha256(token).toString("hex") },
  });
}

/** Usa o link uma única vez e registra quem trocou; false se ele não vale. */
export async function redefinirSenha(
  token: string,
  senha: string,
  nomeColaborador: string,
): Promise<boolean> {
  return prisma.$transaction(async (tx) => {
    const tokenHash = sha256(token).toString("hex");
    const pedido = await tx.recuperacaoSenha.findUnique({
      where: { tokenHash },
    });
    // Só quem apaga a linha usa o link, mesmo com dois envios simultâneos.
    const { count } = await tx.recuperacaoSenha.deleteMany({
      where: { tokenHash, expiraEm: { gt: new Date() } },
    });
    if (!pedido || count === 0) return false;
    await tx.senhaAdmin.create({
      data: {
        hash: await gerarHash(senha),
        nomeColaborador,
        email: pedido.email,
      },
    });
    await tx.recuperacaoSenha.deleteMany();
    await tx.tentativaLogin.deleteMany();
    return true;
  });
}
