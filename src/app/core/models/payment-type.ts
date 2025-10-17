export type PaymentTypeStatus = 'active' | 'inactive';

export interface PaymentType {
  id: number;
  name: string; // 'wave', 'orange_money', etc.
  display_name: string;
  description?: string;
  icon?: string; // URL de l'icône
  is_active: boolean;
  config?: any; // Configuration JSON (API keys, etc.)
  created_at: string;
  updated_at: string;
  deleted_at?: string; // Pour soft delete
}

export interface PaymentTypeStats {
  total: number;
  active: number;
  inactive: number;
  wave_count: number;
  orange_money_count: number;
}

export class PaymentTypeUtils {
  static getStatusText(isActive: boolean): string {
    return isActive ? 'Actif' : 'Inactif';
  }

  static getStatusColor(isActive: boolean): string {
    return isActive ? '#4CAF50' : '#9E9E9E';
  }

  static getStatusIcon(isActive: boolean): string {
    return isActive ? 'check_circle' : 'cancel';
  }

  static getTypeIcon(name: string): string {
    const icons: Record<string, string> = {
      'wave': 'water',
      'orange_money': 'phone_android',
      'default': 'payment'
    };
    return icons[name] || icons['default'];
  }

  static calculateStats(paymentTypes: PaymentType[]): PaymentTypeStats {
    return {
      total: paymentTypes.length,
      active: paymentTypes.filter(pt => pt.is_active).length,
      inactive: paymentTypes.filter(pt => !pt.is_active).length,
      wave_count: paymentTypes.filter(pt => pt.name === 'wave').length,
      orange_money_count: paymentTypes.filter(pt => pt.name === 'orange_money').length
    };
  }
}