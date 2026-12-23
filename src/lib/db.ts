import { ContributorMember, MemberStatus, PaymentMethod } from "@prisma/client";
import type { Socio } from "@/lib/email";
import { hoje, PRAZO_DIAS, somarDias, somarMes } from "@/lib/plano";
import { prisma } from "@/lib/prisma";
import {
  AdminMemberItem,
  MembershipSummary,
  MemberStatusLabel,
  PaymentMethodLabel,
  PublicMemberItem,
} from "@/types/member";

const DEFAULT_MEMBER_GOAL = 100;

const PAYMENT_TO_PRISMA: Record<PaymentMethodLabel, PaymentMethod> = {
  "PIX Mensal": PaymentMethod.PIX_MENSAL,
  "Boleto Bancário": PaymentMethod.BOLETO_BANCARIO,
  "Débito Automático": PaymentMethod.DEBITO_AUTOMATICO,
  "Carnê na APAE": PaymentMethod.CARNE_APAE,
};

const PAYMENT_FROM_PRISMA: Record<PaymentMethod, PaymentMethodLabel> = {
  [PaymentMethod.PIX_MENSAL]: "PIX Mensal",
  [PaymentMethod.BOLETO_BANCARIO]: "Boleto Bancário",
  [PaymentMethod.DEBITO_AUTOMATICO]: "Débito Automático",
  [PaymentMethod.CARNE_APAE]: "Carnê na APAE",
};

const STATUS_FROM_PRISMA: Record<MemberStatus, MemberStatusLabel> = {
  [MemberStatus.AGUARDANDO_CONTATO]: "Aguardando Contato",
  [MemberStatus.CONTRIBUINTE_ATIVO]: "Contribuinte Ativo",
  [MemberStatus.PLANO_ENCERRADO]: "Plano Encerrado",
};

function formatPublicDisplayName(
  fullName: string,
  showPublicName: boolean,
): string {
  if (!showPublicName) return "Apoiador Anônimo";
  const parts = fullName.trim().split(/\s+/);
  if (parts.length === 1) return parts[0];
  const firstName = parts[0];
  const lastInitial = parts[parts.length - 1][0]?.toUpperCase() ?? "";
  return `${firstName} ${lastInitial}.`;
}

async function ensureConfig() {
  await prisma.campaignConfig.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      title: "Sócio Contribuinte • APAE de Cerquilho",
      memberGoal: DEFAULT_MEMBER_GOAL,
    },
  });
}

export async function getMembershipSummary(
  includeAdminData = false,
): Promise<MembershipSummary> {
  await ensureConfig();

  const [config, rows] = await Promise.all([
    prisma.campaignConfig.findUnique({ where: { id: 1 } }),
    prisma.contributorMember.findMany({
      orderBy: { createdAt: "desc" },
    }),
  ]);

  // Quem ativou, renovou ou voltou cada sócio por último.
  const alteracoes = includeAdminData
    ? await prisma.registroAcesso.findMany({
        where: { socio: { in: rows.map((r) => r.id) } },
        orderBy: { criadoEm: "desc" },
        distinct: ["socio"],
        select: {
          socio: true,
          acao: true,
          nome: true,
          colaborador: true,
          criadoEm: true,
        },
      })
    : [];
  const alteracaoPorSocio = new Map(
    alteracoes.map(({ socio, criadoEm, ...a }) => [
      socio,
      { ...a, criadoEm: criadoEm.toISOString() },
    ]),
  );

  const memberGoal = config?.memberGoal ?? DEFAULT_MEMBER_GOAL;

  // Quem perdeu a margarida sai do mural e das contagens públicas.
  const currentRows = rows.filter(
    (r) => r.status !== MemberStatus.PLANO_ENCERRADO,
  );

  const publicMembers: PublicMemberItem[] = currentRows.map((row) => ({
    id: row.id,
    displayName: formatPublicDisplayName(row.fullName, row.showPublicName),
    createdAt: row.createdAt.toISOString(),
  }));

  const adminMembers: AdminMemberItem[] | undefined = includeAdminData
    ? rows.map((row) => ({
        id: row.id,
        displayName: formatPublicDisplayName(row.fullName, row.showPublicName),
        fullName: row.fullName,
        whatsapp: row.whatsapp,
        email: row.email,
        monthlyAmount: row.monthlyAmount,
        paymentMethod: PAYMENT_FROM_PRISMA[row.paymentMethod],
        showPublicName: row.showPublicName,
        status: STATUS_FROM_PRISMA[row.status],
        createdAt: row.createdAt.toISOString(),
        vencimento: row.vencimento?.toISOString() ?? null,
        prazoFinal: row.prazoFinal?.toISOString() ?? null,
        ultimaAlteracao: alteracaoPorSocio.get(row.id) ?? null,
      }))
    : undefined;

  const activeRows = rows.filter(
    (r) => r.status === MemberStatus.CONTRIBUINTE_ATIVO,
  );
  const totalActiveMembers = activeRows.length;
  const totalRegisteredMembers = currentRows.length;
  // Só para a secretaria: com poucos sócios, a soma revela quanto cada um doa.
  const estimatedMonthlyRevenue = includeAdminData
    ? activeRows.reduce((acc, r) => acc + r.monthlyAmount, 0)
    : undefined;

  return {
    memberGoal,
    totalActiveMembers,
    totalRegisteredMembers,
    estimatedMonthlyRevenue,
    publicMembers,
    adminMembers,
  };
}

