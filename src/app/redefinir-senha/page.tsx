"use client";

import Link from "next/link";
import React, { useState } from "react";
import { SENHA_MINIMA } from "@/lib/contato";

const inputClass =
  "mt-1.5 w-full rounded-lg border border-borda-campo bg-papel px-4 py-3 text-base text-tinta";
const primaryBtn =
  "rounded-lg bg-acao px-5 py-3 font-bold text-no-acao transition-colors hover:bg-acao-forte disabled:opacity-60";

export default function RedefinirSenhaPage() {
  const [nomeColaborador, setNomeColaborador] = useState("");
  const [senha, setSenha] = useState("");
  const [repetida, setRepetida] = useState("");
  const [mostrar, setMostrar] = useState(false);
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [pronto, setPronto] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErro("");
    if (senha !== repetida) {
      setErro("As duas senhas estão diferentes.");
      return;
    }
    setEnviando(true);
    try {
      const res = await fetch("/api/admin/senha", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token: window.location.hash.slice(1),
          senha,
          nomeColaborador,
        }),
      });
      if (res.ok) setPronto(true);
      else setErro((await res.json()).error);
    } catch {
      setErro("Falha de conexão. Tente novamente.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <main className="mx-auto max-w-md px-5 py-16 sm:py-24">
      <h1 className="text-4xl font-extrabold leading-tight text-titulo">
        {pronto ? "Senha trocada" : "Criar nova senha"}
      </h1>
      {pronto ? (
        <div role="status" className="mt-4">
          <p className="leading-relaxed">
            A troca ficou registrada em nome de{" "}
            <strong>{nomeColaborador.trim()}</strong>. Quem estava no painel com
            a senha antiga precisa entrar de novo.
          </p>
          <Link href="/" className={`mt-8 inline-block ${primaryBtn}`}>
            Voltar ao site
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-8 space-y-5">
          <div>
            <label htmlFor="nomeColaborador" className="font-semibold">
              Nome do colaborador
            </label>
            <input
              id="nomeColaborador"
              autoComplete="name"
              required
              minLength={3}
              maxLength={80}
              aria-describedby="nome-dica"
              value={nomeColaborador}
              onChange={(e) => setNomeColaborador(e.target.value)}
              className={inputClass}
            />
            <p id="nome-dica" className="mt-1.5 text-sm text-suave">
              Seu nome, o horário e o e-mail que recebeu o link ficam
              registrados no painel.
            </p>
          </div>
          <div>
            <label htmlFor="senha" className="font-semibold">
              Nova senha
            </label>
            <input
              id="senha"
              type={mostrar ? "text" : "password"}
              autoComplete="new-password"
              required
              minLength={SENHA_MINIMA}
              maxLength={200}
              aria-describedby="senha-dica"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              className={inputClass}
            />
            <p id="senha-dica" className="mt-1.5 text-sm text-suave">
              Pelo menos {SENHA_MINIMA} caracteres.
            </p>
          </div>
          <div>
            <label htmlFor="repetida" className="font-semibold">
              Repita a nova senha
            </label>
            <input
              id="repetida"
              type={mostrar ? "text" : "password"}
              autoComplete="new-password"
              required
              value={repetida}
              onChange={(e) => setRepetida(e.target.value)}
              className={inputClass}
            />
          </div>
          <label className="flex items-center gap-3">
            <input
              type="checkbox"
              checked={mostrar}
              onChange={(e) => setMostrar(e.target.checked)}
              className="size-5 accent-acao"
            />
            Mostrar senha
          </label>
          {erro && (
            <p role="alert" className="font-semibold text-perigo">
              {erro}
            </p>
          )}
          <button
            type="submit"
            disabled={enviando}
            className={`w-full ${primaryBtn}`}
          >
            {enviando ? "Salvando…" : "Salvar nova senha"}
          </button>
        </form>
      )}
    </main>
  );
}
