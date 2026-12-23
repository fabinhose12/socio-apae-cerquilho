import nodemailer from "nodemailer";
import { APAE_EMAIL, APAE_WHATSAPP_NUMBER } from "@/lib/contato";
import { cenaPng, florPng, Humor, tracos } from "@/lib/margarida";
import { formatarDia, PRAZO_DIAS, somarDias } from "@/lib/plano";
import { PaymentMethodLabel } from "@/types/member";

export interface Socio {
  id: string;
  fullName: string;
  whatsapp: string;
  email: string | null;
  monthlyAmount: number;
  paymentMethod: PaymentMethodLabel;
  vencimento: Date | null;
  prazoFinal: Date | null;
}

export interface Relatorio {
  comSede: Socio[];
  aVencer: Socio[];
  encerrados: Socio[];
  falhas: Socio[];
}

interface Anexo {
  filename: string;
  content: Buffer;
  cid: string;
}

const FONTE = "font-family:Figtree,'Segoe UI',Helvetica,Arial,sans-serif;";

function esc(texto: string): string {
  return texto.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
}

const primeiroNome = (socio: Socio) => socio.fullName.trim().split(/\s+/)[0];
const reais = (valor: number) => `R$\u00a0${valor},00`;

async function enviar(mensagem: {
  para: { name: string; address: string };
  assunto: string;
  html: string;
  texto: string;
  imagens: Anexo[];
}) {
  const { SMTP_USER, SMTP_PASS, SMTP_HOST, SMTP_PORT } = process.env;
  if (!SMTP_USER || !SMTP_PASS) {
    throw new Error("Configure SMTP_USER e SMTP_PASS para enviar e-mails.");
  }
  const port = Number(SMTP_PORT || 465);
  await nodemailer
    .createTransport({
      host: SMTP_HOST || "smtp.gmail.com",
      port,
      secure: port === 465,
      auth: { user: SMTP_USER, pass: SMTP_PASS },
    })
    .sendMail({
      from: { name: "APAE de Cerquilho", address: SMTP_USER },
      replyTo: APAE_EMAIL,
      to: mensagem.para,
      subject: mensagem.assunto,
      html: mensagem.html,
      text: mensagem.texto,
      attachments: mensagem.imagens,
    });
}

function layout(resumo: string, topo: string, corpo: string): string {
  return `<!DOCTYPE html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head>
<body style="margin:0;background:#eef4fb;">
<div style="display:none;max-height:0;overflow:hidden;">${resumo}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef4fb;"><tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:12px;overflow:hidden;">
${topo}
<tr><td style="padding:32px 28px 36px;${FONTE}font-size:17px;line-height:1.6;color:#14213d;">${corpo}</td></tr>
<tr><td style="padding:24px 28px;background:#1e3a8a;${FONTE}font-size:14px;line-height:1.6;color:#ffffff;">
<strong>APAE de Cerquilho</strong><br>Av. Brasil, 670 – Centro, Cerquilho – SP<br>WhatsApp (15) 99637-9606
</td></tr></table></td></tr></table></body></html>`;
}

const imagemTopo = (alt: string) =>
  `<tr><td style="background:#1e3a8a;"><img src="cid:cena" width="600" alt="${alt}" style="display:block;width:100%;height:auto;border:0;"></td></tr>`;

const titulo = (texto: string) =>
  `<h1 style="margin:0 0 16px;font-size:32px;line-height:1.15;color:#1e3a8a;">${texto}</h1>`;

function botaoWhatsapp(rotulo: string, mensagem: string): string {
  const url = `https://wa.me/${APAE_WHATSAPP_NUMBER}?text=${encodeURIComponent(mensagem)}`;
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:28px 0 0;"><tr><td style="background:#ffc83d;border-radius:8px;"><a href="${esc(url)}" style="display:inline-block;padding:15px 24px;font-weight:bold;color:#14213d;text-decoration:none;">${rotulo}</a></td></tr></table>`;
}

