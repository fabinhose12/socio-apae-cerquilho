"use client";

import React, { useEffect, useState } from "react";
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
  { label: "Carnê na APAE", hint: "Retirada ou pagamento na sede" },
];

const APAE_WHATSAPP_NUMBER = "5515996379606";

function formatPhoneMask(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 11);
  if (digits.length <= 2) return digits;
  if (digits.length <= 7) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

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
  const [showPublicName, setShowPublicName] = useState(true);

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [lastSubmitted, setLastSubmitted] = useState<{
    fullName: string;
    monthlyAmount: number;
    paymentMethod: PaymentMethodLabel;
  } | null>(null);

  // Painel Administrativo
  const [showAdminModal, setShowAdminModal] = useState(false);
  const [adminPasswordInput, setAdminPasswordInput] = useState("");
  const [adminPassword, setAdminPassword] = useState("");
  const [adminError, setAdminError] = useState("");
  const [goalInput, setGoalInput] = useState("100");

  const activeMonthlyAmount =
    selectedPreset === "custom" ? Number(customAmount) || 0 : selectedPreset;

  async function fetchSummary(pass?: string) {
    try {
      const isAdmin = Boolean(pass);
      const url = isAdmin ? "/api/members?admin=true" : "/api/members";
      const res = await fetch(url, {
        headers: isAdmin ? { "x-admin-password": pass! } : {},
      });

      if (!res.ok) {
        if (isAdmin) {
          setAdminError("Senha administrativa incorreta.");
          setAdminPassword("");
        }
        return false;
      }

      const data: MembershipSummary = await res.json();
      setSummary(data);
      setGoalInput(String(data.memberGoal));
      return true;
    } catch (err) {
      console.error(err);
      return false;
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

      setLastSubmitted({
        fullName: fullName.trim(),
        monthlyAmount: activeMonthlyAmount,
        paymentMethod,
      });

      if (adminPassword) {
        await fetchSummary(adminPassword);
      } else {
        setSummary(data);
      }

      setFullName("");
      setWhatsapp("");
      setEmail("");
      setSelectedPreset(20);
      setPaymentMethod("PIX Mensal");
      setShowPublicName(true);
    } catch {
      setFormError("Falha de conexão. Tente novamente.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAdminLogin(e: React.FormEvent) {
    e.preventDefault();
    setAdminError("");
    const ok = await fetchSummary(adminPasswordInput);
    if (ok) {
      setAdminPassword(adminPasswordInput);
      setShowAdminModal(false);
      setAdminPasswordInput("");
    }
  }

  async function handleToggleStatus(id: string) {
    const res = await fetch("/api/members", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        "x-admin-password": adminPassword,
      },
      body: JSON.stringify({ action: "toggleStatus", id }),
    });
    if (res.ok) {
      const data = await res.json();
      setSummary(data);
    }
  }

  async function handleDeleteMember(id: string) {
    if (!confirm("Deseja realmente remover este registro?")) return;
    const res = await fetch(`/api/members?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
      headers: { "x-admin-password": adminPassword },
    });
    if (res.ok) {
      const data = await res.json();
      setSummary(data);
    }
  }

  async function handleUpdateGoal(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/members", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        "x-admin-password": adminPassword,
      },
      body: JSON.stringify({
        action: "updateGoal",
        memberGoal: Number(goalInput),
      }),
    });
    if (res.ok) {
      const data = await res.json();
      setSummary(data);
    }
  }

  const progressPercentage = summary
    ? Math.min(
        100,
        Math.round((summary.totalActiveMembers / summary.memberGoal) * 100),
      )
    : 0;

  const baseTheme = highContrast
    ? "bg-black text-yellow-300"
    : "bg-[#FAF9F6] text-stone-800";

  const cardTheme = highContrast
    ? "bg-neutral-950 border-2 border-yellow-400 text-yellow-300"
    : "bg-white border border-stone-200/90 text-stone-800 shadow-[0_4px_20px_-4px_rgba(28,25,23,0.06)]";

  const inputTheme = highContrast
    ? "bg-black border-2 border-yellow-400 text-yellow-200 placeholder-yellow-600 focus:outline-none focus:ring-2 focus:ring-yellow-300"
    : "bg-stone-50/70 border border-stone-300 text-stone-900 placeholder-stone-400 focus:bg-white focus:border-blue-800 focus:outline-none focus:ring-2 focus:ring-blue-800/15";

  const primaryBtn = highContrast
    ? "bg-yellow-400 text-black font-bold hover:bg-yellow-300"
    : "bg-[#1E3A8A] text-white font-semibold hover:bg-[#172554] shadow-sm";

  return (
    <div className={`min-h-screen transition-colors ${baseTheme}`}>
      {/* Barra Superior de Acessibilidade */}
      <div
        className={`border-b px-4 py-2 text-xs ${
          highContrast
            ? "border-yellow-400 bg-neutral-950"
            : "border-stone-200/80 bg-white/90 backdrop-blur-sm text-stone-600"
        }`}
      >
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-medium">
            <span
              className={`inline-block h-2 w-2 rounded-full ${
                highContrast ? "bg-yellow-400" : "bg-amber-500"
              }`}
            />
            <span>APAE de Cerquilho • Programa Sócio Contribuinte</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 hidden sm:inline">Acessibilidade:</span>
            <button
              type="button"
              onClick={() => setFontScale((s) => Math.max(90, s - 10))}
              className={`rounded-md px-2 py-1 font-semibold transition ${
                highContrast
                  ? "border border-yellow-400 text-yellow-300"
                  : "bg-stone-100 text-stone-700 hover:bg-stone-200"
              }`}
              aria-label="Diminuir tamanho da fonte"
            >
              A-
            </button>
            <button
              type="button"
              onClick={() => setFontScale(100)}
              className={`rounded-md px-2 py-1 font-semibold transition ${
                highContrast
                  ? "border border-yellow-400 text-yellow-300"
                  : "bg-stone-100 text-stone-700 hover:bg-stone-200"
              }`}
              aria-label="Restaurar tamanho padrão da fonte"
            >
              A
            </button>
            <button
              type="button"
              onClick={() => setFontScale((s) => Math.min(130, s + 10))}
              className={`rounded-md px-2 py-1 font-semibold transition ${
                highContrast
                  ? "border border-yellow-400 text-yellow-300"
                  : "bg-stone-100 text-stone-700 hover:bg-stone-200"
              }`}
              aria-label="Aumentar tamanho da fonte"
            >
              A+
            </button>
            <button
              type="button"
              onClick={() => setHighContrast((c) => !c)}
              className={`ml-1 rounded-md px-2.5 py-1 font-semibold transition ${
                highContrast
                  ? "bg-yellow-400 text-black"
                  : "bg-stone-800 text-stone-100 hover:bg-stone-700"
              }`}
            >
              {highContrast ? "Contraste Normal" : "Alto Contraste"}
            </button>
          </div>
        </div>
      </div>

      {/* Hero Institucional */}
      <header
        className={`relative overflow-hidden border-b px-4 py-12 sm:py-14 ${
          highContrast
            ? "border-yellow-400 bg-black"
            : "border-stone-200 bg-gradient-to-b from-[#EFF6FF] via-[#F8FAFC] to-[#FAF9F6]"
        }`}
      >
        <div className="mx-auto grid max-w-5xl items-center gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div
              className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1 text-xs font-semibold ${
                highContrast
                  ? "border border-yellow-400 text-yellow-300"
                  : "bg-amber-100/80 text-amber-900 border border-amber-200"
              }`}
            >
              <svg
                className="h-3.5 w-3.5"
                fill="currentColor"
                viewBox="0 0 20 20"
                aria-hidden="true"
              >
                <path d="M3.172 5.172a4 4 0 015.656 0L10 6.343l1.172-1.171a4 4 0 115.656 5.656L10 17.657l-6.828-6.829a4 4 0 010-5.656z" />
              </svg>
              <span>Apoio Contínuo • Cerquilho/SP</span>
            </div>

            <h1
              className={`mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl lg:leading-[1.15] ${
                highContrast ? "text-yellow-300" : "text-[#1E3A8A]"
              }`}
            >
              Transforme R$ 20 por mês em acolhimento e inclusão.
            </h1>

            <p
              className={`mt-4 text-base leading-relaxed sm:text-lg ${
                highContrast ? "text-yellow-200" : "text-stone-600"
              }`}
            >
              Torne-se um{" "}
              <strong>Sócio Contribuinte da APAE de Cerquilho</strong>. Sua
              doação mensal mantém terapias, educação especializada e
              assistência gratuita para dezenas de famílias da nossa cidade.
            </p>
          </div>

          {/* Card de Progresso no Hero */}
          <div className={`rounded-2xl p-6 lg:col-span-5 ${cardTheme}`}>
            <div className="flex items-center justify-between">
              <span
                className={`text-xs font-bold uppercase tracking-wider ${
                  highContrast ? "text-yellow-300" : "text-emerald-700"
                }`}
              >
                Meta da Comunidade
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                  highContrast
                    ? "bg-yellow-400 text-black"
                    : "bg-emerald-50 text-emerald-800 border border-emerald-200"
                }`}
              >
                {progressPercentage}% concluído
              </span>
            </div>

            <div className="mt-4 flex items-baseline gap-2">
              <span
                className={`text-4xl font-extrabold ${
                  highContrast ? "text-yellow-300" : "text-[#1E3A8A]"
                }`}
              >
                {loading ? "—" : (summary?.totalActiveMembers ?? 0)}
              </span>
              <span
                className={`text-sm font-medium ${
                  highContrast ? "text-yellow-200" : "text-stone-500"
                }`}
              >
                de {summary?.memberGoal ?? 100} sócios ativos
              </span>
            </div>

            <div
              className={`mt-4 h-3 w-full overflow-hidden rounded-full ${
                highContrast
                  ? "border border-yellow-400 bg-black"
                  : "bg-stone-100"
              }`}
              role="progressbar"
              aria-valuenow={progressPercentage}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  highContrast
                    ? "bg-yellow-400"
                    : "bg-gradient-to-r from-[#1E3A8A] to-emerald-600"
                }`}
                style={{ width: `${progressPercentage}%` }}
              />
            </div>

            {summary &&
            summary.totalRegisteredMembers > summary.totalActiveMembers ? (
              <p
                className={`mt-3 text-xs ${
                  highContrast ? "text-yellow-200" : "text-stone-500"
                }`}
              >
                +{" "}
                <strong>
                  {summary.totalRegisteredMembers - summary.totalActiveMembers}
                </strong>{" "}
                adesão(ões) aguardando confirmação da secretaria.
              </p>
            ) : (
              <p
                className={`mt-3 text-xs ${
                  highContrast ? "text-yellow-200" : "text-stone-500"
                }`}
              >
                Cada novo sócio garante previsibilidade para os atendimentos do
                mês.
              </p>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-8 px-4 py-10">
        <div className="grid gap-8 lg:grid-cols-12">
          {/* Coluna Esquerda: Formulário de Adesão */}
          <section
            className={`rounded-2xl p-6 sm:p-8 lg:col-span-7 ${cardTheme}`}
          >
            <div className="border-b border-stone-200/80 pb-4">
              <h2
                className={`text-xl font-bold ${
                  highContrast ? "text-yellow-300" : "text-[#1E3A8A]"
                }`}
              >
                Ficha de Adesão • Sócio Contribuinte
              </h2>
              <p
                className={`mt-1 text-sm ${
                  highContrast ? "text-yellow-200" : "text-stone-500"
                }`}
              >
                Sem cobrança automática aqui: nossa secretaria entra em contato
                pelo WhatsApp para efetivar do jeito que você preferir.
              </p>
            </div>

            {lastSubmitted && (
              <div
                className={`mt-5 rounded-2xl p-5 ${
                  highContrast
                    ? "border-2 border-yellow-400 bg-neutral-900"
                    : "border border-emerald-200 bg-emerald-50/80 text-emerald-950"
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
                      highContrast
                        ? "bg-yellow-400 text-black"
                        : "bg-emerald-600 text-white"
                    }`}
                  >
                    ✓
                  </div>
                  <div>
                    <p className="font-bold">
                      Adesão registrada com sucesso, {lastSubmitted.fullName}!
                    </p>
                    <p className="mt-1 text-sm opacity-90">
                      Valor escolhido:{" "}
                      <strong>
                        R${" "}
                        {lastSubmitted.monthlyAmount
                          .toFixed(2)
                          .replace(".", ",")}
                        /mês
                      </strong>{" "}
                      • <strong>{lastSubmitted.paymentMethod}</strong>.
                    </p>
                    <a
                      href={`https://wa.me/${APAE_WHATSAPP_NUMBER}?text=${encodeURIComponent(
                        `Olá, APAE de Cerquilho! Meu nome é ${lastSubmitted.fullName} e acabei de preencher minha adesão como Sócio Contribuinte no site (R$ ${lastSubmitted.monthlyAmount},00/mês via ${lastSubmitted.paymentMethod}).`,
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`mt-3.5 inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition ${
                        highContrast
                          ? "bg-yellow-400 text-black"
                          : "bg-emerald-700 text-white hover:bg-emerald-800 shadow-sm"
                      }`}
                    >
                      Confirmar agora no WhatsApp da APAE
                    </a>
                  </div>
                </div>
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-5">
              {/* Seleção de Valor */}
              <div>
                <label className="block text-sm font-semibold">
                  1. Escolha o valor da sua contribuição mensal *
                </label>
                <div className="mt-2.5 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
                  {PRESET_VALUES.map((val) => {
                    const active = selectedPreset === val;
                    return (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setSelectedPreset(val)}
                        className={`relative rounded-xl border px-3 py-3 text-center transition ${
                          active
                            ? highContrast
                              ? "border-yellow-400 bg-yellow-400 text-black font-extrabold"
                              : "border-[#1E3A8A] bg-[#EFF6FF] text-[#1E3A8A] font-extrabold ring-2 ring-[#1E3A8A]/20"
                            : highContrast
                              ? "border-yellow-400 bg-black text-yellow-300"
                              : "border-stone-200 bg-stone-50/60 text-stone-700 hover:border-stone-300 hover:bg-white"
                        }`}
                      >
                        <span className="block text-base font-bold">
                          R$ {val}
                        </span>
                        <span className="mt-0.5 block text-[11px] opacity-80">
                          {val === 20 ? "Mínimo" : "/mês"}
                        </span>
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => setSelectedPreset("custom")}
                    className={`rounded-xl border px-3 py-3 text-center transition ${
                      selectedPreset === "custom"
                        ? highContrast
                          ? "border-yellow-400 bg-yellow-400 text-black font-extrabold"
                          : "border-[#1E3A8A] bg-[#EFF6FF] text-[#1E3A8A] font-extrabold ring-2 ring-[#1E3A8A]/20"
                        : highContrast
                          ? "border-yellow-400 bg-black text-yellow-300"
                          : "border-stone-200 bg-stone-50/60 text-stone-700 hover:border-stone-300 hover:bg-white"
                    }`}
                  >
                    <span className="block text-sm font-bold">Outro</span>
                    <span className="mt-0.5 block text-[11px] opacity-80">
                      Livre
                    </span>
                  </button>
                </div>

                {selectedPreset === "custom" && (
                  <div className="mt-3">
                    <label
                      htmlFor="customAmount"
                      className="block text-xs font-medium"
                    >
                      Informe o valor mensal desejado em R$ (mínimo R$ 20):
                    </label>
                    <input
                      id="customAmount"
                      type="number"
                      min={20}
                      step={1}
                      value={customAmount}
                      onChange={(e) => setCustomAmount(e.target.value)}
                      className={`mt-1.5 w-full rounded-xl px-3.5 py-2.5 text-sm ${inputTheme}`}
                      required
                    />
                  </div>
                )}
              </div>

              {/* Forma de Contribuição */}
              <div>
                <label className="block text-sm font-semibold">
                  2. Como prefere contribuir mensalmente? *
                </label>
                <div className="mt-2.5 grid gap-2.5 sm:grid-cols-2">
                  {PAYMENT_METHODS.map((item) => {
                    const active = paymentMethod === item.label;
                    return (
                      <button
                        key={item.label}
                        type="button"
                        onClick={() => setPaymentMethod(item.label)}
                        className={`rounded-xl border p-3 text-left transition ${
                          active
                            ? highContrast
                              ? "border-yellow-400 bg-yellow-400 text-black"
                              : "border-[#1E3A8A] bg-[#EFF6FF] text-[#1E3A8A] ring-2 ring-[#1E3A8A]/20"
                            : highContrast
                              ? "border-yellow-400 bg-black text-yellow-300"
                              : "border-stone-200 bg-stone-50/60 text-stone-700 hover:border-stone-300 hover:bg-white"
                        }`}
                      >
                        <div className="text-sm font-bold">{item.label}</div>
                        <div className="mt-0.5 text-xs opacity-75">
                          {item.hint}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Dados do Apoiador */}
              <div className="space-y-4 pt-1">
                <label className="block text-sm font-semibold">
                  3. Seus dados para contato da secretaria *
                </label>

                <div>
                  <label
                    htmlFor="fullName"
                    className="block text-xs font-medium opacity-80"
                  >
                    Nome Completo *
                  </label>
                  <input
                    id="fullName"
                    type="text"
                    required
                    placeholder="Ex: Maria Aparecida Silva"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className={`mt-1 w-full rounded-xl px-3.5 py-2.5 text-sm ${inputTheme}`}
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="whatsapp"
                      className="block text-xs font-medium opacity-80"
                    >
                      WhatsApp com DDD *
                    </label>
                    <input
                      id="whatsapp"
                      type="tel"
                      required
                      placeholder="(15) 99999-9999"
                      value={whatsapp}
                      onChange={(e) =>
                        setWhatsapp(formatPhoneMask(e.target.value))
                      }
                      className={`mt-1 w-full rounded-xl px-3.5 py-2.5 text-sm ${inputTheme}`}
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="email"
                      className="block text-xs font-medium opacity-80"
                    >
                      E-mail (opcional)
                    </label>
                    <input
                      id="email"
                      type="email"
                      placeholder="voce@exemplo.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className={`mt-1 w-full rounded-xl px-3.5 py-2.5 text-sm ${inputTheme}`}
                    />
                  </div>
                </div>
              </div>

              <label className="flex items-start gap-2.5 pt-1 text-xs leading-relaxed sm:text-sm">
                <input
                  type="checkbox"
                  checked={showPublicName}
                  onChange={(e) => setShowPublicName(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-stone-300 text-[#1E3A8A]"
                />
                <span className="opacity-90">
                  Exibir apenas meu primeiro nome no mural de apoiadores (seu
                  telefone, e-mail e valor permanecem em sigilo conforme a
                  LGPD).
                </span>
              </label>

              {formError && (
                <p
                  className={`rounded-xl p-3.5 text-sm font-semibold ${
                    highContrast
                      ? "border border-yellow-400 text-yellow-300"
                      : "border border-red-200 bg-red-50 text-red-700"
                  }`}
                >
                  {formError}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className={`w-full rounded-xl px-5 py-3.5 text-base transition disabled:opacity-60 ${primaryBtn}`}
              >
                {submitting
                  ? "Registrando sua adesão..."
                  : `Confirmar Adesão • R$ ${activeMonthlyAmount}/mês`}
              </button>
            </form>
          </section>

          {/* Coluna Direita: Etapas + Mural da Comunidade */}
          <aside className="space-y-6 lg:col-span-5">
            <div className={`rounded-2xl p-6 ${cardTheme}`}>
              <h2
                className={`text-lg font-bold ${
                  highContrast ? "text-yellow-300" : "text-[#1E3A8A]"
                }`}
              >
                Como funciona na prática?
              </h2>
              <ol className="mt-4 space-y-4 text-sm">
                <li className="flex gap-3">
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                      highContrast
                        ? "bg-yellow-400 text-black"
                        : "bg-blue-100 text-[#1E3A8A]"
                    }`}
                  >
                    1
                  </span>
                  <div>
                    <p className="font-semibold">Você escolhe seu plano</p>
                    <p className="mt-0.5 text-xs opacity-80">
                      A partir de R$ 20,00 mensais, sem fidelidade ou multa de
                      cancelamento.
                    </p>
                  </div>
                </li>
                <li className="flex gap-3">
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                      highContrast
                        ? "bg-yellow-400 text-black"
                        : "bg-blue-100 text-[#1E3A8A]"
                    }`}
                  >
                    2
                  </span>
                  <div>
                    <p className="font-semibold">Atendimento direto da APAE</p>
                    <p className="mt-0.5 text-xs opacity-80">
                      A secretaria combina com você o envio da chave PIX, boleto
                      ou carnê institucional.
                    </p>
                  </div>
                </li>
                <li className="flex gap-3">
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                      highContrast
                        ? "bg-yellow-400 text-black"
                        : "bg-emerald-100 text-emerald-800"
                    }`}
                  >
                    3
                  </span>
                  <div>
                    <p className="font-semibold">100% revertido em Cerquilho</p>
                    <p className="mt-0.5 text-xs opacity-80">
                      Os recursos custeiam atendimentos clínicos, pedagógicos e
                      estrutura da unidade local.
                    </p>
                  </div>
                </li>
              </ol>
            </div>

            <div className={`rounded-2xl p-6 ${cardTheme}`}>
              <div className="flex items-center justify-between">
                <h2
                  className={`text-lg font-bold ${
                    highContrast ? "text-yellow-300" : "text-[#1E3A8A]"
                  }`}
                >
                  Comunidade de Apoiadores
                </h2>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    highContrast
                      ? "border border-yellow-400"
                      : "bg-stone-100 text-stone-600"
                  }`}
                >
                  {summary?.publicMembers.length ?? 0} registro(s)
                </span>
              </div>
              <p className="mt-1 text-xs opacity-75">
                Apenas o primeiro nome é exibido publicamente (LGPD).
              </p>

              <div className="mt-4 max-h-80 space-y-2.5 overflow-y-auto pr-1">
                {loading ? (
                  <p className="text-sm opacity-75">Carregando lista...</p>
                ) : !summary || summary.publicMembers.length === 0 ? (
                  <div
                    className={`rounded-xl p-5 text-center text-sm ${
                      highContrast
                        ? "border border-yellow-400"
                        : "bg-stone-50 text-stone-500 border border-dashed border-stone-200"
                    }`}
                  >
                    Ainda não há adesões públicas registradas. Seja o primeiro
                    apoiador!
                  </div>
                ) : (
                  summary.publicMembers.map((member) => {
                    const initial = member.displayName[0]?.toUpperCase() || "A";
                    const isActive = member.status === "Contribuinte Ativo";
                    return (
                      <div
                        key={member.id}
                        className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm ${
                          highContrast
                            ? "border border-yellow-400 bg-black"
                            : "bg-stone-50/80 border border-stone-200/80"
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <div
                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                              highContrast
                                ? "bg-yellow-400 text-black"
                                : isActive
                                  ? "bg-emerald-100 text-emerald-800"
                                  : "bg-blue-100 text-[#1E3A8A]"
                            }`}
                          >
                            {initial}
                          </div>
                          <div>
                            <p className="font-semibold leading-tight">
                              {member.displayName}
                            </p>
                            <p className="text-[11px] opacity-70">
                              {new Date(member.createdAt).toLocaleDateString(
                                "pt-BR",
                              )}
                            </p>
                          </div>
                        </div>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            isActive
                              ? highContrast
                                ? "bg-yellow-400 text-black"
                                : "bg-emerald-100 text-emerald-800"
                              : highContrast
                                ? "border border-yellow-400 text-yellow-300"
                                : "bg-amber-100/80 text-amber-900"
                          }`}
                        >
                          {member.status}
                        </span>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </aside>
        </div>

        {/* Painel Administrativo (Secretaria APAE) */}
        {adminPassword && summary?.adminMembers && (
          <section className={`rounded-2xl p-6 sm:p-8 ${cardTheme}`}>
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-stone-200 pb-5">
              <div>
                <h2 className="text-xl font-bold">
                  Painel da Secretaria • Gestão de Sócios
                </h2>
                <p className="mt-0.5 text-sm opacity-85">
                  Receita mensal ativa estimada:{" "}
                  <strong>
                    R${" "}
                    {summary.estimatedMonthlyRevenue
                      .toFixed(2)
                      .replace(".", ",")}
                    /mês
                  </strong>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <form
                  onSubmit={handleUpdateGoal}
                  className="flex items-center gap-2"
                >
                  <label htmlFor="goalInput" className="text-xs font-semibold">
                    Meta de Sócios:
                  </label>
                  <input
                    id="goalInput"
                    type="number"
                    min={1}
                    value={goalInput}
                    onChange={(e) => setGoalInput(e.target.value)}
                    className={`w-20 rounded-lg px-2.5 py-1.5 text-sm ${inputTheme}`}
                  />
                  <button
                    type="submit"
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold ${primaryBtn}`}
                  >
                    Salvar Meta
                  </button>
                </form>

                <button
                  type="button"
                  onClick={() => {
                    setAdminPassword("");
                    fetchSummary();
                  }}
                  className="rounded-lg border border-stone-300 px-3 py-1.5 text-xs font-semibold hover:bg-stone-100"
                >
                  Sair do Admin
                </button>
              </div>
            </div>

            <div className="mt-5 overflow-x-auto">
              {summary.adminMembers.length === 0 ? (
                <p className="py-4 text-sm opacity-75">
                  Nenhum cadastro registrado ainda.
                </p>
              ) : (
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-stone-200 text-xs uppercase opacity-75">
                      <th className="py-2.5 pr-3">Nome Completo</th>
                      <th className="py-2.5 pr-3">WhatsApp</th>
                      <th className="py-2.5 pr-3">Valor / Forma</th>
                      <th className="py-2.5 pr-3">Status</th>
                      <th className="py-2.5 text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.adminMembers.map((m: AdminMemberItem) => {
                      const cleanWa = m.whatsapp.replace(/\D/g, "");
                      const waLink = `https://wa.me/55${cleanWa}?text=${encodeURIComponent(
                        `Olá, ${m.fullName}! Aqui é da secretaria da APAE de Cerquilho. Recebemos seu cadastro como Sócio Contribuinte (R$ ${m.monthlyAmount},00/mês via ${m.paymentMethod}) e gostaríamos de finalizar sua ativação.`,
                      )}`;

                      return (
                        <tr key={m.id} className="border-b border-stone-200/70">
                          <td className="py-3.5 pr-3">
                            <div className="font-semibold">{m.fullName}</div>
                            {m.email && (
                              <div className="text-xs opacity-75">
                                {m.email}
                              </div>
                            )}
                          </td>
                          <td className="py-3.5 pr-3">
                            <a
                              href={waLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="font-semibold underline"
                            >
                              {m.whatsapp}
                            </a>
                          </td>
                          <td className="py-3.5 pr-3">
                            <strong>R$ {m.monthlyAmount}/mês</strong>
                            <div className="text-xs opacity-75">
                              {m.paymentMethod}
                            </div>
                          </td>
                          <td className="py-3.5 pr-3">{m.status}</td>
                          <td className="space-x-2 py-3.5 text-right">
                            <button
                              type="button"
                              onClick={() => handleToggleStatus(m.id)}
                              className={`rounded-lg px-2.5 py-1.5 text-xs font-bold ${primaryBtn}`}
                            >
                              {m.status === "Aguardando Contato"
                                ? "Ativar Sócio"
                                : "Voltar Pendente"}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteMember(m.id)}
                              className="rounded-lg bg-red-600 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-red-700"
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
          </section>
        )}
      </main>

      {/* Rodapé Institucional */}
      {/* Rodapé Institucional e Créditos do Projeto de Extensão */}
      <footer
        className={`mt-14 border-t px-4 py-8 text-sm ${
          highContrast
            ? "border-yellow-400 bg-neutral-950"
            : "border-stone-200 bg-white text-stone-600"
        }`}
      >
        <div className="mx-auto max-w-5xl">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <p
                className={`font-bold ${
                  highContrast ? "text-yellow-300" : "text-[#1E3A8A]"
                }`}
              >
                APAE de Cerquilho • Associação de Pais e Amigos dos Excepcionais
              </p>
              <p className="mt-1 text-xs">
                Av. Brasil, 670 – Centro, Cerquilho – SP • CNPJ:
                53.845.528/0001-28
              </p>
              <p className="text-xs">
                WhatsApp: (15) 99637-9606 • E-mail:
                administrativo@apaecerquilho.org.br
              </p>
            </div>

            {!adminPassword && (
              <button
                type="button"
                onClick={() => setShowAdminModal(true)}
                className={`self-start rounded-xl border px-3.5 py-2 text-xs font-semibold transition sm:self-auto ${
                  highContrast
                    ? "border-yellow-400 text-yellow-300"
                    : "border-stone-300 text-stone-700 hover:bg-stone-100"
                }`}
              >
                Área da Secretaria APAE
              </button>
            )}
          </div>

          <div
            className={`mt-6 border-t pt-4 text-xs ${
              highContrast
                ? "border-yellow-400/50 text-yellow-200"
                : "border-stone-200/80 text-stone-500"
            }`}
          >
            <p>
              Projeto de Extensão Universitária • Curso de Sistemas de
              Informação (Anhanguera) — Desenvolvido por{" "}
              <strong
                className={highContrast ? "text-yellow-300" : "text-stone-700"}
              >
                Fabio Echenique Gomes
              </strong>
              .
            </p>
          </div>
        </div>
      </footer>

      {/* Modal de Login Administrativo */}
      {showAdminModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className={`w-full max-w-sm rounded-2xl p-6 ${cardTheme}`}>
            <h3 className="text-lg font-bold">Acesso Restrito • Secretaria</h3>
            <p className="mt-1 text-xs opacity-80">
              Digite a senha administrativa para gerenciar os sócios
              contribuintes.
            </p>
            <form onSubmit={handleAdminLogin} className="mt-4 space-y-3">
              <input
                type="password"
                required
                placeholder="Senha administrativa"
                value={adminPasswordInput}
                onChange={(e) => setAdminPasswordInput(e.target.value)}
                className={`w-full rounded-xl px-3.5 py-2.5 text-sm ${inputTheme}`}
              />
              {adminError && (
                <p className="text-xs font-semibold text-red-500">
                  {adminError}
                </p>
              )}
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setShowAdminModal(false);
                    setAdminError("");
                  }}
                  className="rounded-xl border border-stone-300 px-3.5 py-2 text-xs font-semibold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className={`rounded-xl px-4 py-2 text-xs font-bold ${primaryBtn}`}
                >
                  Entrar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
