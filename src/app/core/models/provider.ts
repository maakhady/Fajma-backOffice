// src/app/core/models/provider.ts

export interface Provider {
  id: number;
  structure_name: string;
  address?: string | null;  // Changé de string à string | null pour correspondre au service
  phone?: string | null;
  email?: string | null;
  provider_type: 'prestataire_sante' | 'service_finance';
  status: 'active' | 'inactive' | 'pending';
  logo?: string | null;  // Ajouté la propriété logo
  description?: string | null;
  commission_rate?: number | null;
  user_id?: number | null;
  created_at?: string | Date;  // Changé pour accepter string aussi
  updated_at?: string | Date;  // Changé pour accepter string aussi
  deleted_at?: string | Date | null;

  // Relations (populated when needed)
  user?: {
    id: number;
    first_name: string;
    last_name: string;
    email: string;
  };

  // Computed properties (si nécessaire)
  transaction_count?: number;
  transactions_count?: number;  // Ajouté pour compatibilité
  monthly_revenue?: number;
  last_transaction_at?: Date | string | null;
}


export type ProviderType = 'prestataire_sante' | 'service_finance';
export type ProviderStatus = 'active' | 'inactive' | 'pending';

export interface ProviderStats {
  total: number;
  active: number;
  inactive: number;
  pending: number;
  health_providers: number;
  financial_services: number;
  total_commission: number;
  monthly_providers: number;
}

export interface ProviderFilter {
  searchTerm?: string;
  provider_type?: 'all' | 'prestataire_sante' | 'service_finance';
  status?: 'all' | 'active' | 'inactive' | 'pending';
  dateFrom?: Date;
  dateTo?: Date;
}

export class ProviderUtils {

  /**
   * Obtient le libellé du type en français
   */
  static getTypeLabel(type: string): string {
    switch (type) {
      case 'prestataire_sante':
        return 'Prestataire Santé';
      case 'service_finance':
        return 'Service Financier';
      default:
        return type;
    }
  }

  /**
   * Obtient la couleur du type
   */
  static getTypeColor(type: string): string {
    switch (type) {
      case 'prestataire_sante':
        return 'primary';
      case 'service_finance':
        return 'accent';
      default:
        return 'basic';
    }
  }

  /**
   * Obtient l'icône du type
   */
  static getTypeIcon(type: string): string {
    switch (type) {
      case 'prestataire_sante':
        return 'local_hospital';
      case 'service_finance':
        return 'account_balance';
      default:
        return 'business';
    }
  }

  /**
   * Obtient le texte du statut en français
   */
  static getStatusText(status: string): string {
    switch (status) {
      case 'active':
        return 'Actif';
      case 'inactive':
        return 'Inactif';
      case 'pending':
        return 'En attente';
      default:
        return status;
    }
  }

  /**
   * Obtient la couleur du statut
   */
  static getStatusColor(status: string): string {
    switch (status) {
      case 'active':
        return 'primary';
      case 'inactive':
        return 'warn';
      case 'pending':
        return 'accent';
      default:
        return 'basic';
    }
  }

  /**
   * Obtient l'icône du statut
   */
  static getStatusIcon(status: string): string {
    switch (status) {
      case 'active':
        return 'check_circle';
      case 'inactive':
        return 'cancel';
      case 'pending':
        return 'hourglass_empty';
      default:
        return 'help';
    }
  }

  /**
   * Formate le taux de commission
   */
 static formatCommissionRate(rate: number | null | undefined): string {
  if (rate == null) return '0%';
  const pct = rate > 1 ? rate : rate * 100; // supporte 12 et 0.12
  return `${pct.toFixed(2)}%`;
}
  /**
   * Formate une date en français
   */
  static formatDate(date: Date | string | null): string {
    if (!date) return 'Non défini';
    const dateObj = typeof date === 'string' ? new Date(date) : date;
    return new Intl.DateTimeFormat('fr-FR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    }).format(dateObj);
  }

  /**
   * Obtient les initiales pour l'avatar
   */
  static getInitials(provider: Provider): string {
    const words = provider.structure_name.split(' ');
    if (words.length >= 2) {
      return `${words[0].charAt(0)}${words[1].charAt(0)}`.toUpperCase();
    }
    return provider.structure_name.substring(0, 2).toUpperCase();
  }

  /**
   * Vérifie si le prestataire est actif
   */
  static isActive(provider: Provider): boolean {
    return provider.status === 'active';
  }

  /**
   * Vérifie si c'est un prestataire de santé
   */
  static isHealthProvider(provider: Provider): boolean {
    return provider.provider_type === 'prestataire_sante';
  }

  /**
   * Vérifie si c'est un service financier
   */
  static isFinancialService(provider: Provider): boolean {
    return provider.provider_type === 'service_finance';
  }

  /**
   * Filtre les prestataires selon les critères
   */
  static filterProviders(providers: Provider[], filter: ProviderFilter): Provider[] {
    return providers.filter(provider => {
      // Filtre par terme de recherche
      if (filter.searchTerm) {
        const searchTerm = filter.searchTerm.toLowerCase();
        const structureName = provider.structure_name.toLowerCase();
        const email = provider.email?.toLowerCase() || '';
        const phone = provider.phone?.toLowerCase() || '';

        if (!structureName.includes(searchTerm) &&
            !email.includes(searchTerm) &&
            !phone.includes(searchTerm)) {
          return false;
        }
      }

      // Filtre par type
      if (filter.provider_type && filter.provider_type !== 'all' &&
          provider.provider_type !== filter.provider_type) {
        return false;
      }

      // Filtre par statut
      if (filter.status && filter.status !== 'all' &&
          provider.status !== filter.status) {
        return false;
      }

      // Filtre par date de création
      const createdAt = provider.created_at ? new Date(provider.created_at) : null;
      if (filter.dateFrom && createdAt && createdAt < filter.dateFrom) {
        return false;
      }

      if (filter.dateTo && createdAt && createdAt > filter.dateTo) {
        return false;
      }

      return true;
    });
  }

  /**
   * Calcule les statistiques des prestataires
   */
  static calculateStats(providers: Provider[]): ProviderStats {
  const now = new Date();
  const nowMonth = now.getMonth();
  const nowYear = now.getFullYear();

  return {
    total: providers.length,
    active: providers.filter(p => p.status === 'active').length,
    inactive: providers.filter(p => p.status === 'inactive').length,
    pending: providers.filter(p => p.status === 'pending').length,
    health_providers: providers.filter(p => p.provider_type === 'prestataire_sante').length,
    financial_services: providers.filter(p => p.provider_type === 'service_finance').length,
    total_commission: providers.reduce((sum, p) => sum + (p.commission_rate || 0), 0),
    monthly_providers: providers.filter(p => {
      if (!p.created_at) return false;
      const d = new Date(p.created_at);
      return d.getMonth() === nowMonth && d.getFullYear() === nowYear;
    }).length
  };
}

  /**
   * Obtient les actions disponibles pour un prestataire
   */
  static getAvailableActions(provider: Provider): string[] {
    const actions = ['view', 'edit'];

    switch (provider.status) {
      case 'pending':
        actions.push('approve', 'reject');
        break;
      case 'active':
        actions.push('deactivate');
        break;
      case 'inactive':
        actions.push('activate');
        break;
    }

    actions.push('delete');
    return actions;
  }
}