export async function enviarConfirmacao(
  socio: Socio & { email: string; vencimento: Date },
) {
  const nome = primeiroNome(socio);
  const { petalas } = tracos(socio.id);
  const vencimento = formatarDia(socio.vencimento);

  await enviar({
    para: { name: socio.fullName, address: socio.email },
    assunto: `${nome}, sua margarida abriu!`,
    imagens: [
      {
        filename: "sua-margarida.png",
        content: await cenaPng(socio.id, "feliz"),
        cid: "cena",
      },
    ],
    texto: `${nome}, sua margarida abriu!

A APAE de Cerquilho confirmou sua contribuição, e uma flor nova se abriu no nosso jardim. A sua tem ${petalas} pétalas.

Contribuição: ${reais(socio.monthlyAmount)} por mês (${socio.paymentMethod})
Próximo vencimento: ${vencimento}

No dia do vencimento, você recebe um lembrete por e-mail. Obrigado por cuidar deste jardim com a gente!`,
    html: layout(
      "A APAE de Cerquilho confirmou sua contribuição.",
      imagemTopo("Sua margarida aberta e sorrindo"),
      `${titulo(`${esc(nome)}, sua margarida abriu!`)}
<p style="margin:0 0 16px;">A APAE de Cerquilho confirmou sua contribuição, e uma flor nova se abriu no nosso jardim.</p>
<p style="margin:0 0 24px;">Esta é a sua. Ela tem <strong>${petalas} pétalas</strong> e vai aparecer sempre que a gente escrever para você.</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef4fb;border-radius:8px;"><tr><td style="padding:18px 20px;">
Contribuição: <strong>${reais(socio.monthlyAmount)} por mês</strong><br>Forma: <strong>${socio.paymentMethod}</strong><br>Próximo vencimento: <strong>${vencimento}</strong>
</td></tr></table>
<p style="margin:24px 0 0;">No dia do vencimento, você recebe um lembrete por e-mail. Obrigado por cuidar deste jardim com a gente!</p>`,
    ),
  });
}

export async function enviarLembrete(
  socio: Socio & { email: string; vencimento: Date },
  prazoFinal: Date,
) {
  const nome = primeiroNome(socio);
  const prazo = formatarDia(prazoFinal);
  const vencimento = formatarDia(socio.vencimento);
  const dias = Array.from({ length: PRAZO_DIAS }, (_, i) => {
    const dia = formatarDia(somarDias(prazoFinal, i + 1 - PRAZO_DIAS));
    const ultimo = i === PRAZO_DIAS - 1;
    return `<td align="center" style="padding:0 2px;"><div style="max-width:52px;padding:13px 0;border-radius:4px 26px 26px 26px;background:${ultimo ? "#ffc83d" : "#d6e8ff"};font-size:12px;line-height:1.2;font-weight:bold;color:#14213d;">${dia.slice(0, 5)}</div></td>`;
  }).join("");

  await enviar({
    para: { name: socio.fullName, address: socio.email },
    assunto: `${nome}, sua margarida está com sede`,
    imagens: [
      {
        filename: "sua-margarida.png",
        content: await cenaPng(socio.id, "sede"),
        cid: "cena",
      },
    ],
    texto: `${nome}, sua margarida está com sede

Seu plano de ${reais(socio.monthlyAmount)} por mês venceu em ${vencimento}. Para regar sua margarida, fale com a secretaria da APAE até ${prazo}.

Renovando até essa data, você mantém sua flor e não precisa preencher a ficha de novo. O pagamento é combinado direto com a secretaria, não pelo site.

WhatsApp: (15) 99637-9606
Endereço: Av. Brasil, 670 – Centro, Cerquilho – SP

Já acertou com a secretaria? Então pode ignorar este aviso.`,
    html: layout(
      `Renove com a secretaria até ${prazo} e mantenha sua flor.`,
      imagemTopo("Sua margarida com sede, ao lado de um regador"),
      `${titulo(`${esc(nome)}, sua margarida está com sede`)}
<p style="margin:0 0 16px;">Seu plano de <strong>${reais(socio.monthlyAmount)} por mês</strong> venceu em ${vencimento}. Que tal regar sua flor e continuar ajudando a APAE?</p>
<p style="margin:0 0 12px;">Você tem <strong>${PRAZO_DIAS} dias, até ${prazo}</strong>:</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${dias}</tr></table>
<p style="margin:20px 0 0;">Renovando até essa data, você mantém sua margarida e não precisa preencher a ficha de novo.</p>
${botaoWhatsapp("Falar com a secretaria", `Olá, APAE de Cerquilho! Meu nome é ${socio.fullName} e quero renovar meu plano de Sócio Contribuinte (R$ ${socio.monthlyAmount},00/mês).`)}
<p style="margin:24px 0 0;font-size:15px;color:#4a5670;">O pagamento é combinado direto com a secretaria, não pelo site. Já acertou? Então pode ignorar este aviso.</p>`,
    ),
  });
}

