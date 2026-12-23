"use client";

import React, { useEffect, useState } from "react";
import type { ColaboradorItem, RegistroItem } from "@/types/member";

interface Acessos {
  colaboradores: ColaboradorItem[];
  registros: RegistroItem[];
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

/** Colaboradores e registro de acessos; só administradores veem. */
export function PainelAcessos() {
  const [dados, setDados] = useState<Acessos | null>(null);
  const [aviso, setAviso] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [admin, setAdmin] = useState(false);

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
  }, []);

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

  return (
    <div className="mt-14 border-t border-linha pt-10">
      <h3 className="text-2xl font-extrabold text-titulo">Colaboradores</h3>
      <p className="mt-1 text-suave">
        Cada pessoa entra com a própria conta. Não compartilhem senhas.
      </p>
      <p role="status" className="mt-4 font-semibold empty:hidden">
        {aviso}
      </p>

      <ul className="mt-4">
        {dados?.colaboradores.map((c) => (
          <li
            key={c.id}
            className="flex flex-wrap items-center justify-between gap-3 border-b border-linha py-3"
          >
            <div className="min-w-0">
              <span className="break-words font-semibold">{c.nome}</span>
              <div className="break-words text-sm text-suave">
                ID {c.numero}, {c.email}, {c.admin ? "administra" : "colabora"}
                {!c.ativo
                  ? ", desativada"
                  : !c.temSenha && ", ainda não criou a senha"}
              </div>
            </div>
            {!c.protegida && (
              <div className="flex gap-2">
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
              </div>
            )}
          </li>
        ))}
      </ul>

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
      <div
        className="mt-4 max-h-[32rem] overflow-auto"
        tabIndex={0}
        role="region"
        aria-label="Registro de acessos"
      >
        <table className="w-full min-w-[52rem] text-left text-sm">
          <thead>
            <tr className="border-b-2 border-linha text-suave">
              <th className="py-3 pr-4">Quando</th>
              <th className="py-3 pr-4">Quem</th>
              <th className="py-3 pr-4">O que fez</th>
              <th className="py-3">Aparelho</th>
            </tr>
          </thead>
          <tbody>
            {dados?.registros.map((r) => (
              <tr key={r.id} className="border-b border-linha align-top">
                <td className="whitespace-nowrap py-3 pr-4">
                  {new Date(r.criadoEm).toLocaleString("pt-BR", {
                    timeZone: "America/Sao_Paulo",
                    dateStyle: "short",
                    timeStyle: "medium",
                  })}
                </td>
                <td className="py-3 pr-4">
                  <strong>{r.nome ?? "Sem conta"}</strong>
                  <div className="break-all text-suave">
                    {r.colaborador && `ID ${r.colaborador}, `}
                    {r.email}
                  </div>
                </td>
                <td className="py-3 pr-4">{r.acao}</td>
                <td className="py-3">{r.dispositivo}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
