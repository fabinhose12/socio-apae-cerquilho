import { NextRequest, NextResponse } from "next/server";
import {
  createContributorMember,
  deleteContributorMember,
  getMembershipSummary,
  renewMember,
  toggleMemberStatus,
  updateMemberGoal,
} from "@/lib/db";
import { enviarConfirmacao, Socio } from "@/lib/email";
import { PaymentMethodLabel } from "@/types/member";

const VALID_PAYMENT_METHODS: PaymentMethodLabel[] = [
  "PIX Mensal",
  "Boleto Bancário",
  "Débito Automático",
];

function isAuthorizedAdmin(request: NextRequest): boolean {
  const adminPassword = process.env.ADMIN_PASSWORD;
  if (!adminPassword) return false;
  const provided = request.headers.get("x-admin-password") || "";
  return provided === adminPassword;
}

// Sem vírgula nem espaço: um cadastro nunca vira uma lista de destinatários.
const EMAIL_REGEX = /^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/;

/** Avisa o sócio ativado e conta à secretaria o que aconteceu. */
async function confirmarAtivacao(socio: Socio): Promise<string> {
  const { email, vencimento } = socio;
  if (!email || !vencimento) {
    return `${socio.fullName} está ativo, mas não tem e-mail cadastrado. Avise pelo WhatsApp.`;
  }
  try {
    await enviarConfirmacao({ ...socio, email, vencimento });
    return `${socio.fullName} está ativo e a confirmação foi enviada para ${email}.`;
  } catch (error) {
    console.error("Erro ao enviar a confirmação:", error);
    return `${socio.fullName} está ativo, mas o e-mail de confirmação não saiu. Avise pelo WhatsApp.`;
  }
}

export async function GET(request: NextRequest) {
  try {
    const wantsAdmin = request.nextUrl.searchParams.get("admin") === "true";

    if (wantsAdmin && !isAuthorizedAdmin(request)) {
      return NextResponse.json(
        { error: "Senha administrativa inválida." },
        { status: 401 },
      );
    }

    const summary = await getMembershipSummary(wantsAdmin);
    return NextResponse.json(summary);
  } catch (error) {
    console.error("Erro ao buscar resumo de associados:", error);
    return NextResponse.json(
      { error: "Erro interno ao consultar os dados da campanha." },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const fullName = String(body.fullName || "").trim();
    const whatsapp = String(body.whatsapp || "").trim();
    const email = body.email ? String(body.email).trim() : undefined;
    const monthlyAmount = Number(body.monthlyAmount);
    const paymentMethod = body.paymentMethod as PaymentMethodLabel;
    const showPublicName = Boolean(body.showPublicName);

    if (fullName.length < 3) {
      return NextResponse.json(
        { error: "Informe seu nome completo (mínimo 3 caracteres)." },
        { status: 400 },
      );
    }

    const digitsOnly = whatsapp.replace(/\D/g, "");
    if (digitsOnly.length < 10 || digitsOnly.length > 13) {
      return NextResponse.json(
        { error: "Informe um número de WhatsApp válido com DDD." },
        { status: 400 },
      );
    }

    if (email && !EMAIL_REGEX.test(email)) {
      return NextResponse.json(
        { error: "Informe um e-mail válido ou deixe o campo em branco." },
        { status: 400 },
      );
    }

    if (!Number.isFinite(monthlyAmount) || monthlyAmount < 20) {
      return NextResponse.json(
        { error: "O valor mínimo da contribuição mensal é R$ 20,00." },
        { status: 400 },
      );
    }

    if (!VALID_PAYMENT_METHODS.includes(paymentMethod)) {
      return NextResponse.json(
        { error: "Selecione uma forma de contribuição válida." },
        { status: 400 },
      );
    }

    const summary = await createContributorMember({
      fullName,
      whatsapp,
      email,
      monthlyAmount: Math.round(monthlyAmount),
      paymentMethod,
      showPublicName,
    });

    return NextResponse.json(summary, { status: 201 });
  } catch (error) {
    console.error("Erro ao registrar adesão:", error);
    return NextResponse.json(
      { error: "Não foi possível registrar sua adesão no momento." },
      { status: 500 },
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    if (!isAuthorizedAdmin(request)) {
      return NextResponse.json(
        { error: "Acesso não autorizado." },
        { status: 401 },
      );
    }

    const body = await request.json();

    if (body.action === "toggleStatus" && body.id) {
      const ativado = await toggleMemberStatus(String(body.id));
      const notice = ativado ? await confirmarAtivacao(ativado) : undefined;
      return NextResponse.json({
        ...(await getMembershipSummary(true)),
        notice,
      });
    }

    if (body.action === "renew" && body.id) {
      const atual = body.vencimento ? new Date(body.vencimento) : null;
      if (atual && Number.isNaN(atual.getTime())) {
        return NextResponse.json(
          { error: "Vencimento inválido." },
          { status: 400 },
        );
      }
      const renovado = await renewMember(String(body.id), atual);
      return NextResponse.json({
        ...(await getMembershipSummary(true)),
        notice: renovado
          ? "Plano renovado por mais um mês."
          : "Este plano já tinha mudado. A lista foi atualizada.",
      });
    }

    if (body.action === "updateGoal" && body.memberGoal !== undefined) {
      const newGoal = Number(body.memberGoal);
      if (!Number.isFinite(newGoal) || newGoal < 1) {
        return NextResponse.json(
          { error: "A meta deve ser maior que zero." },
          { status: 400 },
        );
      }
      const summary = await updateMemberGoal(Math.round(newGoal));
      return NextResponse.json(summary);
    }

    return NextResponse.json({ error: "Ação inválida." }, { status: 400 });
  } catch (error) {
    console.error("Erro ao atualizar associado:", error);
    return NextResponse.json(
      { error: "Erro interno ao atualizar registro." },
      { status: 500 },
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    if (!isAuthorizedAdmin(request)) {
      return NextResponse.json(
        { error: "Acesso não autorizado." },
        { status: 401 },
      );
    }

    const id = request.nextUrl.searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "ID obrigatório." }, { status: 400 });
    }

    const summary = await deleteContributorMember(id);
    return NextResponse.json(summary);
  } catch (error) {
    console.error("Erro ao excluir associado:", error);
    return NextResponse.json(
      { error: "Erro interno ao excluir registro." },
      { status: 500 },
    );
  }
}
