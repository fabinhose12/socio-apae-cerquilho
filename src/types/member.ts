export type PaymentMethodLabel =
  | "PIX Mensal"
  | "Boleto Bancário"
  | "Débito Automático"
  | "Carnê na APAE"; // não é mais oferecido; mantido para cadastros antigos

export type MemberStatusLabel =
  | "Aguardando Contato"
  | "Contribuinte Ativo"
  | "Plano Encerrado";

export interface PublicMemberItem {
  id: string;
  displayName: string; 
  createdAt: string;
}

export interface AdminMemberItem extends PublicMemberItem {
  status: MemberStatusLabel;
  fullName: string;
  whatsapp: string;
  email: string | null;
  monthlyAmount: number;
  paymentMethod: PaymentMethodLabel;
  showPublicName: boolean;
  vencimento: string | null;
  prazoFinal: string | null;
  ultimaAlteracao: {
    acao: string;
    nome: string | null;
    colaborador: number | null;
    criadoEm: string;
  } | null;
}

export interface MembershipSummary {
  memberGoal: number;
  totalActiveMembers: number;
  totalRegisteredMembers: number;
  estimatedMonthlyRevenue?: number; // só com a sessão da secretaria
  publicMembers: PublicMemberItem[];
  adminMembers?: AdminMemberItem[]; 
  colaborador?: { nome: string; numero: number; admin: boolean };
}

export interface ColaboradorItem {
  id: string;
  numero: number;
  nome: string;
  email: string;
  admin: boolean;
  ativo: boolean;
  temSenha: boolean;
  protegida: boolean;
  entradas: number;
  ultimoAcesso: string | null;
}

export interface RegistroItem {
  id: string;
  colaborador: number | null;
  nome: string | null;
  email: string;
  acao: string;
  dispositivo: string;
  criadoEm: string;
}
