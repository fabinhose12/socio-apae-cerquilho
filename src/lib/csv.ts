/** Planilha que o Excel em português abre direto (ponto e vírgula e BOM). */
export function paraCsv(linhas: string[][]): string {
  const celula = (valor: string) => {
    // Nome vem do público: sem o apóstrofo, "=..." viraria fórmula no Excel.
    const seguro = /^[=+\-@\t\r]/.test(valor) ? `'${valor}` : valor;
    return `"${seguro.replace(/"/g, '""')}"`;
  };
  return "\uFEFF" + linhas.map((l) => l.map(celula).join(";")).join("\r\n");
}
