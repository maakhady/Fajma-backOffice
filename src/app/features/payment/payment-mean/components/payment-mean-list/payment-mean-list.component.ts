// src/app/features/payment-mean/components/payment-mean-list/payment-mean-list.component.ts

import { Component, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatCheckboxModule, MatCheckboxChange } from '@angular/material/checkbox';
import { MatTableModule } from '@angular/material/table';
import { MatMenuModule } from '@angular/material/menu';
import { MatChipsModule } from '@angular/material/chips';

import { PaymentMean, PaymentMeanService } from '../../../../../core/services/payment-mean.service';
import { PaymentMeanMode } from '../../payment-mean.component';

export type ViewMode = 'cards' | 'table';

export type PaymentMeanActionType =
  | 'view'
  | 'edit'
  | 'activate'
  | 'deactivate'
  | 'delete' // Pour l'archivage
  | 'restore'
  | 'forceDelete'
  | 'decrypt'
  | 'setDefault';

export interface PaymentMeanAction {
  type: PaymentMeanActionType;
  paymentMean: PaymentMean;
}

@Component({
  selector: 'app-payment-mean-list',
  standalone: true,
  imports: [
    CommonModule, MatCardModule, MatButtonModule, MatIconModule, MatTooltipModule,
    MatCheckboxModule, MatTableModule, MatMenuModule, MatChipsModule
  ],
  templateUrl: './payment-mean-list.component.html',
  styleUrls: ['./payment-mean-list.component.css']
})
export class PaymentMeanListComponent {
  @Input() paymentMeans: PaymentMean[] = [];
  @Input() selectedPaymentMeans: PaymentMean[] = [];
  @Input() viewMode: ViewMode = 'cards';
  @Input() mode: PaymentMeanMode = 'active';
  @Input() userRole: 'admin' | 'manager' | 'viewer' = 'admin';

  @Output() paymentMeanAction = new EventEmitter<PaymentMeanAction>();
  @Output() selectionChange = new EventEmitter<PaymentMean[]>();

  displayedColumns: string[] = ['select', 'icon', 'user', 'status', 'date', 'actions'];

  constructor(public paymentMeanService: PaymentMeanService) {}

  // --- Gestion de la Sélection ---
  isSelected(mean: PaymentMean): boolean {
    return this.selectedPaymentMeans.some(pm => pm.id === mean.id);
  }

  toggleSelection(mean: PaymentMean): void {
    const newSelection = this.isSelected(mean)
      ? this.selectedPaymentMeans.filter(pm => pm.id !== mean.id)
      : [...this.selectedPaymentMeans, mean];
    this.selectionChange.emit(newSelection);
  }

  toggleAllSelection(event: MatCheckboxChange): void {
    const newSelection = event.checked ? [...this.paymentMeans] : [];
    this.selectionChange.emit(newSelection);
  }

  // --- Gestion des Actions ---

  emitAction(type: PaymentMeanActionType, paymentMean: PaymentMean, event?: Event): void {
    event?.stopPropagation();
    this.paymentMeanAction.emit({ type, paymentMean });
  }

  getAvailableActions(mean: PaymentMean): PaymentMeanActionType[] {
    const baseActions: PaymentMeanActionType[] = ['view'];
    if (this.userRole === 'viewer') return baseActions;

    // L'action 'setDefault' est disponible si le moyen n'est pas déjà par défaut
    if (this.mode === 'active' && !mean.is_default) {
        baseActions.push('setDefault');
    }
    baseActions.push('decrypt');

    switch (this.mode) {
      case 'active':
        return [...baseActions, 'edit', mean.status === 'active' ? 'deactivate' : 'activate', 'delete'];
      case 'inactive':
        return [...baseActions, 'activate', 'delete'];
      case 'archived':
        return [...baseActions, 'restore', 'forceDelete'];
      default:
        return baseActions;
    }
  }

  // --- Méthodes d'affichage (Helpers) ---

  getActionIcon(action: PaymentMeanActionType): string {
    const icons: Record<PaymentMeanActionType, string> = {
      view: 'visibility', edit: 'edit', activate: 'play_arrow',
      deactivate: 'pause', delete: 'archive', restore: 'restore',
      forceDelete: 'delete_forever', decrypt: 'vpn_key', setDefault: 'star'
    };
    return icons[action];
  }

  getActionLabel(action: PaymentMeanActionType): string {
    const labels: Record<PaymentMeanActionType, string> = {
      view: 'Détails', edit: 'Modifier', activate: 'Activer',
      deactivate: 'Désactiver', delete: 'Archiver', restore: 'Restaurer',
      forceDelete: 'Supprimer', decrypt: 'Déchiffrer', setDefault: 'Définir par défaut'
    };
    return labels[action];
  }

  getActionColor(action: PaymentMeanActionType): 'primary' | 'accent' | 'warn' | undefined {
    switch (action) {
      case 'activate': case 'restore': return 'primary';
      case 'deactivate': case 'delete': case 'forceDelete': return 'warn';
      case 'setDefault': return 'accent';
      default: return undefined;
    }
  }

  // ✅ NOUVEAU : Logique de date identique à payment-type-list
  getDateValue(mean: PaymentMean): string | undefined {
    if (this.mode === 'archived') {
      // @ts-ignore - On suppose que `deleted_at` existera sur les objets archivés
      return mean.deleted_at;
    }
    return mean.updated_at || mean.created_at;
  }

  // ✅ NOUVEAU : Labels de date identiques à payment-type-list
  getDateLabel(): string {
    switch (this.mode) {
      case 'archived': return 'Archivé le';
      case 'inactive': return 'Inactif depuis';
      default: return 'Créé le';
    }
  }

  getCardClass(mean: PaymentMean): string[] {
    const classes = [];
    if (this.mode === 'archived') classes.push('archived');
    if (mean.status === 'inactive') classes.push('inactive');
    return classes;
  }

  formatDate(dateString: string | undefined): string {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  // Fonctions utilitaires
  getIcon(mean: PaymentMean): string {
    const name = mean.payment_type?.name?.toLowerCase() || '';
    if (name.includes('wave')) return 'waves';
    if (name.includes('orange')) return 'phone_android';
    return 'credit_card';
  }
  getStatusText = (status: 'active' | 'inactive') => status === 'active' ? 'Actif' : 'Inactif';
  getStatusIcon = (status: 'active' | 'inactive') => status === 'active' ? 'check_circle' : 'pause_circle';
  getStatusColor = (status: 'active' | 'inactive') => status === 'active' ? 'var(--fajma-primary)' : 'var(--fajma-gray-500)';
  getFullName = (mean: PaymentMean) => mean.user ? `${mean.user.first_name} ${mean.user.last_name}` : 'Utilisateur inconnu';
}
