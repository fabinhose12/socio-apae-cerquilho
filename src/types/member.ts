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
  status: MemberStatusLabel;
  createdAt: string;
}

export interface AdminMemberItem extends PublicMemberItem {
  fullName: string;
  whatsapp: string;
  email: string | null;
  monthlyAmount: number;
  paymentMethod: PaymentMethodLabel;
  showPublicName: boolean;
  vencimento: string | null;
  prazoFinal: string | null;
}

export interface MembershipSummary {
  memberGoal: number;
  totalActiveMembers: number;
  totalRegisteredMembers: number;
  estimatedMonthlyRevenue: number;
  publicMembers: PublicMemberItem[];
  adminMembers?: AdminMemberItem[]; 
  ultimaTrocaSenha?: {
    numero: number;
    nomeColaborador: string;
    email: string | null;
    trocadaEm: string;
  };
}
