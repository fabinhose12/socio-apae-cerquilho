"use client";

import React, { useEffect, useState } from "react";
import type {
  AdminMemberItem,
  ColaboradorItem,
  RegistroItem,
} from "@/types/member";

interface Acessos {
  colaboradores: ColaboradorItem[];
  registros: RegistroItem[];
  recusadas: number;
  agora: string;
  notice?: string;
}

const inputClass =
  "mt-1.5 w-full rounded-lg border border-borda-campo bg-papel px-4 py-3 text-base text-tinta";
const primaryBtn =
  "rounded-lg bg-acao px-4 py-3 font-bold text-no-acao transition-colors hover:bg-acao-forte disabled:opacity-60";
const outlineBtn =
  "rounded-lg border border-current px-3 py-2 text-sm font-semibold transition-opacity hover:opacity-75 disabled:opacity-60";

const pedir = (method: string, body?: object) =>
  fetch("/api/admin/colaboradores", {
    method,
    headers: { "Content-Type": "application/json" },
    body: body && JSON.stringify(body),
  });

const formato = (opcoes: Intl.DateTimeFormatOptions) => {
  const f = new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    ...opcoes,
  });
  return (data: string) => f.format(new Date(data));
};
const dia = formato({ dateStyle: "short" });
const hora = formato({ timeStyle: "short" });

// Pelo começo da frase gravada: ação nova no registro precisa entrar aqui.
const ALERTAS = "Tentativas recusadas";
const TIPOS: Record<string, RegExp> = {
  "Entradas e saídas": /^(Entrou|Saiu)/,
  "Sócios e meta": /^(Ativou|Voltou|Renovou|Excluiu|Mudou)/,
  "Contas e senhas": /^(Criou|Reativou|Desativou|Removeu|Pediu)/,
  [ALERTAS]: /^(Errou|Bloqueado|Tentou)/,
};