export async function enviarRelatorio(relatorio: Relatorio, dia: Date) {
  const data = formatarDia(dia);
  const grupos: {
    nome: string;
    explicacao: string;
    humor: Humor;
    socios: Socio[];
    detalhe: (s: Socio) => string;
  }[] = [
    {
      nome: "Com sede",
      explicacao: `Planos vencidos, dentro dos ${PRAZO_DIAS} dias para renovar.`,
      humor: "sede",
      socios: relatorio.comSede,
      detalhe: (s) =>
        `Venceu em ${formatarDia(s.vencimento!)}, renova até ${formatarDia(s.prazoFinal!)}. ${s.email ? "Já recebeu o lembrete por e-mail." : "Sem e-mail cadastrado: avise pelo WhatsApp."}`,
    },
    {
      nome: "Lembrete não enviado",
      explicacao:
        "O e-mail falhou. Avise pelo WhatsApp; o sistema tenta de novo amanhã.",
      humor: "sede",
      socios: relatorio.falhas,
      detalhe: (s) =>
        `Venceu em ${formatarDia(s.vencimento!)}. E-mail: ${s.email}`,
    },
    {
      nome: "Vencem nos próximos 7 dias",
      explicacao: "Ainda não receberam lembrete. Ele sai no dia do vencimento.",
      humor: "feliz",
      socios: relatorio.aVencer,
      detalhe: (s) => `Vence em ${formatarDia(s.vencimento!)}.`,
    },
    {
      nome: "Perderam a margarida",
      explicacao: "O prazo acabou. Para voltar, precisam preencher a ficha.",
      humor: "seca",
      socios: relatorio.encerrados,
      detalhe: (s) => `O prazo terminou em ${formatarDia(s.prazoFinal!)}.`,
    },
  ];
  const comGente = grupos.filter((g) => g.socios.length > 0);
  const alguemComSede = relatorio.comSede.length + relatorio.falhas.length > 0;
  const humores = [...new Set(comGente.map((g) => g.humor))];

  await enviar({
    para: { name: "Secretaria da APAE de Cerquilho", address: APAE_EMAIL },
    assunto: `Jardim da APAE em ${data}: ${comGente.map((g) => `${g.nome.toLowerCase()} (${g.socios.length})`).join(", ")}`,
    imagens: [
      {
        filename: "jardim.png",
        content: await cenaPng("relatorio", alguemComSede ? "sede" : "feliz"),
        cid: "cena",
      },
      ...(await Promise.all(
        humores.map(async (humor) => ({
          filename: `margarida-${humor}.png`,
          content: await florPng("relatorio", humor),
          cid: humor,
        })),
      )),
    ],
    texto: `Como está o jardim em ${data}\n\n${comGente
      .map(
        (g) =>
          `${g.nome} (${g.socios.length})\n${g.explicacao}\n${g.socios.map((s) => `- ${s.fullName}, ${s.whatsapp}, ${reais(s.monthlyAmount)}/mês por ${s.paymentMethod}. ${g.detalhe(s)}`).join("\n")}`,
      )
      .join("\n\n")}

Recebeu o pagamento? Clique em "Renovar" na Área da Secretaria do site.`,
    html: layout(
      `Situação dos planos em ${data}.`,
      imagemTopo(
        alguemComSede
          ? "Uma margarida com sede, ao lado de um regador"
          : "Uma margarida aberta e sorrindo",
      ),
      `${titulo("Como está o jardim hoje")}
<p style="margin:0;">Situação dos planos em ${data}. Recebeu o pagamento? Clique em <strong>Renovar</strong> na Área da Secretaria do site, e a margarida continua aberta.</p>
${comGente
  .map(
    (
      g,
    ) => `<h2 style="margin:32px 0 2px;font-size:22px;line-height:1.3;color:#1e3a8a;">${g.nome} (${g.socios.length})</h2>
<p style="margin:0 0 8px;font-size:15px;color:#4a5670;">${g.explicacao}</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${g.socios
      .map(
        (
          s,
        ) => `<tr><td width="60" valign="top" style="padding:14px 0;border-top:1px solid #c3cfe2;"><img src="cid:${g.humor}" width="48" height="48" alt="" style="display:block;border:0;"></td>
<td style="padding:14px 0;border-top:1px solid #c3cfe2;font-size:15px;line-height:1.5;"><strong style="font-size:17px;">${esc(s.fullName)}</strong><br><a href="https://wa.me/55${s.whatsapp.replace(/\D/g, "")}" style="color:#1e3a8a;">${esc(s.whatsapp)}</a>, ${reais(s.monthlyAmount)}/mês por ${s.paymentMethod}<br>${esc(g.detalhe(s))}</td></tr>`,
      )
      .join("")}</table>`,
  )
  .join("")}`,
    ),
  });
}
