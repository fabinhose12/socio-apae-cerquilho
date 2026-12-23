"use client";

import React, { useEffect, useRef, useState } from "react";
import { PainelAcessos } from "@/components/acessos";
import { AcaoSocio, ConfirmacaoSocio } from "@/components/confirmacao";
import { CenaMargaridas, Jardim } from "@/components/flores";
import { APAE_EMAIL, APAE_WHATSAPP_NUMBER } from "@/lib/contato";
import { formatarDia } from "@/lib/plano";
import {
  AdminMemberItem,
  MembershipSummary,
  PaymentMethodLabel,
} from "@/types/member";

const PRESET_VALUES = [20, 35, 50, 100];
const PAYMENT_METHODS: { label: PaymentMethodLabel; hint: string }[] = [
  { label: "PIX Mensal", hint: "Chave enviada pela secretaria" },
  { label: "Boleto Bancário", hint: "Envio mensal por WhatsApp/e-mail" },
  { label: "Débito Automático", hint: "Autorização junto ao banco" },
];

function formatPhoneMask(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 11);
  if (digits.length <= 2) return digits;
  if (digits.length <= 7) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

interface Adesao {
  fullName: string;
  monthlyAmount: number;
  paymentMethod: PaymentMethodLabel;
}

const linkAdesao = (a: Adesao) =>
  `https://wa.me/${APAE_WHATSAPP_NUMBER}?text=${encodeURIComponent(
    `Olá, APAE de Cerquilho! Meu nome é ${a.fullName} e acabei de confirmar minha adesão como Sócio Contribuinte no site.\n\nValor: R$ ${a.monthlyAmount},00 por mês\nForma de pagamento: ${a.paymentMethod}`,
  )}`;

const STEPS = [
  {
    title: "Você escolhe o valor",
    text: "A partir de R$ 20,00 mensais, sem fidelidade ou multa de cancelamento.",
  },
  {
    title: "A conversa segue no WhatsApp",
    text: "Ao confirmar, o WhatsApp da APAE abre com sua mensagem pronta. Nada é cobrado no site: a equipe combina o pagamento com você.",
  },
  {
    title: "Você contribui do seu jeito",
    text: "Por PIX, boleto ou débito automático.",
  },
  {
    title: "O lembrete chega por e-mail",
    text: "Informe seu e-mail na ficha para receber a confirmação e um lembrete a cada vencimento. Não encontrou? Veja a caixa de spam e marque a mensagem como “Não é spam”.",
  },
];

const inputClass =
  "mt-1.5 w-full rounded-lg border border-borda-campo bg-papel px-4 py-3 text-base text-tinta placeholder:text-suave";
const optionClass =
  "relative flex cursor-pointer flex-col rounded-lg border border-borda-campo bg-papel px-4 py-3 transition-colors hover:border-acao hover:bg-nevoa has-checked:border-acao has-checked:bg-acao has-checked:text-no-acao";
const primaryBtn =
  "rounded-lg bg-acao font-bold text-no-acao transition-colors hover:bg-acao-forte disabled:opacity-60";
const outlineBtn =
  "rounded-lg border border-current font-semibold transition-opacity hover:opacity-75";