export async function createContributorMember(input: {
  fullName: string;
  whatsapp: string;
  email: string;
  monthlyAmount: number;
  paymentMethod: PaymentMethodLabel;
  showPublicName: boolean;
}): Promise<MembershipSummary> {
  await ensureConfig();

  await prisma.contributorMember.create({
    data: {
      fullName: input.fullName.trim(),
      whatsapp: input.whatsapp.trim(),
      email: input.email.trim(),
      monthlyAmount: input.monthlyAmount,
      paymentMethod: PAYMENT_TO_PRISMA[input.paymentMethod],
      showPublicName: input.showPublicName,
      status: MemberStatus.AGUARDANDO_CONTATO,
    },
  });

  return getMembershipSummary(false);
}

function toSocio(row: ContributorMember): Socio {
  return { ...row, paymentMethod: PAYMENT_FROM_PRISMA[row.paymentMethod] };
}

/** Nome curto para o registro de acessos, que dura mais que o cadastro. */
export async function nomeCurto(id: string): Promise<string> {
  const row = await prisma.contributorMember.findUnique({ where: { id } });
  return row ? formatPublicDisplayName(row.fullName, true) : "já removido";
}

/** Devolve o sócio quando ele acabou de ser ativado; senão, null. */
const telefone = (r: { whatsapp: string }) =>
  r.whatsapp.replace(/\D/g, "").slice(-11);
const primeiroNome = (r: { fullName: string }) =>
  r.fullName.trim().split(/\s+/)[0].toLowerCase();

/** Quem volta pela ficha tem cadastro novo: a flor continua do antigo. */
async function murchasAnteriores(id: string): Promise<number> {
  const socio = await prisma.contributorMember.findUnique({ where: { id } });
  if (!socio) return 0;
  const antigos = await prisma.contributorMember.findMany({
    where: {
      murchas: { gt: 0 },
      status: { not: MemberStatus.CONTRIBUINTE_ATIVO },
    },
  });
  return Math.max(
    socio.murchas,
    ...antigos
      .filter(
        (r) =>
          telefone(r) === telefone(socio) &&
          primeiroNome(r) === primeiroNome(socio),
      )
      .map((r) => r.murchas),
  );
}

// O filtro por status impede agir (e mandar e-mail) duas vezes; null = já tinha mudado.
export async function activateMember(id: string): Promise<Socio | null> {
  const ativados = await prisma.contributorMember.updateManyAndReturn({
    where: { id, status: { not: MemberStatus.CONTRIBUINTE_ATIVO } },
    data: {
      status: MemberStatus.CONTRIBUINTE_ATIVO,
      vencimento: somarMes(hoje()),
      prazoFinal: null,
      murchas: await murchasAnteriores(id),
      avisarMurcha: null,
    },
  });
  return ativados.length > 0 ? toSocio(ativados[0]) : null;
}

const murchar = () => ({
  murchas: { increment: 1 },
  avisarMurcha: somarDias(hoje(), PRAZO_DIAS),
});

export async function deactivateMember(id: string): Promise<Socio | null> {
  const rows = await prisma.contributorMember.updateManyAndReturn({
    where: { id, status: MemberStatus.CONTRIBUINTE_ATIVO },
    data: {
      status: MemberStatus.AGUARDANDO_CONTATO,
      vencimento: null,
      prazoFinal: null,
      ...murchar(),
    },
  });
  return rows.length > 0 ? toSocio(rows[0]) : null;
}

