import { NextRequest, NextResponse } from "next/server";
import { limparRegistroAntigo } from "@/lib/admin";
import {
  encerrarPlanosForaDoPrazo,
  iniciarPrazo,
  listarAVencer,
  listarComSede,
  listarMurchasSemAviso,
  listarNaoRenovaram,
  listarParaLembrar,
  marcarMurchaAvisada,
  registrarRelatorioMensal,
  ultimoRelatorioMensal,
} from "@/lib/db";
import {
  enviarLembrete,
  enviarMurcha,
  enviarRelatorio,
  enviarRelatorioMensal,
  Socio,
} from "@/lib/email";
import {
  hoje,
  PRAZO_DIAS,
  relatorioMensalPendente,
  somarDias,
} from "@/lib/plano";

export const maxDuration = 60;

/** Disparo diário (vercel.json): encerra, lembra e manda o relatório à APAE. */
export async function GET(request: NextRequest) {
  const segredo = process.env.CRON_SECRET;
  if (
    !segredo ||
    request.headers.get("authorization") !== `Bearer ${segredo}`
  ) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  try {
    const dia = hoje();
    const prazoFinal = somarDias(dia, PRAZO_DIAS);
    await limparRegistroAntigo();
    const encerrados = await encerrarPlanosForaDoPrazo(dia);

    // shortcut: envio em sequência, cabe em 60 s até uns 30 lembretes por dia;
    // acima disso, enviar em lotes. O que não couber sai no dia seguinte.
    const falhas: Socio[] = [];
    for (const socio of await listarParaLembrar(dia)) {
      try {
        if (socio.email) {
          await enviarLembrete({ ...socio, email: socio.email }, prazoFinal);
        }
        // O prazo só começa depois que o lembrete saiu.
        await iniciarPrazo(socio.id, socio.vencimento, prazoFinal);
      } catch (error) {
        console.error(`Falha no lembrete do sócio ${socio.id}:`, error);
        falhas.push(socio);
      }
    }

    // Inclui os avisos que falharam nos dias anteriores.
    for (const socio of await listarMurchasSemAviso(dia)) {
      try {
        await enviarMurcha({ ...socio, email: socio.email! });
        await marcarMurchaAvisada(socio.id);
      } catch (error) {
        console.error(`Falha no aviso ao sócio ${socio.id}:`, error);
      }
    }

    const relatorio = {
      encerrados,
      falhas,
      comSede: await listarComSede(),
      aVencer: await listarAVencer(dia, prazoFinal),
    };
    const totais = Object.fromEntries(
      Object.entries(relatorio).map(([nome, socios]) => [nome, socios.length]),
    );
    if (Object.values(totais).some((total) => total > 0)) {
      await enviarRelatorio(relatorio, dia);
    }

    const mensal = relatorioMensalPendente(dia, await ultimoRelatorioMensal());
    if (mensal) {
      await enviarRelatorioMensal(
        {
          aVencer: await listarAVencer(dia, somarDias(dia, 30)),
          vencidos: [...relatorio.comSede, ...falhas],
          naoRenovaram: await listarNaoRenovaram(somarDias(dia, -90)),
        },
        dia,
      );
      await registrarRelatorioMensal(dia);
    }
    return NextResponse.json({ ...totais, mensal });
  } catch (error) {
    console.error("Erro no disparo diário:", error);
    return NextResponse.json(
      { error: "Erro no disparo diário." },
      { status: 500 },
    );
  }
}
