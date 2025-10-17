// src/app/core/models/card.ts - VERSION ÉTENDUE

export interface Card {
  id: number;
  card_number: string;
  type_card: 'physical' | 'virtual';
  status: 'activated' | 'deactivated' | 'blocked';
  balance: number;
  expires_at: Date | null;
  user_id: number;
  created_at: Date;
  updated_at: Date;

  // Nouvelles propriétés pour le formulaire
  credit_limit?: number;
  daily_limit?: number;
  notes?: string;
  is_contactless?: boolean;
  is_international?: boolean;
  pin_enabled?: boolean;
  notifications_enabled?: boolean;
  issued_at?: Date; // Ajout de la propriété manquante

  // Relations (populated when needed)
  user?: {
    id: number;
    first_name: string;
    last_name: string;
    email: string;
    avatar?: string;
  };

  // Computed properties
  transaction_count?: number;
  last_transaction_at?: Date | null;
}

/**
 * Interface pour la réponse de rechargement de carte
 */
export interface RechargeResponse {
  success: boolean;
  provider: 'wave' | 'orange_money';
  status: 'pending' | 'paid' | 'failed';
  redirect_url?: string; // URL de redirection Wave
  transaction?: Transaction;
  card?: Card;
  new_balance?: number;
  message?: string;
  error?: string;
}

/**
 * Interface pour les transactions
 */
export interface Transaction {
  id: number;
  card_id: number;
  amount: number;
  type: 'credit' | 'debit' | 'recharge';
  description: string;
  merchant?: string;
  location?: string;
  status: 'completed' | 'pending' | 'failed';
  payment_provider?: 'wave' | 'orange_money';
  payment_reference?: string;
  created_at: Date;
  updated_at?: Date;
}

/**
 * Interface pour les demandes de rechargement
 */
export interface RechargeRequest {
  amount: number;
  payment_mean_id: number;
}

/**
 * Interface pour les demandes de blocage
 */
export interface BlockCardRequest {
  block_type: 'administrative' | 'request' | 'lost' | 'stolen' | 'suspicious';
  reason: string;
  create_new?: boolean;
}


export interface CardStats {
  total: number;
  physical: number;
  virtual: number;
  activated: number;
  deactivated: number;
  blocked: number;
  expired: number;
  totalBalance: number;
  monthlyTransactions: number;
}

export type CardAction = 
  | 'view' 
  | 'edit' 
  | 'activate' 
  | 'deactivate' 
  | 'block' 
  | 'unblock' 
  | 'recharge' 
  | 'renew' 
  | 'delete'
  | 'restore'
  | 'forceDelete';

export interface CardFilter {
  searchTerm?: string;
  type?: 'all' | 'physical' | 'virtual';
  status?: 'all' | 'activated' | 'deactivated' | 'blocked';
  user?: string;
  balanceMin?: number;
  balanceMax?: number;
  expirationDate?: Date;
  dateFrom?: Date;
  dateTo?: Date;
}

// export interface Transaction {
//   id: number;
//   card_id: number;
//   amount: number;
//   type: 'credit' | 'debit';
//   description: string;
//   merchant?: string;
//   location?: string;
//   status: 'completed' | 'pending' | 'failed';
//   created_at: Date;
// }




// Types pour le formulaire
export type CardType = 'physical' | 'virtual' | 'prepaid';
export type CardStatus = 'pending' | 'activated' | 'blocked' | 'expired' | 'cancelled' | 'deactivated';

export class CardUtils {

  /**
   * Masque le numéro de carte pour l'affichage sécurisé
   */
  static maskCardNumber(cardNumber: string, showLast: number = 4): string {
    if (!cardNumber || cardNumber.length < 8) return cardNumber;

    const cleanNumber = cardNumber.replace(/\s/g, '');
    const maskedPart = '*'.repeat(Math.max(0, cleanNumber.length - showLast));
    const visiblePart = cleanNumber.slice(-showLast);

    // Format avec espaces pour lisibilité
    const fullMasked = maskedPart + visiblePart;
    return fullMasked.replace(/(.{4})/g, '$1 ').trim();
  }

