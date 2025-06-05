// src/app/features/cards/components/card-detail/card-detail.component.ts - VERSION FAJMA CORRIGÉE
import { Component, Inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatDialogModule, MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatCardModule } from '@angular/material/card';
import { MatChipsModule } from '@angular/material/chips';
import { MatDividerModule } from '@angular/material/divider';
import { MatTabsModule } from '@angular/material/tabs';
import { MatListModule } from '@angular/material/list';
import { MatBadgeModule } from '@angular/material/badge';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatMenuModule } from '@angular/material/menu';

import { Card, Transaction, CardUtils } from '../../../../core/models/card';

export interface CardDetailData {
  card: Card;
}

export interface ActivityLog {
  id: number;
  action: string;
  description: string;
  timestamp: Date;
  ip: string;
  userAgent?: string;
  location?: string;
  amount?: number;
  status?: string;
}

export interface SecurityEvent {
  id: number;
  type: 'login' | 'payment' | 'block' | 'unblock' | 'limit_change' | 'suspicious';
  description: string;
  timestamp: Date;
  severity: 'low' | 'medium' | 'high';
  resolved: boolean;
}

@Component({
  selector: 'app-card-detail',
  standalone: true,
  imports: [
    CommonModule,
    MatDialogModule,
    MatButtonModule,
    MatIconModule,
    MatCardModule,
    MatChipsModule,
    MatDividerModule,
    MatTabsModule,
    MatListModule,
    MatBadgeModule,
    MatTooltipModule,
    MatSnackBarModule,
    MatProgressBarModule,
    MatMenuModule
  ],
  templateUrl: './card-detail.component.html',
  styleUrls: ['./card-detail.component.css']
})
export class CardDetailComponent implements OnInit {
  card: Card;
  currentUserRole = 'admin'; // Simulé - à récupérer depuis votre service auth

  // NOUVELLE PROPRIÉTÉ : Exposer Math pour le template
  Math = Math;

  // Données simulées pour les onglets
  transactions: Transaction[] = [
    {
      id: 1,
      card_id: 1,
      amount: -25000,
      type: 'debit',
      description: 'Paiement Pharmacie Centrale',
      merchant: 'Pharmacie Centrale Dakar',
      location: 'Dakar, Sénégal',
      status: 'completed',
      created_at: new Date(2025, 0, 25, 14, 30)
    },
    {
      id: 2,
      card_id: 1,
      amount: 100000,
      type: 'credit',
      description: 'Rechargement compte',
      merchant: 'Fajma Mobile',
      location: 'En ligne',
      status: 'completed',
      created_at: new Date(2025, 0, 24, 10, 15)
    },
    {
      id: 3,
      card_id: 1,
      amount: -15000,
      type: 'debit',
      description: 'Consultation Dr. Ndiaye',
      merchant: 'Cabinet Médical Almadies',
      location: 'Almadies, Dakar',
      status: 'completed',
      created_at: new Date(2025, 0, 23, 16, 45)
    },
    {
      id: 4,
      card_id: 1,
      amount: -8500,
      type: 'debit',
      description: 'Analyse laboratoire',
      merchant: 'Laboratoire Biolab',
      location: 'Plateau, Dakar',
      status: 'completed',
      created_at: new Date(2025, 0, 22, 9, 20)
    },
    {
      id: 5,
      card_id: 1,
      amount: 50000,
      type: 'credit',
      description: 'Remboursement assurance',
      merchant: 'Assurance Santé Plus',
      location: 'Automatique',
      status: 'pending',
      created_at: new Date(2025, 0, 21, 18, 30)
    }
  ];

