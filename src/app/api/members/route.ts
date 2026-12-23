import { NextRequest, NextResponse } from "next/server";
import { colaboradorAtual, registrar } from "@/lib/admin";
import {
  activateMember,
  createContributorMember,
  deactivateMember,
  deleteContributorMember,
  getMembershipSummary,
  marcarMurchaAvisada,
  nomeCurto,
  renewMember,
  updateMemberGoal,
} from "@/lib/db";
import { EMAIL_REGEX } from "@/lib/contato";
import { enviarConfirmacao, enviarMurcha, Socio } from "@/lib/email";
import { PaymentMethodLabel } from "@/types/member";

const VALID_PAYMENT_METHODS: PaymentMethodLabel[] = [
  "PIX Mensal",
  "Boleto Bancário",
  "Débito Automático",
];

const JA_MUDOU = "Este plano já tinha mudado. A lista foi atualizada.";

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

/** Avisa quem perdeu o plano; se falhar, o disparo diário tenta de novo. */
async function avisarMurcha(socio: Socio): Promise<string> {
  const { email, fullName } = socio;
  if (!email) {
    return `${fullName} voltou para pendente, mas não tem e-mail cadastrado. Avise pelo WhatsApp.`;
  }
  try {
    await enviarMurcha({ ...socio, email });
    await marcarMurchaAvisada(socio.id);
    return `${fullName} voltou para pendente e o aviso foi enviado para ${email}.`;
  } catch (error) {
    console.error("Erro ao avisar da flor murcha:", error);
    return `${fullName} voltou para pendente, mas o e-mail não saiu. O sistema tenta de novo amanhã.`;
  }
}

export async function GET(request: NextRequest) {
  try {
    const pessoa = await colaboradorAtual(request);
    const summary = await getMembershipSummary(!!pessoa);
    return NextResponse.json({
      ...summary,
      colaborador: pessoa
        ? { nome: pessoa.nome, numero: pessoa.numero, admin: pessoa.admin }
        : undefined,
    });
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
    const pessoa = await colaboradorAtual(request);
    if (!pessoa) {
      return NextResponse.json(
        { error: "Sua sessão terminou. Entre de novo." },
        { status: 401 },
      );
    }

    const body = await request.json();

    // A janela do painel exige as duas marcações; aqui vale para qualquer pedido.
    if (
      ["activate", "deactivate", "renew"].includes(body.action) &&
      body.confirmado !== true
    ) {
      return NextResponse.json(
        { error: "Confirme o pagamento e a conversa no WhatsApp." },
        { status: 400 },
      );
    }

    if (body.action === "activate" && body.id) {
      const id = String(body.id);
      const ativado = await activateMember(id);
      if (ativado) {
        await registrar(
          request,
          pessoa,
          `Ativou: ${await nomeCurto(id)} (conferiu pagamento e WhatsApp)`,
          id,
        );
      }
      const notice = ativado ? await confirmarAtivacao(ativado) : JA_MUDOU;
      return NextResponse.json({
        ...(await getMembershipSummary(true)),
        notice,
      });
    }

    if (body.action === "deactivate" && body.id) {
      const id = String(body.id);
      const voltou = await deactivateMember(id);
      if (voltou) {
        await registrar(
          request,
          pessoa,
          `Voltou para pendente: ${await nomeCurto(id)} (conferiu a falta do pagamento e avisou no WhatsApp)`,
          id,
        );
      }
      const notice = voltou ? await avisarMurcha(voltou) : JA_MUDOU;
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
      const id = String(body.id);
      const renovado = await renewMember(id, atual);
      if (renovado) {
        await registrar(
          request,
          pessoa,
          `Renovou: ${await nomeCurto(id)} (conferiu pagamento e WhatsApp)`,
          id,
        );
      }
      return NextResponse.json({
        ...(await getMembershipSummary(true)),
        notice: renovado ? "Plano renovado por mais um mês." : JA_MUDOU,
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
      await registrar(
        request,
        pessoa,
        `Mudou a meta para ${Math.round(newGoal)}`,
      );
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
    const pessoa = await colaboradorAtual(request);
    if (!pessoa) {
      return NextResponse.json(
        { error: "Sua sessão terminou. Entre de novo." },
        { status: 401 },
      );
    }

    const id = request.nextUrl.searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "ID obrigatório." }, { status: 400 });
    }

    const nome = await nomeCurto(id);
    const summary = await deleteContributorMember(id);
    await registrar(request, pessoa, `Excluiu: ${nome}`);
    return NextResponse.json(summary);
  } catch (error) {
    console.error("Erro ao excluir associado:", error);
    return NextResponse.json(
      { error: "Erro interno ao excluir registro." },
      { status: 500 },
    );
  }
}