/** Colaboradores e registro de acessos; só administradores veem. */
export function PainelAcessos({
  sociosAtivos,
  versao,
}: {
  sociosAtivos: number;
  versao?: AdminMemberItem[]; // muda a cada ação nos sócios e recarrega o registro
}) {
  const [dados, setDados] = useState<Acessos | null>(null);
  const [aviso, setAviso] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [admin, setAdmin] = useState(false);
  const [tipo, setTipo] = useState("");
  const [pessoa, setPessoa] = useState("");

  async function executar(method: string, body?: object): Promise<boolean> {
    setOcupado(true);
    try {
      const res = await pedir(method, body);
      const resposta = await res.json();
      if (res.ok) setDados(resposta);
      setAviso((res.ok ? resposta.notice : resposta.error) || "");
      return res.ok;
    } catch {
      setAviso("Falha de conexão. Tente novamente.");
      return false;
    } finally {
      setOcupado(false);
    }
  }

  useEffect(() => {
    pedir("GET")
      .then(async (res) => {
        const resposta = await res.json();
        if (res.ok) setDados(resposta);
        else setAviso(resposta.error);
      })
      .catch(() => setAviso("Falha de conexão. Atualize a página."));
  }, [versao]);

  async function convidar(e: React.FormEvent) {
    e.preventDefault();
    if (await executar("POST", { nome, email, admin })) {
      setNome("");
      setEmail("");
      setAdmin(false);
    }
  }

  function remover(c: ColaboradorItem) {
    if (
      confirm(
        `Remover ${c.nome} da lista? A pessoa perde o acesso, e isso não pode ser desfeito. O que ela já fez continua no registro.`,
      )
    ) {
      executar("DELETE", { id: c.id });
    }
  }

  const registros = dados?.registros ?? [];
  const contas = dados?.colaboradores ?? [];
  const pessoas = new Map(
    registros.flatMap((r) =>
      r.colaborador ? [[String(r.colaborador), r.nome] as const] : [],
    ),
  );
  const visiveis = registros.filter(
    (r) =>
      (!tipo || TIPOS[tipo].test(r.acao)) &&
      (!pessoa || String(r.colaborador) === pessoa),
  );
  const porDia = new Map<string, RegistroItem[]>();
  for (const r of visiveis) {
    const data = dia(r.criadoEm);
    porDia.set(data, [...(porDia.get(data) ?? []), r]);
  }
  const numeros: [string, number | string][] = [
    ["Sócios ativos", sociosAtivos],
    [
      "Colaboradores ativos",
      dados ? contas.filter((c) => c.ativo && c.temSenha).length : "–",
    ],
    [
      "Entraram hoje",
      dados
        ? contas.filter(
            (c) => c.ultimoAcesso && dia(c.ultimoAcesso) === dia(dados.agora),
          ).length
        : "–",
    ],
    ["Tentativas recusadas em 7 dias", dados?.recusadas ?? "–"],
  ];

  return (
    <div className="mt-14 border-t border-linha pt-10">
      <h3 className="text-2xl font-extrabold text-titulo">Colaboradores</h3>
      <p className="mt-1 text-suave">
        Cada pessoa entra com a própria conta. Não compartilhem senhas.
      </p>
      <p role="status" className="mt-4 font-semibold empty:hidden">
        {aviso}
      </p>

      <div
        className="relative mt-4 overflow-x-auto"
        tabIndex={0}
        role="region"
        aria-label="IDs dos colaboradores"
      >
        <table className="w-full min-w-[56rem] text-left">
          <thead>
            <tr className="border-b-2 border-linha text-sm text-suave">
              <th className="py-3 pr-4">ID</th>
              <th className="py-3 pr-4">Colaborador</th>
              <th className="py-3 pr-4">Permissão</th>
              <th className="py-3 pr-4">Situação</th>
              <th className="py-3 pr-4">Último acesso</th>
              <th className="py-3 pr-4 text-right">Entradas</th>
              <th className="py-3 text-right">Ações</th>
            </tr>
          </thead>
          <tbody>
            {dados?.colaboradores.map((c) => (
              <tr key={c.id} className="border-b border-linha">
                <td className="py-3 pr-4 text-lg font-bold text-titulo">
                  {c.numero}
                </td>
                <td className="py-3 pr-4">
                  <span className="break-words font-semibold">{c.nome}</span>
                  <div className="break-all text-sm text-suave">{c.email}</div>
                </td>
                <td className="py-3 pr-4">
                  {c.admin ? "Administra" : "Colabora"}
                </td>
                <td className="py-3 pr-4">
                  {!c.ativo
                    ? "Desativada"
                    : c.temSenha
                      ? "Ativa"
                      : "Ainda não criou a senha"}
                </td>
                <td className="whitespace-nowrap py-3 pr-4">
                  {c.ultimoAcesso
                    ? `${dia(c.ultimoAcesso)}, ${hora(c.ultimoAcesso)}`
                    : "Nunca entrou"}
                </td>
                <td className="py-3 pr-4 text-right tabular-nums">
                  {c.entradas}
                </td>
                <td className="space-x-2 whitespace-nowrap py-3 text-right">
                  {c.protegida ? (
                    <span className="text-sm text-suave">Conta protegida</span>
                  ) : (
                    <>
                      <button
                        type="button"
                        disabled={ocupado}
                        onClick={() =>
                          executar("PATCH", { id: c.id, ativo: !c.ativo })
                        }
                        className={outlineBtn}
                      >
                        {c.ativo ? "Desativar" : "Reativar"}
                        <span className="sr-only"> {c.nome}</span>
                      </button>
                      <button
                        type="button"
                        disabled={ocupado}
                        onClick={() => remover(c)}
                        className={`text-perigo ${outlineBtn}`}
                      >
                        Remover<span className="sr-only"> {c.nome}</span>
                      </button>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <form
        onSubmit={convidar}
        className="mt-6 grid items-end gap-4 sm:grid-cols-[1fr_1fr_auto]"
      >
        <div>
          <label htmlFor="colaboradorNome" className="text-sm font-semibold">
            Nome do colaborador
          </label>
          <input
            id="colaboradorNome"
            required
            minLength={3}
            maxLength={80}
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor="colaboradorEmail" className="text-sm font-semibold">
            E-mail pessoal
          </label>
          <input
            id="colaboradorEmail"
            type="email"
            required
            maxLength={120}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={inputClass}
          />
        </div>
        <button type="submit" disabled={ocupado} className={primaryBtn}>
          Enviar convite
        </button>
        <label className="flex items-center gap-2 sm:col-span-3">
          <input
            type="checkbox"
            checked={admin}
            onChange={(e) => setAdmin(e.target.checked)}
            className="size-5 accent-acao"
          />
          Pode ver o registro e gerenciar colaboradores
        </label>
      </form>

      <div className="mt-12 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 className="text-2xl font-extrabold text-titulo">
            Registro de acessos
          </h3>
          <p className="mt-1 text-suave">
            Os 200 mais recentes. O registro guarda um ano.
          </p>
        </div>
        <button
          type="button"
          disabled={ocupado}
          onClick={() => executar("GET")}
          className={outlineBtn}
        >
          Atualizar
        </button>
      </div>
      <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-5 border-y border-linha py-5 lg:grid-cols-4">
        {numeros.map(([rotulo, valor]) => (
          <div key={rotulo} className="flex flex-col-reverse">
            <dt className="text-sm text-suave">{rotulo}</dt>
            <dd className="font-titulo text-3xl font-extrabold text-titulo">
              {valor}
            </dd>
          </div>
        ))}
      </dl>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="filtroTipo" className="text-sm font-semibold">
            Mostrar
          </label>
          <select
            id="filtroTipo"
            value={tipo}
            onChange={(e) => setTipo(e.target.value)}
            className={inputClass}
          >
            <option value="">Tudo</option>
            {Object.keys(TIPOS).map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="filtroPessoa" className="text-sm font-semibold">
            Pessoa
          </label>
          <select
            id="filtroPessoa"
            value={pessoa}
            onChange={(e) => setPessoa(e.target.value)}
            className={inputClass}
          >
            <option value="">Todas</option>
            {[...pessoas].map(([numero, nomePessoa]) => (
              <option key={numero} value={numero}>
                ID {numero}, {nomePessoa}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div
        className="mt-4 max-h-[32rem] overflow-auto"
        tabIndex={0}
        role="region"
        aria-label="Registro de acessos"
      >
        <table className="w-full min-w-[52rem] text-left text-sm">
          <thead>
            <tr className="border-b-2 border-linha text-suave">
              <th className="py-3 pr-4">Hora</th>
              <th className="py-3 pr-4">ID</th>
              <th className="py-3 pr-4">Quem</th>
              <th className="py-3 pr-4">O que fez</th>
              <th className="py-3">Aparelho</th>
            </tr>
          </thead>
          {[...porDia].map(([data, linhas]) => (
            <tbody key={data}>
              <tr className="bg-nevoa">
                <th
                  colSpan={5}
                  scope="rowgroup"
                  className="px-3 py-2 font-bold text-titulo"
                >
                  {data}
                </th>
              </tr>
              {linhas.map((r) => (
                <tr key={r.id} className="border-b border-linha align-top">
                  <td className="whitespace-nowrap py-3 pr-4 pl-3 tabular-nums">
                    {hora(r.criadoEm)}
                  </td>
                  <td className="py-3 pr-4 font-bold">
                    {r.colaborador ?? "–"}
                  </td>
                  <td className="py-3 pr-4">
                    <strong>{r.nome ?? "Sem conta"}</strong>
                    <div className="break-all text-suave">{r.email}</div>
                  </td>
                  <td
                    className={`py-3 pr-4 ${TIPOS[ALERTAS].test(r.acao) ? "font-semibold text-perigo" : ""}`}
                  >
                    {r.acao}
                  </td>
                  <td className="py-3">{r.dispositivo}</td>
                </tr>
              ))}
            </tbody>
          ))}
        </table>
        {dados && visiveis.length === 0 && (
          <p className="py-4 text-suave">Nada encontrado com esse filtro.</p>
        )}
      </div>
    </div>
  );
}
