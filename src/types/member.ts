export type PaymentMethodLabel =
  | "PIX Mensal"
  | "Boleto Bancário"
  | "Débito Automático"
  | "Carnê na APAE"; // não é mais oferecido; mantido para cadastros antigos

export type MemberStatusLabel = "Aguardando Contato" | "Contribuinte Ativo";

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
}

export interface MembershipSummary {
  memberGoal: number;
  totalActiveMembers: number;
  totalRegisteredMembers: number;
  estimatedMonthlyRevenue: number;
  publicMembers: PublicMemberItem[];
  adminMembers?: AdminMemberItem[]; 
}
