// src/app/features/users/components/user-detail/user-detail.component.ts - VERSION CORRIGÉE ET DYNAMIQUE
import { Component, Inject, OnInit, OnDestroy } from '@angular/core';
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
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Subject, takeUntil, of } from 'rxjs';
import { catchError } from 'rxjs/operators';

import { User, UserUtils } from '../../../../core/models/user';
import { UserService, UserHistoryResponse } from '../../services/user.service';

import Swal from 'sweetalert2';

// --- INTERFACES ---
export interface UserDetailData {
  user: User;
  context?: 'active' | 'inactive' | 'archived' | 'deleted';
}

export interface ActivityLog {
  id: number;
  action: string;
  description: string;
  timestamp: Date | string;
  ip: string;
}

export interface ApiActivityLog {
  id: number;
  action: string;
  description: string;
  created_at: string;
  ip_address: string | null;
}

export interface Permission {
  name: string;
  granted: boolean;
  category?: string;
}

export interface Card {
  id: number;
  card_number: string;
  type_card: 'virtual' | 'physical';
  status: 'activated' | 'deactivated' | 'lost' | 'stolen';
  balance: string;
  expires_at: string;
}

export interface Transaction {
  id: number;
  amount: string;
  transaction_date: string;
  transactionType?: { display_name?: string };
  paymentStatus?: { name?: string; display_name?: string };
}
// --- FIN INTERFACES ---

@Component({
  selector: 'app-user-detail',
  standalone: true,
  imports: [
    CommonModule, MatDialogModule, MatButtonModule, MatIconModule, MatCardModule,
    MatChipsModule, MatDividerModule, MatTabsModule, MatListModule, MatBadgeModule,
    MatTooltipModule, MatSnackBarModule, MatProgressSpinnerModule
  ],
  templateUrl: './user-detail.component.html',
  styleUrls: ['./user-detail.component.css']
})
export class UserDetailComponent implements OnInit, OnDestroy {
  user: User;
  context: 'active' | 'inactive' | 'archived' | 'deleted' = 'active';
  isLoading = false;
  isLoadingActivity = false; // Propriété ajoutée
  private destroy$ = new Subject<void>();

// Determiner les actions 
  canEdit = false;
  canActivate = false;
  canSuspend = false;
  canArchive = false;
  canRestore = false;
  canForceDelete = false;
  canViewLogs = false;

  activityLogs: ActivityLog[] = [];
  cards: Card[] = [];
  transactions: Transaction[] = [];


  constructor(
    public dialogRef: MatDialogRef<UserDetailComponent>,
    @Inject(MAT_DIALOG_DATA) public data: UserDetailData,
    private snackBar: MatSnackBar,
    private userService: UserService
  ) {
    this.user = data.user;
    this.context = data.context || 'active';
  }

  ngOnInit(): void {
    if (!this.user) {
      this.showNotification('Aucune donnée utilisateur reçue.', 'error');
      this.dialogRef.close();
      return;
    }
    this.determineAvailableActions();
    this.loadUserWalletAndHistory();
    this.adaptPermissionsByRole();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private loadUserWalletAndHistory(): void {
    this.isLoading = true;
    this.isLoadingActivity = true;
    this.userService.getUserHistory(this.user.id)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response: UserHistoryResponse) => {
          this.activityLogs = response.logs.map((log: ApiActivityLog) => ({
            id: log.id,
            action: log.action,
            description: log.description,
            timestamp: log.created_at,
            ip: log.ip_address || 'N/A'
          })).sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
          
          this.cards = response.cards || [];
          this.transactions = response.transactions || [];
          this.isLoading = false;
          this.isLoadingActivity = false;
        },
        error: (err) => {
          console.error("Erreur lors du chargement des données:", err);
          this.showNotification("Impossible de charger les données de l'utilisateur.", 'error');
          this.isLoading = false;
          this.isLoadingActivity = false;
        }
      });
  }

  // ===== ACTIONS DE LA MODAL =====
  onClose(): void {
    this.dialogRef.close();
  }

  private onAction(actionType: 'edit' | 'activate' | 'suspend' | 'archive'): void {
  const emitActionType = actionType === 'archive' ? 'delete' : actionType;


   switch (actionType) {
    case 'suspend':
      this.confirmSuspend();
      break;
    case 'archive':
      this.confirmArchive();
      break;
    default:
      // Pour edit et activate, on ferme directement avec l'action
      this.dialogRef.close({ type: emitActionType, user: this.user });
  }
}

