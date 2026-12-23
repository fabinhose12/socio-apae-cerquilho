"use client";

import React, { useEffect, useRef } from "react";
import { MargaridaFeliz } from "@/components/flores";
import type { AdminMemberItem } from "@/types/member";

export type AcaoSocio = "activate" | "deactivate" | "renew";

const PAGOU = [
  "Conferi que a transferência foi feita",
  "Está tudo certo com a pessoa no WhatsApp",
];
const TEXTOS: Record<
  AcaoSocio,
  { titulo: string; botao: string; itens: string[] }
> = {
  activate: { titulo: "Ativar sócio", botao: "Ativar sócio", itens: PAGOU },
  renew: {
    titulo: "Renovar por mais um mês",
    botao: "Renovar plano",
    itens: PAGOU,
  },
  deactivate: {
    titulo: "Voltar para pendente",
    botao: "Voltar para pendente",
    itens: [
      "Conferi que a transferência não foi feita ou foi desfeita",
      "A pessoa foi avisada no WhatsApp",
    ],
  },
};

/** Abre ao ser montada; quem usa desmonta no onClose. */
export function ConfirmacaoSocio({
  acao,
  socio,
  quem,
  onConfirm,
  onClose,
}: {
  acao: AcaoSocio;
  socio: AdminMemberItem;
  quem?: { nome: string; numero: number };
  onConfirm: () => void;
  onClose: () => void;
}) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const { titulo, botao, itens } = TEXTOS[acao];

  useEffect(() => {
    if (!dialogo.current?.open) dialogo.current?.showModal();
  }, []);

  return (
    <dialog
      ref={dialogo}
      aria-labelledby="confirmacao-titulo"
      onClose={onClose}
      className="m-auto w-[calc(100%-2rem)] max-w-md overscroll-contain rounded-3xl border border-linha bg-papel text-tinta backdrop:bg-black/60"
    >
      <MargaridaFeliz className="block w-full" />
      <form
        className="p-7"
        onSubmit={(e) => {
          e.preventDefault();
          dialogo.current?.close();
          onConfirm();
        }}
      >
        <h2
          id="confirmacao-titulo"
          className="text-center text-2xl font-extrabold text-titulo"
        >
          {titulo}
        </h2>
        <p className="mt-1 break-words text-center">
          <strong>{socio.fullName}</strong>, R$&nbsp;{socio.monthlyAmount}/mês
          por {socio.paymentMethod}
        </p>
        {acao === "deactivate" && (
          <p className="mt-3 text-center text-sm">
            A flor desta pessoa murcha
            {socio.email && ", e ela recebe um e-mail avisando"}.
          </p>
        )}
        <div className="mt-5 space-y-3">
          {itens.map((item) => (
            <label
              key={item}
              className="flex cursor-pointer items-center gap-3 rounded-2xl border border-borda-campo px-4 py-3 font-semibold has-checked:border-acao has-checked:bg-nevoa"
            >
              <input
                type="checkbox"
                required
                className="size-5 shrink-0 accent-acao"
              />
              {item}
            </label>
          ))}
        </div>
        {quem && (
          <p className="mt-4 text-center text-sm text-suave">
            Fica registrado em nome de {quem.nome}, ID {quem.numero}.
          </p>
        )}
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => dialogo.current?.close()}
            className="rounded-xl border border-current px-5 py-3 font-semibold transition-opacity hover:opacity-75"
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="rounded-xl bg-acao px-5 py-3 font-bold text-no-acao transition-colors hover:bg-acao-forte"
          >
            {botao}
          </button>
        </div>
      </form>
    </dialog>
  );
}
