// src/app/features/providers-fajma/components/provider-detail/provider-detail.component.ts - VERSION UNIFORMISÉE
import { Component, Inject, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatDialogModule, MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatTabsModule } from '@angular/material/tabs';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatChipsModule } from '@angular/material/chips';
import { MatDividerModule } from '@angular/material/divider';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatBadgeModule } from '@angular/material/badge';
import { Subject, of } from 'rxjs';
import { takeUntil, catchError, finalize } from 'rxjs/operators';

import { Provider, ProviderUtils } from '../../../../core/models/provider';
import { ProviderService, LogEntry } from '../../services/provider.service';

// --- INTERFACES LOCALES ---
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
  context?: 'active' | 'inactive' | 'archived'; // Contexte pour les actions
}

@Component({
  selector: 'app-provider-detail',
  standalone: true,
  imports: [
    CommonModule, MatDialogModule, MatTabsModule, MatCardModule, MatButtonModule,
    MatIconModule, MatChipsModule, MatDividerModule, MatProgressSpinnerModule,
    MatBadgeModule
  ],
  templateUrl: './provider-detail.component.html',
  styleUrls: ['./provider-detail.component.css']
})
export class ProviderDetailComponent implements OnInit, OnDestroy {

  private destroy$ = new Subject<void>();

  provider: Provider;
  context: 'active' | 'inactive' | 'archived';
  transactions: Transaction[] = [];
  activityLogs: ActivityLog[] = [];
  isLoadingDetails = false;
  isLoadingHistory = false;

  constructor(
    public dialogRef: MatDialogRef<ProviderDetailComponent>,
    @Inject(MAT_DIALOG_DATA) public data: ProviderDetailDialogData,
    private snackBar: MatSnackBar,
    private providerService: ProviderService
  ) {
    this.provider = data.provider;
    this.context = data.context || 'active';
  }

  ngOnInit(): void {
    // Les données essentielles sont déjà passées, nous chargeons les données additionnelles
    this.loadProviderHistory();
    // Idéalement, les transactions seraient aussi chargées ici si elles ne sont pas dans l'objet initial
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  loadProviderHistory(): void {
    this.isLoadingHistory = true;
    this.providerService.getHistory(this.provider.id).pipe(
      takeUntil(this.destroy$),
      catchError(error => {
        console.error("Erreur lors du chargement de l'historique:", error);
        this.showNotification("Impossible de charger l'historique", 'error');
        return of([]); // Retourner un tableau vide en cas d'erreur
      }),
      finalize(() => { this.isLoadingHistory = false; })
    ).subscribe(history => {
      this.activityLogs = this.convertLogEntriesToActivityLogs(history);
    });
  }

  private convertLogEntriesToActivityLogs(logs: LogEntry[]): ActivityLog[] {
    return logs.map(log => ({
      id: log.id,
      action: log.action,
      description: log.description || log.action,
      timestamp: new Date(log.created_at),
      user_name: `Utilisateur ${log.user_id || 'Système'}`
    })).sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
  }

  // ========================
  // ACTIONS DE LA MODALE
  // ========================
  onClose(): void {
    this.dialogRef.close();
  }

  onEdit(): void {
    this.dialogRef.close({ type: 'edit', provider: this.provider });
  }

  onActivate(): void {
    this.dialogRef.close({ type: 'activate', provider: this.provider });
  }

  onDeactivate(): void {
    this.dialogRef.close({ type: 'deactivate', provider: this.provider });
  }

  onDelete(): void {
    this.dialogRef.close({ type: 'delete', provider: this.provider });
  }

  // ========================
  // PERMISSIONS D'AFFICHAGE DES BOUTONS
  // ========================
  canEditProvider(): boolean {
    return this.context !== 'archived';
  }

  canDeleteProvider(): boolean {
    return this.context === 'active' || this.context === 'inactive';
  }

  canDeactivateProvider(): boolean {
    return this.context === 'active' && this.provider.status === 'active';
  }

  canActivateProvider(): boolean {
    return this.context === 'inactive' || (this.context === 'active' && this.provider.status === 'inactive');
  }


  // ========================
  // MÉTHODES D'AFFICHAGE ET UTILITAIRES
  // ========================
  getTypeLabel = (type: string) => ProviderUtils.getTypeLabel(type);
  getTypeIcon = (type: string) => ProviderUtils.getTypeIcon(type);
  getStatusText = (status: string) => ProviderUtils.getStatusText(status);
  getStatusIcon = (status: string) => ProviderUtils.getStatusIcon(status);

  getStatusColor(status: string): string {
    const s = status.toLowerCase();
    if (s === 'active') return 'success';
    if (s === 'pending') return 'warning';
    return 'error'; // inactive
  }
  
  formatCommissionRate = (rate: number | null | undefined) => ProviderUtils.formatCommissionRate(rate);

 formatDate = (date: Date | string | null | undefined): string => {
  if (!date) {
    return 'Non défini';
  }
  return ProviderUtils.formatDate(date);
};
  
  formatDateTime(date: Date | string): string {
    return new Intl.DateTimeFormat('fr-FR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(date));
  }
  
  formatCurrency(amount: number): string {
    return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'XOF' }).format(amount);
  }

  getUserFullName(): string {
    if (!this.provider.user) return 'Non assigné';
    return `${this.provider.user.first_name} ${this.provider.user.last_name}`;
  }

  getTransactionIcon(tx: Transaction): string {
    return tx.type === 'credit' ? 'arrow_upward' : 'arrow_downward';
  }

  getTransactionColor(tx: Transaction): string {
    if (tx.status === 'failed') return 'error';
    if (tx.status === 'pending') return 'warning';
    return tx.type === 'credit' ? 'success' : 'info';
  }

  getActivityIcon(log: ActivityLog): string {
    const action = log.action.toLowerCase();
    if (action.includes('créé')) return 'add_circle';
    if (action.includes('modifié')) return 'edit';
    if (action.includes('activé')) return 'check_circle';
    if (action.includes('désactivé')) return 'pause';
    if (action.includes('supprimé')) return 'delete';
    return 'info';
  }

  private showNotification(message: string, type: 'success' | 'error' | 'warning'): void {
    this.snackBar.open(message, 'Fermer', {
      duration: 3000,
      panelClass: [`fajma-snackbar-${type}`]
    });
  }
}