onEdit(): void {
  this.onAction('edit');
}

onActivate(): void {
  this.onAction('activate');
}

onSuspend(): void {
  this.onAction('suspend');
}

onDelete(): void {
  this.onAction('archive');
}

onRestore(): void {
  this.dialogRef.close({ type: 'restore', user: this.user });
}

onForceDelete(): void {
  this.confirmForceDelete();
}

onViewLogs(): void {
  this.dialogRef.close({ type: 'viewLogs', user: this.user });
}


private determineAvailableActions(): void {
  // Réinitialiser toutes les actions à false
  this.canEdit = false;
  this.canActivate = false;
  this.canSuspend = false;
  this.canArchive = false;
  this.canRestore = false;
  this.canForceDelete = false;
  this.canViewLogs = false;

  switch (this.context) {
    case 'active':
      this.canEdit = true;
      // Ne montrer "Activer" que si l'utilisateur est inactif
      this.canActivate = !this.user.is_active;
      // Ne montrer "Suspendre" que si l'utilisateur est actif
      this.canSuspend = this.user.is_active;
      this.canArchive = true;
      break;

    case 'inactive':
      this.canEdit = true;
      // En mode inactive, on peut toujours activer
      this.canActivate = true;
      this.canArchive = true;
      break;

    case 'archived':
      // ✅ CHANGEMENT ICI : Pas de modification pour un utilisateur archivé
      this.canEdit = false; // ❌ On ne peut pas modifier un utilisateur archivé
      this.canRestore = true;
      this.canForceDelete = true;
      break;

    case 'deleted':
      // Mode lecture seule stricte
      this.canViewLogs = true;
      break;

    default:
      // Fallback au cas où un contexte invalide serait passé
      console.warn(`Contexte invalide: ${this.context}, utilisation du mode 'active' par défaut`);
      this.canEdit = true;
      this.canActivate = !this.user.is_active;
      this.canSuspend = this.user.is_active;
      this.canArchive = true;
  }
}

// ✅ Getter pour savoir si on est en mode lecture seule
get isReadOnly(): boolean {
  return this.context === 'deleted';
}

// ✅ Getter pour le titre de la section actions
get actionSectionTitle(): string {
  switch (this.context) {
    case 'archived': return 'Actions sur utilisateur archivé';
    case 'deleted': return 'Consultation utilisateur supprimé';
    case 'inactive': return 'Actions sur utilisateur inactif';
    default: return 'Actions disponibles';
  }
}

