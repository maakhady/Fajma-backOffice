// src/app/core/models/transaction.ts

export interface Transaction {
  id: number;
  card_id: number;
  user_id: number;
  amount: number;
  transaction_date: string | Date;
  transaction_type_id: number;
  provider_id?: number | null;
  payment_mean_id: number;
  payment_status_id: number;
  previous_balance: number;
  current_balance: number;
  transaction_uid: string;
  description?: string | null;
  metadata?: Record<string, any> | null;
  created_at?: string | Date;
  updated_at?: string | Date;
  deleted_at?: string | Date | null;

  // Relations
  user?: {
    id: number;
    first_name: string;
    last_name: string;
    email: string;
  };
  card?: {
    id: number;
    card_number: string;
    balance: number;
    status: string;
  };
  transactionType?: TransactionType;
  provider?: {
    id: number;
    structure_name: string;
  };
  paymentMean?: {
    id: number;
    account_identifier: string;
    paymentType?: {
      id: number;
      name: string;
      display_name: string;
    };
  };
  paymentStatus?: PaymentStatus;
}

export interface TransactionType {
  id: number;
  name: string;
  display_name: string;
  description?: string | null;
  icon?: string | null;
  color?: string | null;
  is_credit: boolean;
  is_active: boolean;
}

export interface PaymentStatus {
  id: number;
  name: string;
  display_name: string;
  description?: string | null;
  color?: string | null;
  icon?: string | null;
}

export interface TransactionStats {
  period: string;
  start_date: string;
  end_date: string;
  total_transactions: number;
  total_deposits: number;
  total_payments: number;
  net_balance: number;
  by_type: Record<string, number>;
  by_provider: Record<string, number>;
  by_date: Array<{
    date: string;
    deposits: number;
    payments: number;
    total: number;
  }>;
}

export interface DailyReport {
  date: string;
  total_transactions: number;
  total_paid_transactions: number;
  total_deposits: number;
  total_payments: number;
  net_balance: number;
  by_status: Record<string, { count: number; amount: number }>;
  by_type: Record<string, { count: number; amount: number }>;
  top_providers: Record<string, { count: number; amount: number }>;
}

export interface MonthlyReport {
  month: string;
  start_date: string;
  end_date: string;
  total_transactions: number;
  total_paid_transactions: number;
  total_deposits: number;
  total_payments: number;
  net_balance: number;
  by_date: Array<{
    date: string;
    deposits: number;
    payments: number;
    total: number;
    count: number;
  }>;
  top_providers: Record<string, { count: number; amount: number }>;
}

export interface TransactionFilter {
  page?: number;
  per_page?: number;
  card_id?: number;
  type?: string;
  status?: string;
  date_from?: string;
  date_to?: string;
  amount_min?: number;
  amount_max?: number;
  provider_id?: number;
  sort_by?: 'transaction_date' | 'amount' | 'created_at';
  sort_dir?: 'asc' | 'desc';
  search?: string;
  user_id?: number;
}

export interface CreateDepositRequest {
  card_id: number;
  amount: number;
  payment_mean_id: number;
  description?: string;
  metadata?: Record<string, any>;
}

export interface CreatePaymentRequest {
  card_id: number;
  amount: number;
  provider_id: number;
  payment_mean_id: number;
  verification_code: string;
  description?: string;
  metadata?: Record<string, any>;
}

export interface UpdateStatusRequest {
  payment_status_id: number;
  reason: string;
}

export class TransactionUtils {
  /**
   * Détermine si la transaction est un crédit
   */
  static isCredit(transaction: Transaction): boolean {
    return transaction.transactionType?.is_credit ?? false;
  }

  /**
   * Détermine si la transaction est un débit
   */
  static isDebit(transaction: Transaction): boolean {
    return !TransactionUtils.isCredit(transaction);
  }

  /**
   * Détermine si la transaction est complétée
   */
  static isCompleted(transaction: Transaction): boolean {
    return transaction.paymentStatus?.name === 'paid';
  }

  /**
   * Détermine si la transaction est en attente
   */
  static isPending(transaction: Transaction): boolean {
    return transaction.paymentStatus?.name === 'pending';
  }

  /**
   * Détermine si la transaction est annulée
   */
  static isCancelled(transaction: Transaction): boolean {
    return transaction.paymentStatus?.name === 'cancelled';
  }

  /**
   * Détermine si la transaction a échoué
   */
  static isFailed(transaction: Transaction): boolean {
    return transaction.paymentStatus?.name === 'failed';
  }

  /**
   * Obtient la couleur du statut
   */
  static getStatusColor(status: string): string {
    switch (status) {
      case 'paid':
        return 'primary';
      case 'pending':
        return 'accent';
      case 'processing':
        return 'accent';
      case 'failed':
        return 'warn';
      case 'cancelled':
        return 'warn';
      default:
        return 'basic';
    }
  }

  /**
   * Obtient l'icône du statut
   */
  static getStatusIcon(status: string): string {
    switch (status) {
      case 'paid':
        return 'check_circle';
      case 'pending':
        return 'hourglass_empty';
      case 'processing':
        return 'sync';
      case 'failed':
        return 'error';
      case 'cancelled':
        return 'cancel';
      default:
        return 'help';
    }
  }

  /**
   * Obtient la couleur du type de transaction
   */
  static getTypeColor(transaction: Transaction): string {
    return TransactionUtils.isCredit(transaction) ? 'primary' : 'accent';
  }

  /**
   * Obtient l'icône du type de transaction
   */
  static getTypeIcon(transaction: Transaction): string {
    return TransactionUtils.isCredit(transaction) ? 'arrow_downward' : 'arrow_upward';
  }

  /**
   * Formate le montant
   */
  static formatAmount(amount: number): string {
    return new Intl.NumberFormat('fr-FR', {
      style: 'currency',
      currency: 'XOF',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(amount);
  }

  /**
   * Formate une date
   */
  static formatDate(date: Date | string): string {
    if (!date) return 'Non défini';
    const dateObj = typeof date === 'string' ? new Date(date) : date;
    return new Intl.DateTimeFormat('fr-FR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(dateObj);
  }

  /**
   * Filtre les transactions
   */
  static filterTransactions(transactions: Transaction[], filter: TransactionFilter): Transaction[] {
    return transactions.filter(transaction => {
      if (filter.search) {
        const searchLower = filter.search.toLowerCase();
        const matchesSearch = 
          transaction.description?.toLowerCase().includes(searchLower) ||
          transaction.transaction_uid.toLowerCase().includes(searchLower) ||
          transaction.user?.first_name.toLowerCase().includes(searchLower) ||
          transaction.user?.last_name.toLowerCase().includes(searchLower);
        
        if (!matchesSearch) return false;
      }

      if (filter.card_id && transaction.card_id !== filter.card_id) {
        return false;
      }

      if (filter.type && transaction.transactionType?.name !== filter.type) {
        return false;
      }

      if (filter.status && transaction.paymentStatus?.name !== filter.status) {
        return false;
      }

      if (filter.provider_id && transaction.provider_id !== filter.provider_id) {
        return false;
      }

      return true;
    });
  }
}