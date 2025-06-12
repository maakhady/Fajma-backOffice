// src/app/features/providers-fajma/components/provider-detail/provider-detail.component.ts
import { Component, Inject, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatDialogModule, MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatTabsModule } from '@angular/material/tabs';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatChipsModule } from '@angular/material/chips';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatMenuModule } from '@angular/material/menu';
import { MatBadgeModule } from '@angular/material/badge';
import { MatDividerModule } from '@angular/material/divider';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Subject, takeUntil } from 'rxjs';

import { Provider, ProviderUtils } from '../../../../core/models/provider';

// Interfaces pour les données complémentaires
export interface Transaction {
  id: number;
  description: string;
  amount: number;
  type: 'credit' | 'debit';
  status: 'completed' | 'pending' | 'failed';
  reference?: string;
  created_at: Date;
}

export interface ActivityLog {
  id: number;
  action: string;
  description: string;
  timestamp: Date;
  user_name?: string;
}

export interface ProviderDetailDialogData {
  provider: Provider;
  transactions?: Transaction[];
  activityLogs?: ActivityLog[];
  userRole?: string;
}

@Component({
  selector: 'app-provider-detail',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatDialogModule,
    MatTabsModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatChipsModule,
    MatTooltipModule,
    MatFormFieldModule,
    MatInputModule,
    MatCheckboxModule,
    MatMenuModule,
    MatBadgeModule,
    MatDividerModule
  ],
  templateUrl: './provider-detail.component.html',
  styleUrls: ['./provider-detail.component.css']
})
export class ProviderDetailComponent implements OnInit, OnDestroy {

  private destroy$ = new Subject<void>();

  // Données du prestataire
  provider: Provider;
  transactions: Transaction[] = [];
  activityLogs: ActivityLog[] = [];
  userRole = 'admin';

  // États UI
  validationNotes = '';
  isLoading = false;

  // Référence à Math pour le template
  Math = Math;

  constructor(
    public dialogRef: MatDialogRef<ProviderDetailComponent>,
    @Inject(MAT_DIALOG_DATA) public data: ProviderDetailDialogData,
    private snackBar: MatSnackBar
  ) {
    this.provider = data.provider;
    this.transactions = data.transactions || this.generateMockTransactions();
    this.activityLogs = data.activityLogs || this.generateMockActivityLogs();
    this.userRole = data.userRole || 'admin';
  }