  /**
   * Formate le numéro de carte avec espaces
   */
  static formatCardNumber(cardNumber: string): string {
    if (!cardNumber) return '';
    const cleaned = cardNumber.replace(/\s/g, '');
    return cleaned.replace(/(.{4})/g, '$1 ').trim();
  }

  /**
   * Obtient la couleur du statut
   */
  static getStatusColor(card: Card): string {
    switch (card.status) {
      case 'activated':
        return this.isExpired(card) ? 'warn' : 'primary';
      case 'deactivated':
        return 'accent';
      case 'blocked':
        return 'warn';
      default:
        return 'basic';
    }
  }

  /**
   * Obtient le texte du statut en français
   */
  static getStatusText(card: Card): string {
    if (this.isExpired(card)) {
      return 'Expirée';
    }

    switch (card.status) {
      case 'activated':
        return 'Activée';
      case 'deactivated':
        return 'Désactivée';
      case 'blocked':
        return 'Bloquée';
      default:
        return card.status;
    }
  }

  /**
   * Obtient la couleur du type de carte
   */
  static getTypeColor(type: string): string {
    switch (type) {
      case 'physical':
        return 'primary';
      case 'virtual':
        return 'accent';
      default:
        return 'basic';
    }
  }

  /**
   * Obtient le libellé du type en français
   */
  static getTypeLabel(type: string): string {
    switch (type) {
      case 'physical':
        return 'Physique';
      case 'virtual':
        return 'Virtuelle';
      default:
        return type;
    }
  }

  /**
   * Vérifie si la carte est expirée
   */
  static isExpired(card: Card): boolean {
    if (!card.expires_at) return false;
    return new Date(card.expires_at) < new Date();
  }

  /**
   * Vérifie si la carte expire bientôt (dans les 30 jours)
   */
  static isExpiringSoon(card: Card): boolean {
    if (!card.expires_at) return false;
    const now = new Date();
    const expiryDate = new Date(card.expires_at);
    const diffTime = expiryDate.getTime() - now.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays > 0 && diffDays <= 30;
  }

  /**
   * Calcule les jours jusqu'à l'expiration
   */
  static getDaysUntilExpiry(card: Card): number | null {
    if (!card.expires_at) return null;
    const now = new Date();
    const expiryDate = new Date(card.expires_at);
    const diffTime = expiryDate.getTime() - now.getTime();
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  }

