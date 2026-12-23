/** Dias que o sócio tem, após o lembrete, para renovar sem perder a margarida. */
export const PRAZO_DIAS = 7;

/** Data de hoje em Cerquilho, como meia-noite UTC (formato das colunas DATE). */
export function hoje(agora = new Date()): Date {
  return new Date(
    new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(
      agora,
    ),
  );
}

export function somarDias(data: Date, dias: number): Date {
  const nova = new Date(data);
  nova.setUTCDate(nova.getUTCDate() + dias);
  return nova;
}

/** Mesmo dia do mês seguinte; 31/01 vira 28/02 (ou 29). */
export function somarMes(data: Date): Date {
  const ano = data.getUTCFullYear();
  const mes = data.getUTCMonth() + 1;
  const ultimoDia = new Date(Date.UTC(ano, mes + 1, 0)).getUTCDate();
  return new Date(Date.UTC(ano, mes, Math.min(data.getUTCDate(), ultimoDia)));
}

export function formatarDia(data: Date | string): string {
  return new Date(data).toLocaleDateString("pt-BR", { timeZone: "UTC" });
}