  activityLogs: ActivityLog[] = [
    {
      id: 1,
      action: 'Paiement',
      description: 'Paiement effectué à la Pharmacie Centrale',
      timestamp: new Date(2025, 0, 25, 14, 30),
      ip: '192.168.1.100',
      location: 'Dakar, Sénégal',
      amount: 25000,
      status: 'success'
    },
    {
      id: 2,
      action: 'Rechargement',
      description: 'Compte rechargé via l\'application mobile',
      timestamp: new Date(2025, 0, 24, 10, 15),
      ip: '192.168.1.100',
      userAgent: 'Fajma Mobile App v2.1.0',
      location: 'Thiès, Sénégal',
      amount: 100000,
      status: 'success'
    },
    {
      id: 3,
      action: 'Consultation',
      description: 'Détails de la carte consultés',
      timestamp: new Date(2025, 0, 23, 16, 45),
      ip: '192.168.1.50',
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 15_0 like Mac OS X)',
      location: 'Saint-Louis, Sénégal'
    },
    {
      id: 4,
      action: 'Modification',
      description: 'Limites de paiement modifiées',
      timestamp: new Date(2025, 0, 22, 9, 20),
      ip: '192.168.1.200',
      location: 'Dakar, Sénégal'
    },
    {
      id: 5,
      action: 'Tentative blocage',
      description: 'Tentative de blocage de carte (annulée)',
      timestamp: new Date(2025, 0, 21, 18, 30),
      ip: '192.168.1.100',
      location: 'Dakar, Sénégal',
      status: 'cancelled'
    }
  ];

  securityEvents: SecurityEvent[] = [
    {
      id: 1,
      type: 'payment',
      description: 'Paiement important détecté (25,000 FCFA)',
      timestamp: new Date(2025, 0, 25, 14, 30),
      severity: 'medium',
      resolved: true
    },
    {
      id: 2,
      type: 'login',
      description: 'Connexion depuis un nouvel appareil',
      timestamp: new Date(2025, 0, 23, 16, 45),
      severity: 'low',
      resolved: true
    },
    {
      id: 3,
      type: 'limit_change',
      description: 'Modification des limites de transaction',
      timestamp: new Date(2025, 0, 22, 9, 20),
      severity: 'medium',
      resolved: true
    },
    {
      id: 4,
      type: 'suspicious',
      description: 'Activité suspecte détectée - Multiples tentatives',
      timestamp: new Date(2025, 0, 20, 8, 15),
      severity: 'high',
      resolved: false
    }
  ];

  constructor(
    public dialogRef: MatDialogRef<CardDetailComponent>,
    @Inject(MAT_DIALOG_DATA) public data: CardDetailData,
    private snackBar: MatSnackBar
  ) {
    this.card = data.card;
  }

  ngOnInit(): void {
    if (!this.card) {
      console.error('CardDetailComponent: Aucune donnée de carte reçue');
      this.dialogRef.close();
      return;
    }

    // Trier les données par date décroissante
    this.transactions.sort((a, b) => b.created_at.getTime() - a.created_at.getTime());
    this.activityLogs.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
    this.securityEvents.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());

    // Log de consultation
    this.logViewAction();
  }

  // ===== NOUVELLES MÉTHODES UTILITAIRES POUR LE TEMPLATE =====
  
  /**
   * Méthode pour obtenir la valeur absolue (remplace Math.abs dans le template)
   */
  getAbsoluteValue(value: number): number {
    return Math.abs(value);
  }

  /**
   * Méthode sécurisée pour obtenir l'avatar de l'utilisateur
   */
  getUserAvatar(): string | null {
    return this.card.user?.avatar || null;
  }

  /**
   * Méthode sécurisée pour obtenir l'email de l'utilisateur
   */
  getUserEmail(): string {
    return this.card.user?.email || '';
  }

  /**
   * Méthode sécurisée pour vérifier si l'utilisateur a un avatar
   */
  hasUserAvatar(): boolean {
    return !!(this.card.user?.avatar);
  }

  /**
   * Méthode sécurisée pour vérifier si l'utilisateur a un email
   */
  hasUserEmail(): boolean {
    return !!(this.card.user?.email);
  }

  // ===== MÉTHODES UTILITAIRES DU MODÈLE CARD =====
  maskCardNumber(cardNumber: string): string {
    return CardUtils.maskCardNumber(cardNumber);
  }

  formatCardNumber(cardNumber: string): string {
    return CardUtils.formatCardNumber(cardNumber);
  }

  getStatusColor(): string {
    return CardUtils.getStatusColor(this.card);
  }

  getStatusText(): string {
    return CardUtils.getStatusText(this.card);
  }

  getStatusIcon(): string {
    return CardUtils.getStatusIcon(this.card);
  }

  getTypeColor(): string {
    return CardUtils.getTypeColor(this.card.type_card);
  }

  getTypeLabel(): string {
    return CardUtils.getTypeLabel(this.card.type_card);
  }

  getTypeIcon(): string {
    return CardUtils.getTypeIcon(this.card.type_card);
  }

  formatBalance(balance: number): string {
    return CardUtils.formatBalance(balance);
  }

  formatDate(date: Date | null): string {
    return CardUtils.formatDate(date);
  }

  formatDateTime(date: Date | null): string {
    return CardUtils.formatDateTime(date);
  }

  getCardHolderName(): string {
    return CardUtils.getCardHolderName(this.card);
  }

  getUserInitials(): string {
    return CardUtils.getInitials(this.card);
  }

  isExpired(): boolean {
    return CardUtils.isExpired(this.card);
  }

  isExpiringSoon(): boolean {
    return CardUtils.isExpiringSoon(this.card);
  }

  getDaysUntilExpiry(): number | null {
    return CardUtils.getDaysUntilExpiry(this.card);
  }

  getExpiryDisplayText(): string {
    return CardUtils.getExpiryDisplayText(this.card);
  }

  canPerformTransaction(): boolean {
    return CardUtils.canPerformTransaction(this.card);
  }

  getSecurityLevel(): string {
    return CardUtils.getSecurityLevel(this.card);
  }

  getRiskAssessment() {
    return CardUtils.getRiskAssessment(this.card);
  }

  generateQRData(): string {
    return CardUtils.generateQRData(this.card);
  }

  // ===== ACTIONS DE LA MODAL =====
  onClose(): void {
    this.dialogRef.close();
  }

  onEdit(): void {
    this.showNotification('Ouverture du formulaire d\'édition...', 'info');
    this.dialogRef.close({ action: 'edit', card: this.card });
  }

  onBlock(): void {
    const confirmed = confirm(
      `Bloquer la carte ${this.maskCardNumber(this.card.card_number)} ?\n\n` +
      `Porteur: ${this.getCardHolderName()}\n` +
      `Cette action empêchera toute transaction.`
    );

    if (confirmed) {
      this.showNotification('Blocage de la carte en cours...', 'warning');
      this.dialogRef.close({ action: 'block', card: this.card });
    }
  }

  onUnblock(): void {
    if (this.currentUserRole !== 'admin') {
      this.showNotification('Action réservée aux administrateurs', 'error');
      return;
    }

    const confirmed = confirm(
      `Débloquer la carte ${this.maskCardNumber(this.card.card_number)} ?\n\n` +
      `Porteur: ${this.getCardHolderName()}`
    );

    if (confirmed) {
      this.showNotification('Déblocage de la carte en cours...', 'success');
      this.dialogRef.close({ action: 'unblock', card: this.card });
    }
  }

  onRecharge(): void {
    this.showNotification('Ouverture du module de rechargement...', 'info');
    this.dialogRef.close({ action: 'recharge', card: this.card });
  }

  onRenew(): void {
    const confirmed = confirm(
      `Renouveler la carte ${this.maskCardNumber(this.card.card_number)} ?\n\n` +
      'Une nouvelle date d\'expiration sera générée.'
    );

    if (confirmed) {
      this.showNotification('Renouvellement de la carte en cours...', 'info');
      this.dialogRef.close({ action: 'renew', card: this.card });
    }
  }

  onDelete(): void {
    const confirmed = confirm(
      `⚠️ ATTENTION - Suppression définitive\n\n` +
      `Êtes-vous sûr de vouloir supprimer la carte :\n` +
      `${this.maskCardNumber(this.card.card_number)} ?\n\n` +
      `Porteur: ${this.getCardHolderName()}\n` +
      `Solde: ${this.formatBalance(this.card.balance)}\n\n` +
      `Cette action est irréversible !`
    );

    if (confirmed) {
      this.showNotification('Suppression de la carte en cours...', 'error');
      this.dialogRef.close({ action: 'delete', card: this.card });
    }
  }

  // ===== FONCTIONNALITÉS AVANCÉES =====
  exportCardData(): void {
    this.showNotification('Export des données de la carte en cours...', 'info');

    // Simulation d'export
    setTimeout(() => {
      const cardData = {
        card: this.card,
        transactions: this.transactions,
        activityLogs: this.activityLogs,
        securityEvents: this.securityEvents,
        exportDate: new Date().toISOString()
      };

      console.log('Données exportées:', cardData);
      this.showNotification('Export terminé avec succès', 'success');
    }, 2000);
  }

  sendNotificationToHolder(): void {
    const holderName = this.getCardHolderName();
    this.showNotification(`Notification envoyée à ${holderName}`, 'success');

    // Ajouter un log de notification
    const notificationLog: ActivityLog = {
      id: this.activityLogs.length + 1,
      action: 'Notification',
      description: 'Notification envoyée au porteur de carte',
      timestamp: new Date(),
      ip: '192.168.1.200',
      location: 'Dakar, Sénégal'
    };

    this.activityLogs.unshift(notificationLog);
  }

  resetCardLimits(): void {
    const confirmed = confirm(
      `Réinitialiser les limites de la carte ?\n\n` +
      `Les limites par défaut seront appliquées.`
    );

    if (confirmed) {
      this.showNotification('Limites réinitialisées avec succès', 'success');

      // Ajouter un log de réinitialisation
      const resetLog: ActivityLog = {
        id: this.activityLogs.length + 1,
        action: 'Réinitialisation limites',
        description: 'Limites de transaction réinitialisées',
        timestamp: new Date(),
        ip: '192.168.1.200',
        location: 'Dakar, Sénégal'
      };

      this.activityLogs.unshift(resetLog);
    }
  }

  duplicateCard(): void {
    const confirmed = confirm(
      `Créer une carte dupliquée ?\n\n` +
      `Une nouvelle carte avec les mêmes paramètres sera créée.`
    );

    if (confirmed) {
      this.showNotification('Duplication de la carte en cours...', 'info');
      this.dialogRef.close({ action: 'duplicate', card: this.card });
    }
  }

  // ===== STATISTIQUES ET MÉTRIQUES =====
  getCardStats() {
    const totalTransactions = this.transactions.length;
    const completedTransactions = this.transactions.filter(t => t.status === 'completed').length;
    const totalSpent = this.transactions
      .filter(t => t.type === 'debit' && t.status === 'completed')
      .reduce((sum, t) => sum + Math.abs(t.amount), 0);
    const totalReceived = this.transactions
      .filter(t => t.type === 'credit' && t.status === 'completed')
      .reduce((sum, t) => sum + t.amount, 0);

    const unresolvedSecurityEvents = this.securityEvents.filter(e => !e.resolved).length;
    const accountAge = this.calculateAccountAge();
    const lastActivity = this.getLastActivityDays();

    return {
      totalTransactions,
      completedTransactions,
      totalSpent,
      totalReceived,
      successRate: totalTransactions > 0 ? Math.round((completedTransactions / totalTransactions) * 100) : 0,
      unresolvedSecurityEvents,
      accountAge,
      lastActivity,
      averageTransactionAmount: completedTransactions > 0 ? Math.round(totalSpent / completedTransactions) : 0
    };
  }

  private calculateAccountAge(): number {
    if (!this.card.created_at) return 0;
    const diffTime = Math.abs(new Date().getTime() - this.card.created_at.getTime());
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  }

  private getLastActivityDays(): number {
    if (this.activityLogs.length === 0) return -1;
    const lastActivity = this.activityLogs[0].timestamp;
    const diffTime = Math.abs(new Date().getTime() - lastActivity.getTime());
    return Math.floor(diffTime / (1000 * 60 * 60 * 24));
  }

  // ===== MÉTHODES DE FILTRAGE ET AFFICHAGE =====
  getTransactionsByType(type: 'credit' | 'debit'): Transaction[] {
    return this.transactions.filter(t => t.type === type);
  }

  getRecentTransactions(days: number = 7): Transaction[] {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - days);
    return this.transactions.filter(t => t.created_at >= cutoffDate);
  }

  getSecurityEventsByType(type: SecurityEvent['type']): SecurityEvent[] {
    return this.securityEvents.filter(e => e.type === type);
  }

  getUnresolvedSecurityEvents(): SecurityEvent[] {
    return this.securityEvents.filter(e => !e.resolved);
  }

  getActivityLogsByAction(action: string): ActivityLog[] {
    return this.activityLogs.filter(log =>
      log.action.toLowerCase().includes(action.toLowerCase())
    );
  }

  // ===== UTILITAIRES D'AFFICHAGE =====
  getTransactionIcon(transaction: Transaction): string {
    if (transaction.type === 'credit') {
      return 'add_circle';
    } else {
      switch (transaction.description.toLowerCase()) {
        case 'paiement':
        case 'achat':
          return 'payment';
        case 'retrait':
          return 'money';
        case 'consultation':
          return 'local_hospital';
        default:
          return 'remove_circle';
      }
    }
  }

  getTransactionColor(transaction: Transaction): string {
    switch (transaction.status) {
      case 'completed':
        return transaction.type === 'credit' ? 'success' : 'primary';
      case 'pending':
        return 'warning';
      case 'failed':
        return 'error';
      default:
        return 'basic';
    }
  }

  getActivityIcon(log: ActivityLog): string {
    switch (log.action.toLowerCase()) {
      case 'paiement':
        return 'payment';
      case 'rechargement':
        return 'account_balance_wallet';
      case 'consultation':
        return 'visibility';
      case 'modification':
        return 'edit';
      case 'blocage':
      case 'tentative blocage':
        return 'block';
      case 'notification':
        return 'notifications';
      default:
        return 'info';
    }
  }

  getSecurityEventIcon(event: SecurityEvent): string {
    switch (event.type) {
      case 'login':
        return 'login';
      case 'payment':
        return 'payment';
      case 'block':
        return 'block';
      case 'unblock':
        return 'check_circle';
      case 'limit_change':
        return 'tune';
      case 'suspicious':
        return 'warning';
      default:
        return 'security';
    }
  }

  getSeverityColor(severity: SecurityEvent['severity']): string {
    switch (severity) {
      case 'low':
        return 'primary';
      case 'medium':
        return 'accent';
      case 'high':
        return 'warn';
      default:
        return 'basic';
    }
  }

  // ===== PERMISSIONS ET SÉCURITÉ =====
  canEditCard(): boolean {
    if (this.currentUserRole === 'admin') return true;
    // L'utilisateur peut éditer sa propre carte
    return this.card.user_id === this.getCurrentUserId();
  }

  canDeleteCard(): boolean {
    return this.currentUserRole === 'admin';
  }

  canBlockCard(): boolean {
    if (this.currentUserRole === 'admin') return true;
    return this.card.user_id === this.getCurrentUserId() && this.card.status === 'activated';
  }

  canUnblockCard(): boolean {
    return this.currentUserRole === 'admin' && this.card.status === 'blocked';
  }

  canRechargeCard(): boolean {
    return this.currentUserRole === 'admin' && this.canPerformTransaction();
  }

  canRenewCard(): boolean {
    return this.currentUserRole === 'admin' && this.isExpired();
  }

  private getCurrentUserId(): number {
    // À remplacer par votre service d'authentification
    return 1; // Simulé
  }

  // ===== MÉTHODES PRIVÉES =====
  private logViewAction(): void {
    if (!this.card) return;

    // Ajouter un log de consultation
    const viewLog: ActivityLog = {
      id: this.activityLogs.length + 1,
      action: 'Consultation détaillée',
      description: 'Détails de la carte consultés depuis le dashboard',
      timestamp: new Date(),
      ip: '192.168.1.200',
      userAgent: navigator.userAgent,
      location: 'Dakar, Sénégal'
    };

    this.activityLogs.unshift(viewLog);
  }

  private showNotification(message: string, type: 'success' | 'error' | 'warning' | 'info'): void {
    const config = {
      duration: 4000,
      horizontalPosition: 'end' as const,
      verticalPosition: 'top' as const,
      panelClass: [`fajma-snackbar-${type}`]
    };

    this.snackBar.open(message, 'Fermer', config);
  }

  // ===== MÉTHODES POUR QR CODE =====
  generateQRCode(): string {
    const data = this.generateQRData();
    // Retourne une URL de QR Code via une API publique pour la démo
    return `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(data)}`;
  }

  copyQRData(): void {
    const data = this.generateQRData();
    navigator.clipboard.writeText(data).then(() => {
      this.showNotification('Données QR copiées dans le presse-papiers', 'success');
    }).catch(() => {
      this.showNotification('Erreur lors de la copie', 'error');
    });
  }

  // ===== MÉTHODES DE CONTACT =====
  openEmailClient(): void {
    if (this.card.user?.email) {
      const subject = encodeURIComponent(`Fajma - Carte ${this.maskCardNumber(this.card.card_number)}`);
      const body = encodeURIComponent(`Bonjour ${this.card.user.first_name},\n\n`);
      window.open(`mailto:${this.card.user.email}?subject=${subject}&body=${body}`);
    } else {
      this.showNotification('Aucun email disponible', 'warning');
    }
  }

  copyCardInfo(info: string): void {
    let text = '';
    switch (info) {
      case 'number':
        text = this.card.card_number;
        break;
      case 'holder':
        text = this.getCardHolderName();
        break;
      case 'email':
        text = this.card.user?.email || '';
        break;
      default:
        return;
    }

    navigator.clipboard.writeText(text).then(() => {
      this.showNotification(`${info} copié dans le presse-papiers`, 'success');
    }).catch(() => {
      this.showNotification(`Erreur lors de la copie de ${info}`, 'error');
    });
  }
}