private async confirmSuspend(): Promise<void> {
  if (!this.user.is_active) {
    this.showNotificationSwal('Information', 'Cet utilisateur est déjà suspendu', 'info');
    return;
  }

  const result = await Swal.fire({
    title: 'Suspendre l\'utilisateur',
    html: `
      <div style="text-align:center;padding:10px 0;">
        <div style="font-size:3rem;margin-bottom:10px;color:#ff9800;">🚫</div>
        <p>Suspendre <strong>${this.getFullName()}</strong> ?</p>
        <div style="background:#fff3e0;padding:10px;border-radius:8px;margin-top:10px;">
          <small>L'utilisateur ne pourra plus se connecter</small>
        </div>
      </div>
    `,
    confirmButtonText: 'Suspendre',
    cancelButtonText: 'Annuler',
    showCancelButton: true,
    focusCancel: true,
    icon: 'warning',
    buttonsStyling: false,
    customClass: {
      popup: 'fajma-swal-popup',
      title: 'fajma-swal-title',
      confirmButton: 'fajma-btn-accent fajma-swal-confirm',
      cancelButton: 'fajma-btn-primary fajma-swal-cancel'
    },
    showLoaderOnConfirm: true,
    allowOutsideClick: () => !Swal.isLoading(),
    preConfirm: async () => {
      try {
        const result = await this.userService.toggleUserStatus(this.user.id)
          .pipe(
            takeUntil(this.destroy$),
            catchError(error => {
              console.error('Erreur:', error);
              Swal.showValidationMessage(`Erreur: ${error.message || 'Impossible de suspendre'}`);
              return of(null);
            })
          ).toPromise();
        return result;
      } catch (error) {
        Swal.showValidationMessage('Erreur lors de la suspension');
        return null;
      }
    }
  });

  if (result.isConfirmed && result.value) {
    this.showNotificationSwal('Suspendu', 'Utilisateur suspendu avec succès', 'warning');
    this.dialogRef.close({ type: 'suspend', user: result.value });
  }
}
private async confirmArchive(): Promise<void> {
  const result = await Swal.fire({
    title: 'Archiver l\'utilisateur',
    html: `
      <div style="text-align:center;padding:10px 0;">
        <div style="font-size:3rem;margin-bottom:10px;color:#ff9800;">📦</div>
        <p>Archiver <strong>${this.getFullName()}</strong> ?</p>
        <div style="background:#fff3e0;padding:10px;border-radius:8px;margin-top:10px;">
          <small>L'utilisateur sera déplacé dans les archives</small>
        </div>
      </div>
    `,
    confirmButtonText: 'Archiver',
    cancelButtonText: 'Annuler',
    showCancelButton: true,
    focusCancel: true,
    icon: 'warning',
    buttonsStyling: false,
    customClass: {
      popup: 'fajma-swal-popup',
      title: 'fajma-swal-title',
      confirmButton: 'fajma-btn-accent fajma-swal-confirm',
      cancelButton: 'fajma-btn-primary fajma-swal-cancel'
    },
    showLoaderOnConfirm: true,
    allowOutsideClick: () => !Swal.isLoading(),
    preConfirm: async () => {
      try {
        await this.userService.deleteUser(this.user.id)
          .pipe(
            takeUntil(this.destroy$),
            catchError(error => {
              console.error('Erreur:', error);
              Swal.showValidationMessage(`Erreur: ${error.message || 'Impossible d\'archiver'}`);
              return of(null);
            })
          ).toPromise();
        return true;
      } catch (error) {
        Swal.showValidationMessage('Erreur lors de l\'archivage');
        return null;
      }
    }
  });

  if (result.isConfirmed && result.value) {
    this.showNotificationSwal('Archivé', 'Utilisateur archivé avec succès', 'success');
    this.dialogRef.close({ type: 'delete', user: this.user });
  }
}