export default function SocioApaePage() {
  const [summary, setSummary] = useState<MembershipSummary | null>(null);
  const [loading, setLoading] = useState(true);

  // Acessibilidade
  const [fontScale, setFontScale] = useState<number>(100);
  const [highContrast, setHighContrast] = useState<boolean>(false);

  // Formulário de Adesão
  const [fullName, setFullName] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [email, setEmail] = useState("");
  const [selectedPreset, setSelectedPreset] = useState<number | "custom">(20);
  const [customAmount, setCustomAmount] = useState("25");
  const [paymentMethod, setPaymentMethod] =
    useState<PaymentMethodLabel>("PIX Mensal");
  const [showPublicName, setShowPublicName] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [lastSubmitted, setLastSubmitted] = useState<Adesao | null>(null);

  // Painel Administrativo
  const adminDialog = useRef<HTMLDialogElement>(null);
  const [adminPasswordInput, setAdminPasswordInput] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [forgotPassword, setForgotPassword] = useState(false);
  const [adminEmail, setAdminEmail] = useState("");
  const [adminError, setAdminError] = useState("");
  const [goalInput, setGoalInput] = useState("100");
  const [adminNotice, setAdminNotice] = useState("");
  const [adminBusy, setAdminBusy] = useState(false);
  const [confirmando, setConfirmando] = useState<{
    acao: AcaoSocio;
    socio: AdminMemberItem;
  } | null>(null);

  const activeMonthlyAmount =
    selectedPreset === "custom" ? Number(customAmount) || 0 : selectedPreset;

  // Com sessão aberta, a resposta já traz os dados do painel.
  async function fetchSummary() {
    try {
      const res = await fetch("/api/members");
      if (!res.ok) return;
      const data: MembershipSummary = await res.json();
      setSummary(data);
      setGoalInput(String(data.memberGoal));
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchSummary();
  }, []);

  useEffect(() => {
    document.documentElement.style.fontSize = `${fontScale}%`;
  }, [fontScale]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");

    if (activeMonthlyAmount < 20) {
      setFormError("A contribuição mensal mínima é de R$ 20,00.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/members", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          whatsapp,
          email,
          monthlyAmount: activeMonthlyAmount,
          paymentMethod,
          showPublicName,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error || "Erro ao enviar adesão.");
        return;
      }

      const adesao: Adesao = {
        fullName: fullName.trim(),
        monthlyAmount: activeMonthlyAmount,
        paymentMethod,
      };
      setLastSubmitted(adesao);
      // Mesma aba: depois de esperar o servidor, o navegador bloqueia aba nova.
      window.location.assign(linkAdesao(adesao));

      if (summary?.adminMembers) {
        await fetchSummary();
      } else {
        setSummary(data);
      }

      setFullName("");
      setWhatsapp("");
      setEmail("");
      setSelectedPreset(20);
      setPaymentMethod("PIX Mensal");
      setShowPublicName(false);
    } catch {
      setFormError("Falha de conexão. Tente novamente.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAdminLogin(e: React.FormEvent) {
    e.preventDefault();
    setAdminError("");
    setAdminNotice("");
    setAdminBusy(true);
    try {
      const res = await fetch("/api/admin/sessao", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: adminEmail, senha: adminPasswordInput }),
      });
      if (!res.ok) {
        setAdminError((await res.json()).error);
        return;
      }
      await fetchSummary();
      adminDialog.current?.close();
      requestAnimationFrame(() =>
        document.getElementById("painel-titulo")?.scrollIntoView(),
      );
    } catch {
      setAdminError("Falha de conexão. Tente novamente.");
    } finally {
      setAdminBusy(false);
    }
  }

  async function handleForgotPassword(e: React.FormEvent) {
    e.preventDefault();
    setAdminError("");
    setAdminNotice("");
    setAdminBusy(true);
    try {
      const res = await fetch("/api/admin/senha", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: adminEmail }),
      });
      const data = await res.json();
      if (res.ok) setAdminNotice(data.notice);
      else setAdminError(data.error);
    } catch {
      setAdminError("Falha de conexão. Tente novamente.");
    } finally {
      setAdminBusy(false);
    }
  }

  async function handleLogout() {
    setAdminNotice("");
    try {
      const res = await fetch("/api/admin/sessao", { method: "DELETE" });
      if (!res.ok) throw new Error();
      await fetchSummary();
    } catch {
      setAdminNotice("Não foi possível sair. Tente novamente.");
    }
  }

  async function changeMembers(url: string, method: string, body?: object) {
    setAdminBusy(true);
    setAdminNotice("");
    try {
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: body && JSON.stringify(body),
      });
      const data = await res.json();
      if (res.status === 401) {
        await fetchSummary();
        setAdminError(data.error);
        adminDialog.current?.showModal();
        return;
      }
      if (res.ok) {
        setSummary((antes) => ({ ...data, colaborador: antes?.colaborador }));
      }
      setAdminNotice((res.ok ? data.notice : data.error) || "");
    } catch {
      setAdminNotice("Falha de conexão. Atualize a página antes de repetir.");
    } finally {
      setAdminBusy(false);
    }
  }

  const patchMember = (body: object) =>
    changeMembers("/api/members", "PATCH", body);

  async function handleDeleteMember(id: string) {
    if (!confirm("Deseja realmente remover este registro?")) return;
    await changeMembers(`/api/members?id=${encodeURIComponent(id)}`, "DELETE");
  }

  async function handleUpdateGoal(e: React.FormEvent) {
    e.preventDefault();
    await patchMember({ action: "updateGoal", memberGoal: Number(goalInput) });
  }

  const progressPercentage = summary
    ? Math.min(
        100,
        Math.round((summary.totalActiveMembers / summary.memberGoal) * 100),
      )
    : 0;

  const goal = summary?.memberGoal ?? 100;
  const flowers = Math.min(goal, 100);
  const openFlowers =
    goal <= 100 ? (summary?.totalActiveMembers ?? 0) : progressPercentage;
  const pendingMembers = summary
    ? summary.totalRegisteredMembers - summary.totalActiveMembers
    : 0;

  return (
    <div
      data-contraste={highContrast ? "alto" : undefined}
      className="min-h-screen bg-papel text-tinta"
    >
      <a
        href="#adesao"
        className="sr-only z-50 rounded-lg bg-sol px-4 py-3 font-bold text-no-sol focus:not-sr-only focus:absolute focus:left-4 focus:top-4"
      >
        Ir para a ficha de adesão
      </a>

      <div className="overflow-x-clip bg-ceu text-no-ceu">
        {/* Identificação e acessibilidade */}
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-3 px-5 py-4 sm:px-8">
          <p className="font-titulo text-xl font-bold">APAE de Cerquilho</p>
          <div
            role="group"
            aria-label="Acessibilidade"
            className="flex items-center gap-2 text-sm"
          >
            <button
              type="button"
              onClick={() => setFontScale((s) => Math.max(90, s - 10))}
              className={`h-11 w-11 ${outlineBtn}`}
              aria-label="Diminuir tamanho da fonte"
            >
              A−
            </button>
            <button
              type="button"
              onClick={() => setFontScale(100)}
              className={`h-11 w-11 ${outlineBtn}`}
              aria-label="Restaurar tamanho padrão da fonte"
            >
              A
            </button>
            <button
              type="button"
              onClick={() => setFontScale((s) => Math.min(130, s + 10))}
              className={`h-11 w-11 ${outlineBtn}`}
              aria-label="Aumentar tamanho da fonte"
            >
              A+
            </button>
            <button
              type="button"
              aria-pressed={highContrast}
              onClick={() => setHighContrast((c) => !c)}
              className={`h-11 px-3 ${outlineBtn}`}
            >
              Alto contraste
            </button>
          </div>
        </div>

        <header className="relative mx-auto max-w-6xl px-5 sm:px-8">
          <div className="relative z-10 pt-10 lg:w-[56%] lg:pb-44 lg:pt-24">
            <h1 className="text-[2.75rem] font-extrabold leading-[1.02] tracking-tight sm:text-6xl lg:text-7xl">
              Transforme R$&nbsp;20 por mês em acolhimento e inclusão.
            </h1>
            <p className="mt-6 max-w-[34rem] text-lg leading-relaxed sm:text-xl">
              Seja Sócio Contribuinte. Sua doação mensal mantém terapias,
              educação especializada e assistência gratuita para dezenas de
              famílias da nossa cidade.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-x-7 gap-y-4">
              <a
                href="#adesao"
                className="rounded-lg bg-sol px-7 py-4 text-lg font-bold text-no-sol transition-opacity hover:opacity-90"
              >
                Quero ser sócio
              </a>
              <a
                href="#como-funciona"
                className="py-2 text-lg font-semibold underline underline-offset-4 hover:no-underline"
              >
                Como funciona
              </a>
            </div>
          </div>
          <CenaMargaridas className="relative mx-auto -mb-3 mt-6 w-full max-w-md lg:absolute lg:-right-10 lg:bottom-0 lg:mb-0 lg:mt-0 lg:w-[50%] lg:max-w-none" />
        </header>
      </div>

      <main>
        {/* Meta: uma flor por sócio */}
        <section
          aria-labelledby="meta-titulo"
          className="relative z-10 border-t border-campo bg-campo text-no-campo [[data-contraste=alto]_&]:border-linha"
        >
          <div className="mx-auto max-w-6xl px-5 pb-6 pt-14 sm:px-8 sm:pt-20">
            <div className="grid items-end gap-6 lg:grid-cols-2">
              <h2
                id="meta-titulo"
                className="text-4xl font-extrabold leading-tight sm:text-5xl"
              >
                {goal <= 100
                  ? "Cada sócio ativo abre uma flor."
                  : "Cada 1% da meta abre uma flor."}
              </h2>
              <div className="lg:justify-self-end lg:text-right">
                <p className="text-xl">
                  <strong className="font-titulo text-5xl font-extrabold tabular-nums">
                    {summary ? summary.totalActiveMembers : "–"}
                  </strong>{" "}
                  de {goal} sócios ativos
                </p>
                <p className="mt-1" role="status">
                  {loading
                    ? "Carregando a meta…"
                    : !summary
                      ? "Não foi possível carregar a meta. Atualize a página."
                      : pendingMembers > 0
                        ? `Mais ${pendingMembers} ${pendingMembers === 1 ? "adesão aguarda" : "adesões aguardam"} confirmação da secretaria.`
                        : summary.totalActiveMembers === 0
                          ? "A primeira flor pode ser a sua."
                          : "Cada novo sócio traz previsibilidade para os atendimentos do mês."}
                </p>
              </div>
            </div>
            <div
              role="progressbar"
              aria-label="Meta de sócios ativos"
              aria-valuenow={progressPercentage}
              aria-valuemin={0}
              aria-valuemax={100}
              className="mt-10"
            >
              <Jardim total={flowers} abertas={openFlowers} />
            </div>
          </div>
        </section>

        {/* Destino dos recursos */}
        <section
          aria-labelledby="destino-titulo"
          className="bg-sol text-no-sol"
        >
          <div className="mx-auto grid max-w-6xl gap-8 px-5 py-16 sm:px-8 sm:py-24 lg:grid-cols-[1.4fr_1fr] lg:items-end">
            <h2
              id="destino-titulo"
              className="text-5xl font-extrabold leading-none tracking-tight sm:text-7xl"
            >
              100% revertido em Cerquilho
            </h2>
            <p className="text-xl leading-relaxed">
              Os recursos custeiam atendimentos clínicos, pedagógicos e a
              estrutura da unidade local.
            </p>
          </div>
        </section>

        {/* Como funciona + ficha */}
        <div className="mx-auto grid max-w-6xl gap-14 px-5 py-16 sm:px-8 sm:py-24 lg:grid-cols-[1fr_1.35fr] lg:gap-20">
          <section
            id="como-funciona"
            aria-labelledby="como-titulo"
            className="scroll-mt-8 self-start lg:sticky lg:top-10"
          >
            <h2
              id="como-titulo"
              className="text-4xl font-extrabold leading-tight text-titulo"
            >
              Como funciona na prática
            </h2>
            <ol className="mt-8 space-y-7">
              {STEPS.map((step) => (
                <li key={step.title}>
                  <h3 className="text-xl font-bold">{step.title}</h3>
                  <p className="mt-1 leading-relaxed text-suave">{step.text}</p>
                </li>
              ))}
            </ol>
          </section>

          <section
            id="adesao"
            aria-labelledby="adesao-titulo"
            className="scroll-mt-8"
          >
            <h2
              id="adesao-titulo"
              className="text-4xl font-extrabold leading-tight text-titulo"
            >
              Ficha de adesão
            </h2>

            <form onSubmit={handleSubmit} className="mt-8 space-y-10">
              <fieldset>
                <legend className="text-lg font-bold">
                  Valor da contribuição mensal
                </legend>
                <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-5">
                  {([...PRESET_VALUES, "custom"] as const).map((val) => (
                    <label
                      key={val}
                      className={`${optionClass} max-sm:last:col-span-2`}
                    >
                      <input
                        type="radio"
                        name="monthlyAmount"
                        className="sr-only"
                        checked={selectedPreset === val}
                        onChange={() =>
                          setSelectedPreset(val as number | "custom")
                        }
                      />
                      <span className="font-titulo text-xl font-bold">
                        {val === "custom" ? "Outro" : `R$\u00a0${val}`}
                      </span>
                      <span className="text-sm">
                        {val === "custom"
                          ? "valor livre"
                          : val === 20
                            ? "mínimo"
                            : "por mês"}
                      </span>
                    </label>
                  ))}
                </div>
                {selectedPreset === "custom" && (
                  <div className="mt-4">
                    <label htmlFor="customAmount" className="font-semibold">
                      Valor mensal em reais (mínimo R$&nbsp;20)
                    </label>
                    <input
                      id="customAmount"
                      name="customAmount"
                      type="number"
                      inputMode="numeric"
                      min={20}
                      step={1}
                      value={customAmount}
                      onChange={(e) => setCustomAmount(e.target.value)}
                      className={inputClass}
                      required
                    />
                  </div>
                )}
              </fieldset>

              <fieldset>
                <legend className="text-lg font-bold">
                  Forma de contribuição
                </legend>
                <div className="mt-3 grid gap-3 sm:grid-cols-3">
                  {PAYMENT_METHODS.map((item) => (
                    <label key={item.label} className={optionClass}>
                      <input
                        type="radio"
                        name="paymentMethod"
                        className="sr-only"
                        checked={paymentMethod === item.label}
                        onChange={() => setPaymentMethod(item.label)}
                      />
                      <span className="font-bold">{item.label}</span>
                      <span className="text-sm">{item.hint}</span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <fieldset className="space-y-5">
                <legend className="text-lg font-bold">
                  Seus dados para contato
                </legend>
                <div>
                  <label htmlFor="fullName" className="font-semibold">
                    Nome completo
                  </label>
                  <input
                    id="fullName"
                    name="fullName"
                    type="text"
                    autoComplete="name"
                    required
                    minLength={3}
                    placeholder="Ex.: Maria Aparecida Silva"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="whatsapp" className="font-semibold">
                      WhatsApp com DDD
                    </label>
                    <input
                      id="whatsapp"
                      name="whatsapp"
                      type="tel"
                      autoComplete="tel-national"
                      required
                      placeholder="(15) 99999-9999"
                      value={whatsapp}
                      onChange={(e) =>
                        setWhatsapp(formatPhoneMask(e.target.value))
                      }
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label htmlFor="email" className="font-semibold">
                      E-mail
                    </label>
                    <input
                      id="email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      required
                      spellCheck={false}
                      placeholder="voce@exemplo.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      aria-describedby="email-dica"
                      className={inputClass}
                    />
                    <p id="email-dica" className="mt-1.5 text-sm text-suave">
                      Para a confirmação e os lembretes do seu plano.
                    </p>
                  </div>
                </div>
                <label className="flex cursor-pointer items-start gap-3 leading-relaxed">
                  <input
                    type="checkbox"
                    name="showPublicName"
                    checked={showPublicName}
                    onChange={(e) => setShowPublicName(e.target.checked)}
                    className="mt-1 h-5 w-5 shrink-0 accent-acao"
                  />
                  <span>
                    Quero aparecer no mural com meu primeiro nome e a inicial do
                    sobrenome. Se deixar desmarcada, você aparece como Apoiador
                    Anônimo. Telefone,{" "}
                    <span className="whitespace-nowrap">e-mail</span> e valor
                    ficam em sigilo, conforme a LGPD.
                  </span>
                </label>
                <button
                  type="button"
                  popoverTarget="privacidade"
                  className="text-sm text-suave underline underline-offset-4 hover:no-underline"
                >
                  Como cuidamos dos seus dados
                </button>
              </fieldset>

              <div>
                {formError && (
                  <p
                    role="alert"
                    className="mb-4 rounded-lg border-2 border-perigo p-4 font-semibold text-perigo"
                  >
                    {formError}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={submitting}
                  className={`w-full px-6 py-4 text-lg ${primaryBtn}`}
                >
                  {submitting
                    ? "Registrando sua adesão…"
                    : `Confirmar adesão de R$\u00a0${activeMonthlyAmount}/mês`}
                </button>
                <p className="mt-2 text-center text-sm text-suave">
                  O WhatsApp da APAE abre em seguida, com a mensagem pronta.
                </p>
                <div role="status">
                  {lastSubmitted && (
                    <div className="mt-6 rounded-lg border border-linha bg-campo p-6 text-no-campo">
                      <p className="break-words font-titulo text-2xl font-bold">
                        Adesão registrada, {lastSubmitted.fullName}!
                      </p>
                      <p className="mt-2">
                        R${" "}
                        {lastSubmitted.monthlyAmount
                          .toFixed(2)
                          .replace(".", ",")}
                        /mês por {lastSubmitted.paymentMethod}. Se o WhatsApp
                        não abriu, toque no botão abaixo.
                      </p>
                      <a
                        href={linkAdesao(lastSubmitted)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-5 inline-block rounded-lg bg-sol px-5 py-3 font-bold text-no-sol transition-opacity hover:opacity-90"
                      >
                        Abrir o WhatsApp da APAE
                      </a>
                    </div>
                  )}
                </div>
              </div>
            </form>
          </section>
        </div>

        {/* Mural */}
        <section
          aria-labelledby="mural-titulo"
          className="border-t border-linha bg-nevoa"
        >
          <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-20">
            <h2
              id="mural-titulo"
              className="text-4xl font-extrabold leading-tight text-titulo"
            >
              Comunidade de apoiadores
            </h2>
            {loading ? (
              <p className="mt-5 text-lg text-suave">Carregando lista…</p>
            ) : !summary ? (
              <p className="mt-5 text-lg text-suave">
                Não foi possível carregar o mural. Atualize a página.
              </p>
            ) : summary.publicMembers.length === 0 ? (
              <p className="mt-5 text-lg text-suave">
                Ainda não há adesões registradas. Seja o primeiro apoiador!
              </p>
            ) : (
              <ul className="mt-8 grid max-h-[32rem] gap-x-10 overflow-y-auto sm:grid-cols-2 lg:grid-cols-3">
                {summary.publicMembers.map((member) => (
                  <li
                    key={member.id}
                    className="min-w-0 border-b border-linha py-4"
                  >
                    <p className="truncate font-titulo text-xl font-bold">
                      {member.displayName}
                    </p>
                    <p className="text-sm text-suave">
                      Adesão em{" "}
                      {new Date(member.createdAt).toLocaleDateString("pt-BR")}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {/* Painel Administrativo (Secretaria APAE) */}
        {summary?.adminMembers && (
          <section
            aria-labelledby="painel-titulo"
            className="border-t border-linha"
          >
            <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8">
              <div className="flex flex-wrap items-end justify-between gap-6">
                <div>
                  <h2
                    id="painel-titulo"
                    className="text-3xl font-extrabold text-titulo"
                  >
                    Painel da Secretaria
                  </h2>
                  <p className="mt-1">
                    Receita mensal ativa estimada:{" "}
                    <strong>
                      R${" "}
                      {(summary.estimatedMonthlyRevenue ?? 0)
                        .toFixed(2)
                        .replace(".", ",")}
                      /mês
                    </strong>
                  </p>
                  {summary.colaborador && (
                    <p className="mt-1 text-sm text-suave">
                      Você entrou como{" "}
                      <strong>{summary.colaborador.nome}</strong>, ID{" "}
                      {summary.colaborador.numero}
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap items-end gap-3">
                  <form
                    onSubmit={handleUpdateGoal}
                    className="flex items-end gap-2"
                  >
                    <div className="w-28">
                      <label
                        htmlFor="goalInput"
                        className="text-sm font-semibold"
                      >
                        Meta de sócios
                      </label>
                      <input
                        id="goalInput"
                        type="number"
                        min={1}
                        value={goalInput}
                        onChange={(e) => setGoalInput(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                    <button type="submit" className={`px-4 py-3 ${primaryBtn}`}>
                      Salvar meta
                    </button>
                  </form>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className={`px-4 py-3 ${outlineBtn}`}
                  >
                    Sair do painel
                  </button>
                </div>
              </div>

              <p role="status" className="mt-6 font-semibold empty:hidden">
                {adminNotice}
              </p>

              <div className="mt-8 overflow-x-auto">
                {summary.adminMembers.length === 0 ? (
                  <p className="py-4 text-suave">
                    Nenhum cadastro registrado ainda.
                  </p>
                ) : (
                  <table className="w-full min-w-[60rem] text-left">
                    <thead>
                      <tr className="border-b-2 border-linha text-sm text-suave">
                        <th className="py-3 pr-4">Nome completo</th>
                        <th className="py-3 pr-4">WhatsApp</th>
                        <th className="py-3 pr-4">Valor e forma</th>
                        <th className="py-3 pr-4">Status</th>
                        <th className="py-3 pr-4">Vencimento</th>
                        <th className="py-3 text-right">Ações</th>
                      </tr>
                    </thead>
                    <tbody>
                      {summary.adminMembers.map((m: AdminMemberItem) => {
                        const cleanWa = m.whatsapp.replace(/\D/g, "");
                        const waLink = `https://wa.me/55${cleanWa}?text=${encodeURIComponent(
                          `Olá, ${m.fullName}! Aqui é da secretaria da APAE de Cerquilho. ${
                            m.prazoFinal
                              ? `Seu plano de Sócio Contribuinte (R$ ${m.monthlyAmount},00/mês) venceu em ${formatarDia(m.vencimento!)}. Vamos renovar?`
                              : `Recebemos seu cadastro como Sócio Contribuinte (R$ ${m.monthlyAmount},00/mês via ${m.paymentMethod}) e gostaríamos de finalizar sua ativação.`
                          }`,
                        )}`;

                        return (
                          <tr key={m.id} className="border-b border-linha">
                            <td className="py-4 pr-4">
                              <div className="font-semibold">{m.fullName}</div>
                              {m.email && (
                                <div className="text-sm text-suave">
                                  {m.email}
                                </div>
                              )}
                            </td>
                            <td className="whitespace-nowrap py-4 pr-4">
                              <a
                                href={waLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="font-semibold underline"
                              >
                                {m.whatsapp}
                              </a>
                            </td>
                            <td className="py-4 pr-4">
                              <strong>R$&nbsp;{m.monthlyAmount}/mês</strong>
                              <div className="text-sm text-suave">
                                {m.paymentMethod}
                              </div>
                            </td>
                            <td className="py-4 pr-4">
                              {m.status}
                              {m.ultimaAlteracao && (
                                <div className="text-sm text-suave">
                                  {m.ultimaAlteracao.nome} (ID{" "}
                                  {m.ultimaAlteracao.colaborador}){" "}
                                  {m.ultimaAlteracao.acao
                                    .split(":")[0]
                                    .toLowerCase()}{" "}
                                  em{" "}
                                  {new Date(
                                    m.ultimaAlteracao.criadoEm,
                                  ).toLocaleDateString("pt-BR", {
                                    timeZone: "America/Sao_Paulo",
                                  })}
                                </div>
                              )}
                            </td>
                            <td className="py-4 pr-4">
                              {m.vencimento ? formatarDia(m.vencimento) : "–"}
                              {m.prazoFinal && (
                                <div className="text-sm font-semibold text-perigo">
                                  {m.status === "Plano Encerrado"
                                    ? `Prazo acabou em ${formatarDia(m.prazoFinal)}`
                                    : `Renovar até ${formatarDia(m.prazoFinal)}`}
                                </div>
                              )}
                            </td>
                            <td className="space-x-2 whitespace-nowrap py-4 text-right text-sm">
                              {m.status === "Contribuinte Ativo" && (
                                <button
                                  type="button"
                                  disabled={adminBusy}
                                  onClick={() =>
                                    setConfirmando({ acao: "renew", socio: m })
                                  }
                                  className={`px-3 py-2 ${primaryBtn}`}
                                >
                                  Renovar
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={adminBusy}
                                onClick={() =>
                                  setConfirmando({
                                    acao:
                                      m.status === "Contribuinte Ativo"
                                        ? "deactivate"
                                        : "activate",
                                    socio: m,
                                  })
                                }
                                className={`px-3 py-2 ${m.status === "Contribuinte Ativo" ? outlineBtn : primaryBtn}`}
                              >
                                {m.status === "Contribuinte Ativo"
                                  ? "Voltar para pendente"
                                  : m.status === "Plano Encerrado"
                                    ? "Reativar sócio"
                                    : "Ativar sócio"}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteMember(m.id)}
                                className={`px-3 py-2 text-perigo ${outlineBtn}`}
                              >
                                Excluir
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
              {summary.colaborador?.admin && (
                <PainelAcessos
                  sociosAtivos={summary.totalActiveMembers}
                  versao={summary.adminMembers}
                />
              )}
            </div>
          </section>
        )}
      </main>

      {/* Rodapé Institucional e Créditos do Projeto de Extensão */}
      <footer className="border-t border-linha bg-ceu text-no-ceu">
        <div className="mx-auto max-w-6xl px-5 py-14 sm:px-8">
          <div className="grid gap-10 lg:grid-cols-[1.4fr_1fr_auto]">
            <div>
              <p className="font-titulo text-3xl font-bold">
                APAE de Cerquilho
              </p>
              <p className="mt-2">
                Associação de Pais e Amigos dos Excepcionais
              </p>
              <p className="mt-1">CNPJ: 53.845.528/0001-28</p>
            </div>
            <address className="space-y-1 not-italic">
              <p>Av. Brasil, 670 – Centro, Cerquilho – SP</p>
              <p>
                WhatsApp:{" "}
                <a
                  href={`https://wa.me/${APAE_WHATSAPP_NUMBER}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline underline-offset-4 hover:no-underline"
                >
                  (15) 99637-9606
                </a>
              </p>
              <p>
                <a
                  href="mailto:administrativo@apaecerquilho.org.br"
                  className="break-words underline underline-offset-4 hover:no-underline"
                >
                  administrativo@apaecerquilho.org.br
                </a>
              </p>
            </address>
            {!summary?.adminMembers && (
              <button
                type="button"
                onClick={() => adminDialog.current?.showModal()}
                className={`justify-self-start self-start px-4 py-3 ${outlineBtn}`}
              >
                Área da Secretaria
              </button>
            )}
          </div>
          <p className="mt-12 text-sm">
            Projeto de Extensão Universitária, curso de Sistemas de Informação
            (Anhanguera). Desenvolvido por{" "}
            <a
              href="https://portfolio-fabio-tau.vercel.app"
              target="_blank"
              rel="noopener noreferrer"
              className="font-bold underline underline-offset-4 hover:no-underline"
            >
              Fabio Echenique Gomes
            </a>
            .
          </p>
          <button
            type="button"
            popoverTarget="privacidade"
            className="mt-3 text-sm underline underline-offset-4 hover:no-underline"
          >
            Privacidade e LGPD
          </button>
        </div>
      </footer>

      <div
        id="privacidade"
        popover="auto"
        role="dialog"
        aria-labelledby="privacidade-titulo"
        className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md overflow-y-auto overscroll-contain rounded-3xl border border-linha bg-papel p-7 text-tinta shadow-xl"
      >
        <h2
          id="privacidade-titulo"
          className="text-2xl font-extrabold text-titulo"
        >
          Seus dados e a LGPD
        </h2>
        <div className="mt-3 space-y-3 leading-relaxed">
          <p>
            A <strong>APAE de Cerquilho</strong> é a responsável pelos dados
            deste cadastro e pelas doações, que ela recebe diretamente.
          </p>
          <p>
            Guardamos nome, WhatsApp, e-mail, valor e forma de pagamento para
            combinar sua contribuição, enviar avisos do plano e falar com você
            sobre a renovação.
          </p>
          <p>
            Só pessoas autorizadas veem esses dados. O site usa serviços de
            hospedagem e de e-mail para funcionar, e seus dados não são
            vendidos.
          </p>
          <p>
            Eles ficam guardados até você pedir a exclusão, salvo o que a lei
            mandar manter. Para ver, corrigir ou apagar seus dados, ou sair do
            mural, escreva para{" "}
            <a
              href={`mailto:${APAE_EMAIL}`}
              className="break-words font-semibold underline underline-offset-4 hover:no-underline"
            >
              {APAE_EMAIL}
            </a>
            .
          </p>
        </div>
        <button
          type="button"
          popoverTarget="privacidade"
          popoverTargetAction="hide"
          className={`mt-6 w-full px-5 py-3 ${primaryBtn}`}
        >
          Entendi
        </button>
      </div>

      {/* Login Administrativo */}
      {confirmando && (
        <ConfirmacaoSocio
          {...confirmando}
          quem={summary?.colaborador}
          onClose={() => setConfirmando(null)}
          onConfirm={() =>
            patchMember({
              action: confirmando.acao,
              id: confirmando.socio.id,
              vencimento: confirmando.socio.vencimento,
              confirmado: true,
            })
          }
        />
      )}

      <dialog
        ref={adminDialog}
        aria-labelledby="login-titulo"
        onClose={() => {
          setAdminError("");
          setAdminNotice("");
          setAdminPasswordInput("");
          setShowPassword(false);
          setForgotPassword(false);
        }}
        className="m-auto w-[calc(100%-2rem)] max-w-sm overscroll-contain rounded-lg border border-linha bg-papel p-7 text-tinta backdrop:bg-black/60"
      >
        <h2 id="login-titulo" className="text-2xl font-bold text-titulo">
          {forgotPassword ? "Recuperar a senha" : "Acesso da Secretaria"}
        </h2>
        {forgotPassword ? (
          <form onSubmit={handleForgotPassword} className="mt-5">
            <label htmlFor="adminEmail" className="font-semibold">
              Seu e-mail de acesso
            </label>
            <input
              id="adminEmail"
              type="email"
              autoComplete="email"
              autoFocus
              required
              value={adminEmail}
              onChange={(e) => setAdminEmail(e.target.value)}
              className={inputClass}
            />
            {adminError && (
              <p role="alert" className="mt-3 font-semibold text-perigo">
                {adminError}
              </p>
            )}
            <p role="status" className="mt-3 font-semibold empty:hidden">
              {adminNotice}
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  setForgotPassword(false);
                  setAdminError("");
                  setAdminNotice("");
                }}
                className={`px-4 py-3 ${outlineBtn}`}
              >
                Voltar
              </button>
              <button
                type="submit"
                disabled={adminBusy}
                className={`px-5 py-3 ${primaryBtn}`}
              >
                Enviar link
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleAdminLogin} className="mt-5">
            <label htmlFor="loginEmail" className="font-semibold">
              E-mail
            </label>
            <input
              id="loginEmail"
              type="email"
              autoComplete="username"
              required
              value={adminEmail}
              onChange={(e) => setAdminEmail(e.target.value)}
              className={inputClass}
            />
            <label htmlFor="adminPassword" className="mt-4 block font-semibold">
              Senha
            </label>
            <input
              id="adminPassword"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              required
              value={adminPasswordInput}
              onChange={(e) => setAdminPasswordInput(e.target.value)}
              className={inputClass}
            />
            <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={showPassword}
                  onChange={(e) => setShowPassword(e.target.checked)}
                  className="size-5 accent-acao"
                />
                Mostrar senha
              </label>
              <button
                type="button"
                onClick={() => {
                  setForgotPassword(true);
                  setAdminError("");
                }}
                className="py-1 font-semibold underline underline-offset-4 hover:no-underline disabled:opacity-60"
              >
                Esqueci a senha ou é meu primeiro acesso
              </button>
            </div>
            {adminError && (
              <p role="alert" className="mt-3 font-semibold text-perigo">
                {adminError}
              </p>
            )}
            <p role="status" className="mt-3 font-semibold empty:hidden">
              {adminNotice}
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => adminDialog.current?.close()}
                className={`px-4 py-3 ${outlineBtn}`}
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={adminBusy}
                className={`px-5 py-3 ${primaryBtn}`}
              >
                Entrar
              </button>
            </div>
          </form>
        )}
      </dialog>
    </div>
  );
}