/** Sócios que perderam o plano e ainda não receberam o e-mail. */
export async function listarMurchasSemAviso(dia: Date): Promise<Socio[]> {
  const rows = await prisma.contributorMember.findMany({
    where: { avisarMurcha: { gte: dia }, email: { not: null } },
    orderBy: { avisarMurcha: "asc" },
  });
  return rows.map(toSocio);
}

export async function marcarMurchaAvisada(id: string) {
  await prisma.contributorMember.updateMany({
    where: { id },
    data: { avisarMurcha: null },
  });
}

/** Soma um mês ao plano. O vencimento esperado impede renovar duas vezes. */
export async function renewMember(
  id: string,
  vencimentoAtual: Date | null,
): Promise<boolean> {
  const { count } = await prisma.contributorMember.updateMany({
    where: {
      id,
      status: MemberStatus.CONTRIBUINTE_ATIVO,
      vencimento: vencimentoAtual,
    },
    data: {
      vencimento: somarMes(vencimentoAtual ?? hoje()),
      prazoFinal: null,
    },
  });
  return count > 0;
}

export async function encerrarPlanosForaDoPrazo(dia: Date): Promise<Socio[]> {
  const rows = await prisma.contributorMember.updateManyAndReturn({
    where: {
      status: MemberStatus.CONTRIBUINTE_ATIVO,
      prazoFinal: { lt: dia },
    },
    data: { status: MemberStatus.PLANO_ENCERRADO, ...murchar() },
  });
  return rows.map(toSocio);
}

export async function listarParaLembrar(dia: Date) {
  const rows = await prisma.contributorMember.findMany({
    where: {
      status: MemberStatus.CONTRIBUINTE_ATIVO,
      vencimento: { lte: dia },
      prazoFinal: null,
    },
    orderBy: { vencimento: "asc" },
  });
  return rows.map((row) => ({
    ...toSocio(row),
    vencimento: row.vencimento!,
  }));
}

export async function iniciarPrazo(
  id: string,
  vencimento: Date,
  prazoFinal: Date,
) {
  // Se a secretaria renovou durante o envio, o vencimento mudou e nada é gravado.
  await prisma.contributorMember.updateMany({
    where: { id, vencimento, status: MemberStatus.CONTRIBUINTE_ATIVO },
    data: { prazoFinal },
  });
}

export async function listarComSede(): Promise<Socio[]> {
  const rows = await prisma.contributorMember.findMany({
    where: {
      status: MemberStatus.CONTRIBUINTE_ATIVO,
      prazoFinal: { not: null },
    },
    orderBy: { prazoFinal: "asc" },
  });
  return rows.map(toSocio);
}

export async function listarAVencer(dia: Date, ate: Date): Promise<Socio[]> {
  const rows = await prisma.contributorMember.findMany({
    where: {
      status: MemberStatus.CONTRIBUINTE_ATIVO,
      vencimento: { gt: dia, lte: ate },
    },
    orderBy: { vencimento: "asc" },
  });
  return rows.map(toSocio);
}

/** Quem não renovou desde a data e não voltou com um cadastro novo. */
export async function listarNaoRenovaram(desde: Date): Promise<Socio[]> {
  const rows = await prisma.contributorMember.findMany({
    orderBy: { prazoFinal: "desc" },
  });
  const deVolta = new Set(
    rows.filter((r) => r.status !== MemberStatus.PLANO_ENCERRADO).map(telefone),
  );
  return rows
    .filter(
      (r) =>
        r.status === MemberStatus.PLANO_ENCERRADO &&
        r.prazoFinal &&
        r.prazoFinal >= desde &&
        !deVolta.has(telefone(r)),
    )
    .map(toSocio);
}

export async function ultimoRelatorioMensal(): Promise<Date> {
  await ensureConfig();
  const config = await prisma.campaignConfig.findUniqueOrThrow({
    where: { id: 1 },
  });
  return config.relatorioMensalEm;
}

export async function registrarRelatorioMensal(dia: Date) {
  await prisma.campaignConfig.update({
    where: { id: 1 },
    data: { relatorioMensalEm: dia },
  });
}

export async function deleteContributorMember(
  id: string,
): Promise<MembershipSummary> {
  await prisma.contributorMember.deleteMany({ where: { id } });
  return getMembershipSummary(true);
}

export async function updateMemberGoal(
  newGoal: number,
): Promise<MembershipSummary> {
  await prisma.campaignConfig.upsert({
    where: { id: 1 },
    update: { memberGoal: newGoal },
    create: {
      id: 1,
      title: "Sócio Contribuinte • APAE de Cerquilho",
      memberGoal: newGoal,
    },
  });

  return getMembershipSummary(true);
}