  ngOnInit(): void {
    this.loadProviderData();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  // ========================
  // CHARGEMENT DES DONNÉES
  // ========================

  loadProviderData(): void {
    // En production, charger les données depuis le service
    console.log('Chargement des données pour le prestataire:', this.provider.id);
  }

  // ========================
  // MÉTHODES UTILITAIRES DU MODÈLE
  // ========================

  getTypeLabel(type: string): string {
    return ProviderUtils.getTypeLabel(type);
  }

  getTypeColor(type: string): string {
    return ProviderUtils.getTypeColor(type);
  }

  getTypeIcon(type: string): string {
    return ProviderUtils.getTypeIcon(type);
  }

  getStatusText(status: string): string {
    return ProviderUtils.getStatusText(status);
  }

  getStatusColor(status: string): string {
    return ProviderUtils.getStatusColor(status);
  }

  getStatusIcon(status: string): string {
    return ProviderUtils.getStatusIcon(status);
  }

  formatCommissionRate(rate: number): string {
    return ProviderUtils.formatCommissionRate(rate);
  }

  formatDate(date: Date | null): string {
    return ProviderUtils.formatDate(date);
  }

  formatDateTime(date: Date): string {
    return new Intl.DateTimeFormat('fr-FR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(new Date(date));
  }

  formatCurrency(amount: number): string {
    return new Intl.NumberFormat('fr-FR', {
      style: 'currency',
      currency: 'XOF',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
      notation: 'compact',
      compactDisplay: 'short'
    }).format(amount);
  }

  getAbsoluteAmount(amount: number): number {
    return Math.abs(amount);
  }

  // ========================
  // INFORMATIONS DU PRESTATAIRE
  // ========================

  getProviderInitials(): string {
    return ProviderUtils.getInitials(this.provider);
  }

  getUserFullName(): string {
    if (!this.provider.user) return 'Non défini';
    return `${this.provider.user.first_name} ${this.provider.user.last_name}`;
  }

  // ========================
  // STATISTIQUES DU PRESTATAIRE
  // ========================

  getProviderStats(): any {
    const totalTransactions = this.provider.transaction_count || 0;
    const monthlyRevenue = this.provider.monthly_revenue || 0;
    const createdDate = new Date(this.provider.created_at);
    const today = new Date();
    const accountAge = Math.floor((today.getTime() - createdDate.getTime()) / (1000 * 60 * 60 * 24));
    
    let lastActivity = 0;
    if (this.provider.last_transaction_at) {
      const lastTransactionDate = new Date(this.provider.last_transaction_at);
      lastActivity = Math.floor((today.getTime() - lastTransactionDate.getTime()) / (1000 * 60 * 60 * 24));
    }

    const averageTransaction = totalTransactions > 0 ? monthlyRevenue / totalTransactions : 0;
    const rating = this.calculateProviderRating();

    return {
      totalTransactions,
      monthlyRevenue,
      accountAge,
      lastActivity,
      averageTransaction: this.formatCurrency(averageTransaction),
      rating: rating.toFixed(1)
    };
  }

  calculateProviderRating(): number {
    // Calcul simplifié de la note basée sur les performances
    let rating = 3.0; // Note de base

    // Bonus pour l'activité récente
    if (this.provider.last_transaction_at) {
      const daysSinceLastTransaction = Math.floor(
        (new Date().getTime() - new Date(this.provider.last_transaction_at).getTime()) / (1000 * 60 * 60 * 24)
      );
      if (daysSinceLastTransaction <= 7) rating += 1.0;
      else if (daysSinceLastTransaction <= 30) rating += 0.5;
    }

    // Bonus pour le volume de transactions
    const transactionCount = this.provider.transaction_count || 0;
    if (transactionCount > 100) rating += 0.5;
    if (transactionCount > 500) rating += 0.5;

    // Limite à 5.0
    return Math.min(rating, 5.0);
  }

  // ========================
  // STATISTIQUES DES TRANSACTIONS
  // ========================

  getTransactionStats(): any {
    const completedTransactions = this.transactions.filter(t => t.status === 'completed');
    const totalReceived = completedTransactions
      .filter(t => t.type === 'credit')
      .reduce((sum, t) => sum + t.amount, 0);
    
    const totalCommission = totalReceived * (this.provider.commission_rate / 100);
    const transactionCount = completedTransactions.length;

    return {
      totalReceived,
      totalCommission,
      transactionCount
    };
  }

  // ========================
  // ICÔNES ET COULEURS DES TRANSACTIONS
  // ========================

  getTransactionIcon(transaction: Transaction): string {
    switch (transaction.type) {
      case 'credit':
        return 'add_circle';
      case 'debit':
        return 'remove_circle';
      default:
        return 'account_balance_wallet';
    }
  }

  getTransactionColor(transaction: Transaction): string {
    switch (transaction.status) {
      case 'completed':
        return transaction.type === 'credit' ? 'success' : 'info';
      case 'pending':
        return 'warning';
      case 'failed':
        return 'error';
      default:
        return 'default';
    }
  }

  // ========================
  // ICÔNES D'ACTIVITÉ
  // ========================

  getActivityIcon(log: ActivityLog): string {
    const action = log.action.toLowerCase();
    
    if (action.includes('créé') || action.includes('ajouté')) return 'add_circle';
    if (action.includes('modifié') || action.includes('mis à jour')) return 'edit';
    if (action.includes('approuvé') || action.includes('validé')) return 'check_circle';
    if (action.includes('rejeté') || action.includes('refusé')) return 'cancel';
    if (action.includes('activé')) return 'play_arrow';
    if (action.includes('désactivé')) return 'pause';
    if (action.includes('supprimé')) return 'delete';
    if (action.includes('transaction')) return 'receipt';
    if (action.includes('notification')) return 'notifications';
    if (action.includes('connexion')) return 'login';
    
    return 'info';
  }

  // ========================
  // GÉNÉRATION QR CODE
  // ========================

  generateQRCode(): string {
    // En production, générer un vrai QR code
    const qrData = {
      provider_id: this.provider.id,
      name: this.provider.structure_name,
      type: this.provider.provider_type
    };
    
    // URL simulée pour le QR code
    return `https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(JSON.stringify(qrData))}`;
  }

  // ========================
  // PERMISSIONS SELON LE RÔLE
  // ========================

  canEditProvider(): boolean {
    if (this.userRole === 'admin') return true;
    return this.provider.user_id === this.getCurrentUserId();
  }

  canDeleteProvider(): boolean {
    return this.userRole === 'admin';
  }

  canApproveProvider(): boolean {
    return this.userRole === 'admin' && this.provider.status === 'pending';
  }

  canDeactivateProvider(): boolean {
    return this.userRole === 'admin' && this.provider.status === 'active';
  }

  canActivateProvider(): boolean {
    return this.userRole === 'admin' && this.provider.status === 'inactive';
  }

  // ========================
  // ACTIONS PRINCIPALES
  // ========================

  onClose(): void {
    this.dialogRef.close();
  }

  onEdit(): void {
    this.dialogRef.close({ action: 'edit', provider: this.provider });
  }

  onApprove(): void {
    this.approveProvider();
  }

  onActivate(): void {
    this.activateProvider();
  }

  onDeactivate(): void {
    this.deactivateProvider();
  }

  onDelete(): void {
    this.deleteProvider();
  }

  // ========================
  // ACTIONS DE VALIDATION
  // ========================

  approveProvider(): void {
    const confirmed = confirm(
      `Approuver le prestataire "${this.provider.structure_name}" ?`
    );

    if (confirmed) {
      this.provider.status = 'active';
      this.provider.updated_at = new Date();
      
      this.addActivityLog('Prestataire approuvé', 'Le prestataire a été approuvé et activé dans le système.');
      this.showNotification('Prestataire approuvé avec succès', 'success');
      this.dialogRef.close({ action: 'approve', provider: this.provider });
    }
  }

  rejectProvider(): void {
    const confirmed = confirm(
      `Rejeter le prestataire "${this.provider.structure_name}" ?\n\n` +
      `Cette action supprimera définitivement cette demande.`
    );

    if (confirmed) {
      this.addActivityLog('Prestataire rejeté', `Demande rejetée. Notes: ${this.validationNotes || 'Aucune note'}`);
      this.showNotification('Prestataire rejeté', 'warning');
      this.dialogRef.close({ action: 'reject', provider: this.provider });
    }
  }

  activateProvider(): void {
    this.provider.status = 'active';
    this.provider.updated_at = new Date();
    
    this.addActivityLog('Prestataire activé', 'Le prestataire a été réactivé dans le système.');
    this.showNotification('Prestataire activé avec succès', 'success');
  }

  deactivateProvider(): void {
    this.provider.status = 'inactive';
    this.provider.updated_at = new Date();
    
    this.addActivityLog('Prestataire désactivé', 'Le prestataire a été désactivé temporairement.');
    this.showNotification('Prestataire désactivé', 'info');
  }

  deleteProvider(): void {
    const confirmed = confirm(
      `⚠️ Supprimer définitivement le prestataire ?\n\n` +
      `${this.provider.structure_name}\n\n` +
      `Cette action est irréversible !`
    );

    if (confirmed) {
      this.addActivityLog('Prestataire supprimé', 'Le prestataire a été supprimé définitivement du système.');
      this.showNotification('Prestataire supprimé', 'error');
      this.dialogRef.close({ action: 'delete', provider: this.provider });
    }
  }

  // ========================
  // ACTIONS UTILITAIRES
  // ========================

  copyProviderInfo(type: 'name' | 'email' | 'phone'): void {
    let textToCopy = '';
    
    switch (type) {
      case 'name':
        textToCopy = this.provider.structure_name;
        break;
      case 'email':
        textToCopy = this.provider.email || '';
        break;
      case 'phone':
        textToCopy = this.provider.phone || '';
        break;
    }

    if (textToCopy) {
      navigator.clipboard.writeText(textToCopy).then(() => {
        this.showNotification('Information copiée', 'success');
      }).catch(() => {
        this.showNotification('Erreur lors de la copie', 'error');
      });
    }
  }

  copyQRData(): void {
    const qrData = {
      provider_id: this.provider.id,
      name: this.provider.structure_name,
      type: this.provider.provider_type
    };
    
    navigator.clipboard.writeText(JSON.stringify(qrData, null, 2)).then(() => {
      this.showNotification('Données QR copiées', 'success');
    }).catch(() => {
      this.showNotification('Erreur lors de la copie', 'error');
    });
  }

  openEmailClient(): void {
    if (this.provider.email) {
      window.open(`mailto:${this.provider.email}`, '_blank');
    }
  }

  callProvider(): void {
    if (this.provider.phone) {
      window.open(`tel:${this.provider.phone}`, '_blank');
    }
  }

  openMaps(): void {
    const address = encodeURIComponent(this.provider.address);
    window.open(`https://www.google.com/maps/search/?api=1&query=${address}`, '_blank');
  }

  viewUserProfile(): void {
    if (this.provider.user) {
      console.log('Voir le profil de l\'utilisateur:', this.provider.user.id);
      // En production, naviguer vers le profil utilisateur
    }
  }

  // ========================
  // ACTIONS AVANCÉES
  // ========================

  duplicateProvider(): void {
    const providerCopy = {
      ...this.provider,
      id: 0, // Nouvel ID sera généré
      structure_name: `${this.provider.structure_name} (Copie)`,
      status: 'pending' as const,
      created_at: new Date(),
      updated_at: new Date()
    };

    this.dialogRef.close({ action: 'duplicate', provider: providerCopy });
  }

  sendNotificationToProvider(): void {
    console.log('Envoyer notification au prestataire:', this.provider.id);
    this.showNotification('Notification envoyée au prestataire', 'success');
  }

  viewTransactions(): void {
    console.log('Voir toutes les transactions du prestataire:', this.provider.id);
    // En production, naviguer vers la liste complète des transactions
  }

  exportProviderData(): void {
    const exportData = {
      provider: this.provider,
      transactions: this.transactions,
      statistics: this.getProviderStats(),
      exportDate: new Date().toISOString()
    };

    const dataStr = JSON.stringify(exportData, null, 2);
    const dataUri = 'data:application/json;charset=utf-8,'+ encodeURIComponent(dataStr);
    const fileName = `prestataire_${this.provider.id}_${new Date().toISOString().split('T')[0]}.json`;

    const linkElement = document.createElement('a');
    linkElement.setAttribute('href', dataUri);
    linkElement.setAttribute('download', fileName);
    linkElement.click();

    this.showNotification('Données exportées avec succès', 'success');
  }

  // ========================
  // MÉTHODES UTILITAIRES PRIVÉES
  // ========================

  private getCurrentUserId(): number {
    // À remplacer par votre service d'authentification
    return 1; // Simulé
  }

  private addActivityLog(action: string, description: string): void {
    const newLog: ActivityLog = {
      id: this.activityLogs.length + 1,
      action,
      description,
      timestamp: new Date(),
      user_name: 'Administrateur' // À remplacer par l'utilisateur actuel
    };

    this.activityLogs.unshift(newLog);
  }

  private showNotification(message: string, type: 'success' | 'error' | 'warning' | 'info'): void {
    this.snackBar.open(message, 'Fermer', {
      duration: 4000,
      horizontalPosition: 'end',
      verticalPosition: 'top',
      panelClass: [`fajma-snackbar-${type}`]
    });
  }

  // ========================
  // GÉNÉRATION DE DONNÉES SIMULÉES
  // ========================

  private generateMockTransactions(): Transaction[] {
    const transactions: Transaction[] = [];
    const now = new Date();

    for (let i = 0; i < 15; i++) {
      const date = new Date(now.getTime() - (i * 24 * 60 * 60 * 1000 * Math.random() * 30));
      const isCredit = Math.random() > 0.3; // 70% de chances d'être un crédit
      const amount = Math.floor(Math.random() * 500000) + 10000; // Entre 10,000 et 510,000 XOF

      transactions.push({
        id: i + 1,
        description: isCredit 
          ? `Paiement consultation ${this.provider.provider_type === 'prestataire_sante' ? 'médicale' : 'financière'}`
          : `Commission FAJMA - Transaction ${i + 1}`,
        amount: isCredit ? amount : amount * (this.provider.commission_rate / 100),
        type: isCredit ? 'credit' : 'debit',
        status: Math.random() > 0.1 ? 'completed' : (Math.random() > 0.5 ? 'pending' : 'failed'),
        reference: `REF${Date.now()}${i}`,
        created_at: date
      });
    }

    return transactions.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }

  private generateMockActivityLogs(): ActivityLog[] {
    const activities = [
      'Prestataire créé dans le système',
      'Informations de contact mises à jour',
      'Statut modifié en attente de validation',
      'Document d\'identité téléchargé',
      'Première transaction effectuée'
    ];

    const logs: ActivityLog[] = [];
    const now = new Date();

    activities.forEach((activity, index) => {
      const date = new Date(now.getTime() - ((activities.length - index) * 24 * 60 * 60 * 1000));
      
      logs.push({
        id: index + 1,
        action: activity,
        description: `${activity} le ${this.formatDate(date)}`,
        timestamp: date,
        user_name: index === 0 ? this.getUserFullName() : 'Administrateur'
      });
    });

    return logs.reverse(); // Plus récent en premier
  }
}