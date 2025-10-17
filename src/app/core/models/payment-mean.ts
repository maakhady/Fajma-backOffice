// src/app/core/models/payment-mean.ts

import { PaymentType } from './payment-type';

export interface PaymentMean {
  id: number;
  payment_type_id: number;
  account_identifier: string; // Chiffré
  status: 'active' | 'inactive';
  user_id: number;
  linked_date?: string;
  is_default: boolean;
  metadata?: any;
  payment_type?: PaymentType;
  user?: {
    id: number;
    first_name: string;
    last_name: string;
    email: string;
  };
  created_at: string;
  updated_at: string;
  deleted_at?: string;
}

export interface PaymentMeanStats {
  total: number;
  active: number;
  inactive: number;
  defaults: number;
  wave_count: number;
  orange_money_count: number;
}

export class PaymentMeanUtils {
/**
   * ✅ CORRECTION : Ajout de la méthode manquante.
   * Retourne le nom complet de l'utilisateur associé.
   */
  public static getFullName(mean: PaymentMean): string {
    if (mean.user) {
      return `${mean.user.first_name} ${mean.user.last_name}`;
    }
    return 'Utilisateur non assigné';
  }


  /**
   * Calcule les statistiques à partir d'une liste de moyens de paiement.
   */
  public static calculateStats(means: PaymentMean[]): PaymentMeanStats {
    return {
      total: means.length,
      active: means.filter(m => m.status === 'active').length,
      inactive: means.filter(m => m.status === 'inactive').length,
      defaults: means.filter(m => m.is_default).length,
      wave_count: means.filter(m => m.payment_type?.name === 'wave').length,
      orange_money_count: means.filter(m => m.payment_type?.name === 'orange_money').length
    };
  }

  /**
   * Masque l'identifiant pour l'affichage.
   */
  public static maskIdentifier(encryptedIdentifier: string): string {
    // Le masquage est fait côté serveur pour la sécurité,
    // mais on garde une fonction de secours au cas où.
    return '••••••••';
  }

  /**
   * Retourne l'icône correspondant au type de paiement.
   */
  public static getIcon(paymentMean: PaymentMean): string {
    const name = paymentMean.payment_type?.name?.toLowerCase() || '';
    if (name.includes('wave')) return 'water';
    if (name.includes('orange')) return 'phone_android';
    return 'credit_card';
  }

  /**
   * Retourne le texte du statut.
   */
  public static getStatusText(status: 'active' | 'inactive'): string {
    return status === 'active' ? 'Actif' : 'Inactif';
  }

  /**
   * Retourne l'icône du statut.
   */
  public static getStatusIcon(status: 'active' | 'inactive'): string {
    return status === 'active' ? 'check_circle' : 'pause_circle';
  }

  /**
   * Retourne la couleur associée au statut.
   */
  public static getStatusColor(status: 'active' | 'inactive'): string {
    return status === 'active' ? 'var(--fajma-primary)' : 'var(--fajma-gray-500)';
  }
}