  /**
   * Formate le solde en FCFA
   */
  static formatBalance(balance: number): string {
    return new Intl.NumberFormat('fr-FR', {
      style: 'currency',
      currency: 'XOF',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(balance);
  }

  /**
   * Formate une date en français
   */
  static formatDate(date: Date | null): string {
    if (!date) return 'Non défini';
    return new Intl.DateTimeFormat('fr-FR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    }).format(new Date(date));
  }

  /**
   * Formate une date avec heure
   */
  static formatDateTime(date: Date | null): string {
    if (!date) return 'Non défini';
    return new Intl.DateTimeFormat('fr-FR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(new Date(date));
  }

  /**
   * Obtient le nom complet du porteur de la carte
   */
  static getCardHolderName(card: Card): string {
    if (!card.user) return 'Utilisateur inconnu';
    return `${card.user.first_name} ${card.user.last_name}`.trim();
  }

  /**
   * Obtient l'icône du type de carte
   */
  static getTypeIcon(type: string): string {
    switch (type) {
      case 'physical':
        return 'credit_card';
      case 'virtual':
        return 'smartphone';
      default:
        return 'payment';
    }
  }

  /**
   * Obtient l'icône du statut
   */
  static getStatusIcon(card: Card): string {
    if (this.isExpired(card)) {
      return 'schedule';
    }

    switch (card.status) {
      case 'activated':
        return 'check_circle';
      case 'deactivated':
        return 'pause_circle';
      case 'blocked':
        return 'block';
      default:
        return 'help';
    }
  }

  /**
   * Génère un QR Code data pour la carte
   */
  static generateQRData(card: Card): string {
    return JSON.stringify({
      cardId: card.id,
      cardNumber: card.card_number,
      type: card.type_card,
      holder: this.getCardHolderName(card),
      generated: new Date().toISOString()
    });
  }

  /**
   * Valide un numéro de carte
   */
  static isValidCardNumber(cardNumber: string): boolean {
    const cleaned = cardNumber.replace(/\s/g, '');
    return /^FAJMA\d{6}$/.test(cleaned);
  }

  /**
   * Génère un nouveau numéro de carte
   */
  static generateCardNumber(): string {
    const prefix = 'FAJMA';
    let number = prefix;

    for (let i = 0; i < 6; i++) {
      number += Math.floor(Math.random() * 10);
    }

    return number;
  }

  /**
   * Filtre les cartes selon les critères
   */
  static filterCards(cards: Card[], filter: CardFilter): Card[] {
    return cards.filter(card => {
      // Filtre par terme de recherche
      if (filter.searchTerm) {
        const searchTerm = filter.searchTerm.toLowerCase();
        const cardNumber = card.card_number.toLowerCase();
        const holderName = this.getCardHolderName(card).toLowerCase();
        const userEmail = card.user?.email?.toLowerCase() || '';

        if (!cardNumber.includes(searchTerm) &&
            !holderName.includes(searchTerm) &&
            !userEmail.includes(searchTerm)) {
          return false;
        }
      }

      // Filtre par type
      if (filter.type && filter.type !== 'all' && card.type_card !== filter.type) {
        return false;
      }

      // Filtre par statut
      if (filter.status && filter.status !== 'all' && card.status !== filter.status) {
        return false;
      }

      // Filtre par utilisateur
      if (filter.user && !this.getCardHolderName(card).toLowerCase().includes(filter.user.toLowerCase())) {
        return false;
      }

      // Filtre par solde minimum
      if (filter.balanceMin !== undefined && card.balance < filter.balanceMin) {
        return false;
      }

      // Filtre par solde maximum
      if (filter.balanceMax !== undefined && card.balance > filter.balanceMax) {
        return false;
      }

      // Filtre par date d'expiration
      if (filter.expirationDate && card.expires_at) {
        const cardExpiry = new Date(card.expires_at);
        const filterDate = new Date(filter.expirationDate);
        if (cardExpiry > filterDate) {
          return false;
        }
      }

      // Filtre par date de création
      if (filter.dateFrom && new Date(card.created_at) < filter.dateFrom) {
        return false;
      }

      if (filter.dateTo && new Date(card.created_at) > filter.dateTo) {
        return false;
      }

      return true;
    });
  }

  /**
   * Trie les cartes par critère
   */
  static sortCards(cards: Card[], sortBy: string, sortDirection: 'asc' | 'desc' = 'desc'): Card[] {
    return [...cards].sort((a, b) => {
      let valueA: any, valueB: any;

      switch (sortBy) {
        case 'card_number':
          valueA = a.card_number;
          valueB = b.card_number;
          break;
        case 'balance':
          valueA = a.balance;
          valueB = b.balance;
          break;
        case 'holder':
          valueA = this.getCardHolderName(a);
          valueB = this.getCardHolderName(b);
          break;
        case 'expires_at':
          valueA = a.expires_at ? new Date(a.expires_at).getTime() : 0;
          valueB = b.expires_at ? new Date(b.expires_at).getTime() : 0;
          break;
        case 'created_at':
        default:
          valueA = new Date(a.created_at).getTime();
          valueB = new Date(b.created_at).getTime();
          break;
      }

      if (valueA < valueB) {
        return sortDirection === 'asc' ? -1 : 1;
      }
      if (valueA > valueB) {
        return sortDirection === 'asc' ? 1 : -1;
      }
      return 0;
    });
  }

  /**
   * Calcule les statistiques des cartes
   */
  static calculateStats(cards: Card[]): CardStats {
    const now = new Date();

    return {
      total: cards.length,
      physical: cards.filter(c => c.type_card === 'physical').length,
      virtual: cards.filter(c => c.type_card === 'virtual').length,
      activated: cards.filter(c => c.status === 'activated').length,
      deactivated: cards.filter(c => c.status === 'deactivated').length,
      blocked: cards.filter(c => c.status === 'blocked').length,
      expired: cards.filter(c => this.isExpired(c)).length,
      totalBalance: cards.reduce((sum, card) => sum + card.balance, 0),
      monthlyTransactions: cards.reduce((sum, card) => sum + (card.transaction_count || 0), 0)
    };
  }

  /**
   * Obtient les actions disponibles pour une carte
   */
  static getAvailableActions(card: Card): string[] {
    const actions = ['view', 'edit'];

    if (this.isExpired(card)) {
      actions.push('renew');
    } else {
      switch (card.status) {
        case 'activated':
          actions.push('block', 'deactivate', 'recharge');
          break;
        case 'deactivated':
          actions.push('activate');
          break;
        case 'blocked':
          actions.push('unblock');
          break;
      }
    }

    actions.push('delete');
    return actions;
  }

  /**
   * Obtient les initiales du porteur pour l'avatar
   */
  static getInitials(card: Card): string {
    if (!card.user) return 'NA';
    const firstInitial = card.user.first_name.charAt(0).toUpperCase();
    const lastInitial = card.user.last_name.charAt(0).toUpperCase();
    return `${firstInitial}${lastInitial}`;
  }

  /**
   * Vérifie si une carte peut effectuer une transaction
   */
  static canPerformTransaction(card: Card): boolean {
    return card.status === 'activated' && !this.isExpired(card);
  }

  /**
   * Obtient le niveau de sécurité de la carte
   */
  static getSecurityLevel(card: Card): 'low' | 'medium' | 'high' {
    if (card.type_card === 'physical') {
      return 'high';
    }

    if (card.balance > 100000) {
      return 'medium';
    }

    return 'low';
  }

  /**
   * Obtient le texte d'expiration formaté
   */
  static getExpiryDisplayText(card: Card): string {
    if (!card.expires_at) {
      return 'Pas d\'expiration';
    }

    const expiryDate = new Date(card.expires_at);
    const now = new Date();

    if (this.isExpired(card)) {
      return 'Expirée';
    }

    if (this.isExpiringSoon(card)) {
      const days = this.getDaysUntilExpiry(card);
      return `Expire dans ${days} jour${days && days > 1 ? 's' : ''}`;
    }

    return this.formatDate(card.expires_at);
  }

  /**
   * Obtient les informations de risque de la carte
   */
  static getRiskAssessment(card: Card): {
    level: 'low' | 'medium' | 'high';
    reasons: string[];
  } {
    const reasons: string[] = [];
    let level: 'low' | 'medium' | 'high' = 'low';

    if (this.isExpired(card)) {
      reasons.push('Carte expirée');
      level = 'high';
    } else if (this.isExpiringSoon(card)) {
      reasons.push('Expire bientôt');
      level = 'medium';
    }

    if (card.status === 'blocked') {
      reasons.push('Carte bloquée');
      level = 'high';
    }

    if (card.balance > 500000) {
      reasons.push('Solde élevé');
      if (level === 'low') level = 'medium';
    }

    if ((card.transaction_count || 0) > 100) {
      reasons.push('Activité élevée');
      if (level === 'low') level = 'medium';
    }

    return { level, reasons };
  }
}
