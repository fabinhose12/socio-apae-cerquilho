import nodemailer from "nodemailer";
import { APAE_EMAIL, APAE_WHATSAPP_NUMBER } from "@/lib/contato";
import { cenaPng, florPng, Humor, tracos } from "@/lib/margarida";
import { paraCsv } from "@/lib/csv";
import {
  formatarDia,
  linkWhatsapp,
  PRAZO_DIAS,
  somarDias,
} from "@/lib/plano";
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
  content: Buffer | string;
  cid?: string;
}

interface Grupo {
  nome: string;
  explicacao: string;
  humor: Humor;
  socios: Socio[];
  detalhe: (s: Socio) => string;
  /** Mensagem pronta para a secretaria enviar pelo WhatsApp. */
  mensagem?: (s: Socio) => string;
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
  anexos: Anexo[];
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
      attachments: mensagem.anexos,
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

function botao(rotulo: string, url: string): string {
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
    anexos: [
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
    anexos: [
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
${botao("Falar com a secretaria", linkWhatsapp(APAE_WHATSAPP_NUMBER, `Olá, APAE de Cerquilho! Meu nome é ${socio.fullName} e quero renovar meu plano de Sócio Contribuinte (R$ ${socio.monthlyAmount},00/mês).`))}
<p style="margin:24px 0 0;font-size:15px;color:#4a5670;">O pagamento é combinado direto com a secretaria, não pelo site. Já acertou? Então pode ignorar este aviso.</p>`,
    ),
  });
}

export async function enviarRelatorio(relatorio: Relatorio, dia: Date) {
  const data = formatarDia(dia);
  const grupos: Grupo[] = [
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

  await enviarJardim({
    assunto: `Jardim da APAE em ${data}: ${comGente.map((g) => `${g.nome.toLowerCase()} (${g.socios.length})`).join(", ")}`,
    titulo: "Como está o jardim hoje",
    abertura: `Situação dos planos em ${data}. Recebeu o pagamento? Clique em Renovar na Área da Secretaria do site, e a margarida continua aberta.`,
    comSede: relatorio.comSede.length + relatorio.falhas.length > 0,
    grupos: comGente,
  });
}

export async function enviarRelatorioMensal(
  relatorio: { aVencer: Socio[]; vencidos: Socio[]; naoRenovaram: Socio[] },
  dia: Date,
) {
  const mes = dia.toLocaleDateString("pt-BR", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  const ola = (s: Socio) =>
    `Olá, ${primeiroNome(s)}! Aqui é da secretaria da APAE de Cerquilho.`;
  const plano = (s: Socio) =>
    `plano de Sócio Contribuinte (${reais(s.monthlyAmount)}/mês)`;
  const grupos: Grupo[] = [
    {
      nome: "Não renovaram",
      explicacao:
        "Perderam a margarida nos últimos 90 dias e não voltaram. São os melhores contatos para reconquistar.",
      humor: "seca",
      socios: relatorio.naoRenovaram,
      detalhe: (s) => `O prazo terminou em ${formatarDia(s.prazoFinal!)}.`,
      mensagem: (s) =>
        `${ola(s)} Sua ajuda fez diferença para a gente, e sentimos falta da sua margarida no nosso jardim. Quer voltar a contribuir? A gente cuida de tudo por aqui.`,
    },
    {
      nome: "Vencidos, ainda no prazo",
      explicacao: `Ainda dá tempo de renovar sem perder a margarida.`,
      humor: "sede",
      socios: relatorio.vencidos,
      detalhe: (s) =>
        `Venceu em ${formatarDia(s.vencimento!)}${s.prazoFinal ? `, renova até ${formatarDia(s.prazoFinal)}` : ". O lembrete por e-mail ainda não saiu"}.`,
      mensagem: (s) =>
        `${ola(s)} Seu ${plano(s)} venceu em ${formatarDia(s.vencimento!)}.${s.prazoFinal ? ` Renovando até ${formatarDia(s.prazoFinal)}, você mantém sua margarida.` : ""} Vamos renovar?`,
    },
    {
      nome: "Vencem nos próximos 30 dias",
      explicacao: "O lembrete por e-mail sai no dia do vencimento.",
      humor: "feliz",
      socios: relatorio.aVencer,
      detalhe: (s) =>
        `Vence em ${formatarDia(s.vencimento!)}.${s.email ? "" : " Sem e-mail cadastrado: avise pelo WhatsApp."}`,
      mensagem: (s) =>
        `${ola(s)} Obrigado por contribuir com a gente! Seu ${plano(s)} vence em ${formatarDia(s.vencimento!)}. Podemos deixar a renovação combinada?`,
    },
  ];
  const comGente = grupos.filter((g) => g.socios.length > 0);

  await enviarJardim({
    assunto: `Relatório mensal do jardim da APAE: ${mes}`,
    titulo: `O jardim em ${mes}`,
    abertura: comGente.length
      ? "Estes são os contatos do mês. Cada um tem uma mensagem pronta para o WhatsApp, e a lista completa está na planilha em anexo."
      : "Nenhum plano está para vencer, e ninguém deixou de renovar. Não há contatos para fazer este mês.",
    comSede: relatorio.vencidos.length > 0,
    grupos: comGente,
    anexos: comGente.length
      ? [
          {
            filename: `contatos-${dia.toISOString().slice(0, 7)}.csv`,
            content: paraCsv([
              [
                "Situação",
                "Nome",
                "WhatsApp",
                "E-mail",
                "Valor mensal",
                "Forma",
                "Vencimento",
                "Prazo final",
                "Conversa pronta",
              ],
              ...comGente.flatMap((g) =>
                g.socios.map((s) => [
                  g.nome,
                  s.fullName,
                  s.whatsapp,
                  s.email ?? "",
                  String(s.monthlyAmount),
                  s.paymentMethod,
                  s.vencimento ? formatarDia(s.vencimento) : "",
                  s.prazoFinal ? formatarDia(s.prazoFinal) : "",
                  linkWhatsapp(s.whatsapp, g.mensagem!(s)),
                ]),
              ),
            ]),
          },
        ]
      : [],
  });
}

export async function enviarRecuperacao(link: string, email: string) {
  await enviar({
    para: { name: "Área da Secretaria", address: email },
    assunto: "Trocar a senha da Área da Secretaria",
    anexos: [],
    texto: `Trocar a senha da Área da Secretaria

Alguém pediu uma nova senha para o painel do site. Para criar a senha, abra este link em até 1 hora:

${link}

O link funciona uma única vez. Se ninguém da secretaria pediu, ignore este e-mail: a senha atual continua valendo.`,
    html: layout(
      "O link vale por 1 hora e funciona uma única vez.",
      "",
      `${titulo("Trocar a senha da secretaria")}
<p style="margin:0;">Alguém pediu uma nova senha para o painel do site. O link vale por <strong>1 hora</strong> e funciona uma única vez.</p>
${botao("Criar nova senha", link)}
<p style="margin:24px 0 0;font-size:15px;color:#4a5670;">Se ninguém da secretaria pediu, ignore este e-mail: a senha atual continua valendo.</p>`,
    ),
  });
}

export async function enviarConvite(link: string, email: string, nome: string) {
  await enviar({
    para: { name: nome, address: email },
    assunto: "Seu acesso ao painel da APAE de Cerquilho",
    anexos: [],
    texto: `${nome}, você ganhou acesso ao painel

Crie sua senha pessoal neste link em até 48 horas:

${link}

A conta é só sua: o que for feito com ela fica registrado no seu nome. Não divida a senha com ninguém.`,
    html: layout(
      "Crie sua senha pessoal em até 48 horas.",
      "",
      `${titulo("Seu acesso ao painel")}
<p style="margin:0;">${esc(nome)}, você ganhou acesso ao painel de sócios da APAE de Cerquilho. O link vale por <strong>48 horas</strong> e funciona uma única vez.</p>
${botao("Criar minha senha", link)}
<p style="margin:24px 0 0;font-size:15px;color:#4a5670;">A conta é só sua: o que for feito com ela fica registrado no seu nome. Não divida a senha com ninguém.</p>`,
    ),
  });
}

/** E-mail para a secretaria com os sócios separados por situação. */
async function enviarJardim(relatorio: {
  assunto: string;
  titulo: string;
  abertura: string;
  comSede: boolean;
  grupos: Grupo[];
  anexos?: Anexo[];
}) {
  const { grupos, comSede } = relatorio;
  const humores = [...new Set(grupos.map((g) => g.humor))];

  await enviar({
    para: { name: "Secretaria da APAE de Cerquilho", address: APAE_EMAIL },
    assunto: relatorio.assunto,
    anexos: [
      {
        filename: "jardim.png",
        content: await cenaPng("relatorio", comSede ? "sede" : "feliz"),
        cid: "cena",
      },
      ...(await Promise.all(
        humores.map(async (humor) => ({
          filename: `margarida-${humor}.png`,
          content: await florPng("relatorio", humor),
          cid: humor,
        })),
      )),
      ...(relatorio.anexos ?? []),
    ],
    texto: `${relatorio.titulo}\n\n${relatorio.abertura}\n\n${grupos
      .map(
        (g) =>
          `${g.nome} (${g.socios.length})\n${g.explicacao}\n${g.socios.map((s) => `- ${s.fullName}, ${s.whatsapp}, ${reais(s.monthlyAmount)}/mês por ${s.paymentMethod}. ${g.detalhe(s)}`).join("\n")}`,
      )
      .join("\n\n")}`,
    html: layout(
      relatorio.abertura,
      imagemTopo(
        comSede
          ? "Uma margarida com sede, ao lado de um regador"
          : "Uma margarida aberta e sorrindo",
      ),
      `${titulo(relatorio.titulo)}
<p style="margin:0;">${relatorio.abertura}</p>
${grupos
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
<td style="padding:14px 0;border-top:1px solid #c3cfe2;font-size:15px;line-height:1.5;"><strong style="font-size:17px;">${esc(s.fullName)}</strong><br><a href="${linkWhatsapp(s.whatsapp)}" style="color:#1e3a8a;">${esc(s.whatsapp)}</a>, ${reais(s.monthlyAmount)}/mês por ${s.paymentMethod}<br>${esc(g.detalhe(s))}${g.mensagem ? `<br><a href="${esc(linkWhatsapp(s.whatsapp, g.mensagem(s)))}" style="color:#1e3a8a;font-weight:bold;">Chamar com mensagem pronta</a>` : ""}</td></tr>`,
      )
      .join("")}</table>`,
  )
  .join("")}`,
    ),
  });
}
