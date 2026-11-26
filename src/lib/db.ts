import { MemberStatus, PaymentMethod } from "@prisma/client";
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

  const memberGoal = config?.memberGoal ?? DEFAULT_MEMBER_GOAL;

  const publicMembers: PublicMemberItem[] = rows.map((row) => ({
    id: row.id,
    displayName: formatPublicDisplayName(row.fullName, row.showPublicName),
    status: STATUS_FROM_PRISMA[row.status],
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
      }))
    : undefined;

  const activeRows = rows.filter(
    (r) => r.status === MemberStatus.CONTRIBUINTE_ATIVO,
  );
  const totalActiveMembers = activeRows.length;
  const totalRegisteredMembers = rows.length;
  const estimatedMonthlyRevenue = activeRows.reduce(
    (acc, r) => acc + r.monthlyAmount,
    0,
  );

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
  email?: string;
  monthlyAmount: number;
  paymentMethod: PaymentMethodLabel;
  showPublicName: boolean;
}): Promise<MembershipSummary> {
  await ensureConfig();

  await prisma.contributorMember.create({
    data: {
      fullName: input.fullName.trim(),
      whatsapp: input.whatsapp.trim(),
      email: input.email?.trim() || null,
      monthlyAmount: input.monthlyAmount,
      paymentMethod: PAYMENT_TO_PRISMA[input.paymentMethod],
      showPublicName: input.showPublicName,
      status: MemberStatus.AGUARDANDO_CONTATO,
    },
  });

  return getMembershipSummary(false);
}

export async function toggleMemberStatus(
  id: string,
): Promise<MembershipSummary> {
  const current = await prisma.contributorMember.findUnique({ where: { id } });
  if (current) {
    const nextStatus =
      current.status === MemberStatus.AGUARDANDO_CONTATO
        ? MemberStatus.CONTRIBUINTE_ATIVO
        : MemberStatus.AGUARDANDO_CONTATO;

    await prisma.contributorMember.update({
      where: { id },
      data: { status: nextStatus },
    });
  }

  return getMembershipSummary(true);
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