// ✅ Confirmation pour suppression définitive
private async confirmForceDelete(): Promise<void> {
  const result = await Swal.fire({
    title: 'Suppression définitive',
    html: `
      <div style="text-align:center;padding:10px 0;">
        <div style="font-size:3rem;margin-bottom:10px;color:#f44336;">⚠️</div>
        <p>Supprimer définitivement <strong>${this.getFullName()}</strong> ?</p>
        <div style="background:#ffebee;padding:15px;border-radius:8px;margin-top:10px;">
          <strong style="color:#d32f2f;">ATTENTION :</strong><br>
          <small>Cette action est <strong>IRRÉVERSIBLE</strong>.<br>
          Toutes les données seront perdues à jamais.</small>
        </div>
      </div>
    `,
    confirmButtonText: 'Supprimer définitivement',
    cancelButtonText: 'Annuler',
    showCancelButton: true,
    focusCancel: true,
    icon: 'warning',
    buttonsStyling: false,
    customClass: {
      popup: 'fajma-swal-popup',
      title: 'fajma-swal-title',
      confirmButton: 'fajma-btn-accent fajma-swal-confirm',
      cancelButton: 'fajma-btn-primary fajma-swal-cancel'
    },
    showLoaderOnConfirm: true,
    allowOutsideClick: () => !Swal.isLoading(),
    preConfirm: async () => {
      try {
        const response = await this.userService.forceDeleteUser(this.user.id)
          .pipe(
            takeUntil(this.destroy$),
            catchError(error => {
              console.error('Erreur:', error);
              Swal.showValidationMessage(`Erreur: ${error.message || 'Impossible de supprimer'}`);
              return of(null);
            })
          ).toPromise();
        return response;
      } catch (error) {
        Swal.showValidationMessage('Erreur lors de la suppression définitive');
        return null;
      }
    }
  });

  if (result.isConfirmed && result.value) {
    this.showNotificationSwal('Suppression définitive', 'Utilisateur supprimé définitivement', 'error');
    this.dialogRef.close({ type: 'forceDelete', user: this.user });
  }
}

  // ===== MÉTHODES D'AFFICHAGE ET UTILITAIRES =====
  getFullName(): string { return UserUtils.getFullName(this.user); }
  getStatusColor(): string { return UserUtils.getStatusColor(this.user); }
  getStatusText(): string { return UserUtils.getStatusText(this.user); }
  getRoleLabel(): string { return UserUtils.getRoleLabel(this.user.role); }
  formatPhone(): string { return UserUtils.formatPhone(this.user.phone || ''); }
  getLastLoginText(): string { return UserUtils.getLastLoginText(this.user); }

  formatDate(date: Date | string | null): string {
    if (!date) return 'N/A';
    return UserUtils.formatDate(typeof date === 'string' ? new Date(date) : date);
  }

  formatAmount(amount: string | number): string {
    const numericAmount = typeof amount === 'string' ? parseFloat(amount) : amount;
    return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'XOF' }).format(numericAmount);
  }

  getActionLabel(action: string): string {
    const labels: { [key: string]: string } = { 'create_card': 'Création de carte', 'check_balance': 'Consultation de solde', 'list_users': 'Consultation Liste' };
    return labels[action.toLowerCase()] || action.replace(/_/g, ' ');
  }

  getActionIcon(action: string): string {
    const icons: { [key: string]: string } = { 'create_card': 'add_card', 'check_balance': 'account_balance_wallet', 'list_users': 'people' };
    return icons[action.toLowerCase()] || 'info';
  }

  getActionColor(action: string): string {
    const colors: { [key: string]: string } = { 'create_card': 'primary', 'check_balance': 'accent' };
    return colors[action.toLowerCase()] || 'basic';
  }

  getTransactionStatusColor(status?: string): string {
    if (!status) return 'basic';
    const s = status.toLowerCase();
    if (s === 'completed' || s === 'paid') return 'primary';
    if (s === 'pending' || s === 'processing') return 'accent';
    if (s === 'failed' || s === 'cancelled') return 'warn';
    return 'basic';
  }

  getTransactionStatusIcon(status?: string): string {
    if (!status) return 'info';
    const s = status.toLowerCase();
    if (s === 'completed' || s === 'paid') return 'check_circle';
    if (s === 'pending' || s === 'processing') return 'hourglass_empty';
    if (s === 'failed') return 'error';
    if (s === 'cancelled') return 'cancel';
    return 'info';
  }
  
  private adaptPermissionsByRole(): void {
    // ... votre logique existante ...
  }

  private showNotification(message: string, type: 'success' | 'error' | 'warning' | 'info'): void {
    this.snackBar.open(message, 'Fermer', {
      duration: 4000,
      horizontalPosition: 'end',
      verticalPosition: 'top',
      panelClass: [`fajma-snackbar-${type}`]
    });
  }
// ===== Méthodes SweetAlert utilitaires =====
private swalToast = Swal.mixin({
  toast: true,
  position: 'top-end',
  showConfirmButton: false,
  timer: 3000,
  timerProgressBar: true,
  customClass: { popup: 'fajma-swal-popup' }
});

private showNotificationSwal(
  title: string,
  message: string,
  type: 'success' | 'error' | 'warning' | 'info'
): void {
  const icons = { success: '✅', error: '❌', warning: '⚠️', info: 'ℹ️' };
  const colors = { success: '#4CAF50', error: '#f44336', warning: '#ff9800', info: '#2196f3' };
  
  this.swalToast.fire({
    html: `
      <div style="display:flex;align-items:center;gap:12px;">
        <span style="font-size:1.5rem;">${icons[type]}</span>
        <div>
          <strong style="color:${colors[type]};">${title}</strong>
          <br><small style="color:#666;">${message}</small>
        </div>
      </div>
    `
  });
}

}

