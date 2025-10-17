// src/app/features/payment/payment-type/components/payment-type-list/payment-type-list.component.ts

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

import { PaymentType, PaymentTypeUtils } from '../../../../../core/models/payment-type';
import { PaymentTypeMode } from '../../payment-type.component';

export type ViewMode = 'cards' | 'table';

export type PaymentTypeActionType =
  | 'view'
  | 'edit'
  | 'activate'
  | 'deactivate'
  | 'delete' // 'delete' est utilisé pour l'action d'archivage
  | 'restore'
  | 'forceDelete'
  | 'configure';

export interface PaymentTypeAction {
  type: PaymentTypeActionType;
  paymentType: PaymentType;
}

@Component({
  selector: 'app-payment-type-list',
  standalone: true,
  imports: [
    CommonModule, MatCardModule, MatButtonModule, MatIconModule,
    MatTooltipModule, MatCheckboxModule, MatTableModule, MatMenuModule,
    MatChipsModule
  ],
  templateUrl: './payment-type-list.component.html',
  styleUrls: ['./payment-type-list.component.css']
})
export class PaymentTypeListComponent {
  @Input() paymentTypes: PaymentType[] = [];
  @Input() selectedPaymentTypes: PaymentType[] = [];
  @Input() viewMode: ViewMode = 'cards';
  @Input() mode: PaymentTypeMode = 'active';
  @Input() userRole: 'admin' | 'manager' | 'viewer' = 'admin';

  @Output() paymentTypeAction = new EventEmitter<PaymentTypeAction>();
  @Output() selectionChange = new EventEmitter<PaymentType[]>();

  displayedColumns: string[] = ['select', 'icon', 'display_name', 'status', 'created_at', 'actions'];

  // --- Gestion de la sélection ---

  isSelected(paymentType: PaymentType): boolean {
    return this.selectedPaymentTypes.some(pt => pt.id === paymentType.id);
  }

  toggleSelection(paymentType: PaymentType, event?: MatCheckboxChange): void {
    const isCurrentlySelected = this.isSelected(paymentType);
    let newSelection: PaymentType[];

    if (isCurrentlySelected) {
      newSelection = this.selectedPaymentTypes.filter(pt => pt.id !== paymentType.id);
    } else {
      newSelection = [...this.selectedPaymentTypes, paymentType];
    }
    this.selectionChange.emit(newSelection);
  }

  toggleAllSelection(event: MatCheckboxChange): void {
    if (event.checked) {
      this.selectionChange.emit([...this.paymentTypes]);
    } else {
      this.selectionChange.emit([]);
    }
  }

  // --- Gestion des Actions ---

  emitAction(type: PaymentTypeActionType, paymentType: PaymentType, event?: Event): void {
    if (event) {
      event.stopPropagation();
    }
    this.paymentTypeAction.emit({ type, paymentType });
  }

  getAvailableActions(paymentType: PaymentType): PaymentTypeActionType[] {
    const baseActions: PaymentTypeActionType[] = ['view'];
    if (this.userRole === 'viewer') {
      return baseActions;
    }
    switch (this.mode) {
      case 'active':
        return [
          ...baseActions,
          'edit',
          paymentType.is_active ? 'deactivate' : 'activate',
          'delete' // Archiver
        ];
      case 'inactive':
        return [...baseActions, 'activate', 'delete'];
      case 'archived':
        return [...baseActions, 'restore', 'forceDelete'];
      default:
        return baseActions;
    }
  }

  // --- Méthodes d'affichage (Helpers) ---

  getActionIcon(action: PaymentTypeActionType): string {
    const icons: Record<PaymentTypeActionType, string> = {
      view: 'visibility', edit: 'edit', activate: 'play_arrow',
      deactivate: 'pause', delete: 'archive', restore: 'restore',
      forceDelete: 'delete_forever', configure: 'settings'
    };
    return icons[action];
  }

  getActionLabel(action: PaymentTypeActionType): string {
    const labels: Record<PaymentTypeActionType, string> = {
      view: 'Détails', edit: 'Modifier', activate: 'Activer',
      deactivate: 'Désactiver', delete: 'Archiver', restore: 'Restaurer',
      forceDelete: 'Supprimer', configure: 'Configurer'
    };
    return labels[action];
  }

  getActionColor(action: PaymentTypeActionType): 'primary' | 'accent' | 'warn' | undefined {
    switch (action) {
      case 'activate': case 'restore': return 'primary';
      case 'deactivate': case 'delete': case 'forceDelete': return 'warn';
      case 'configure': return 'accent';
      default: return undefined;
    }
  }

  getCardClass(pt: PaymentType): string {
    const classes = [];
    if (!pt.is_active && this.mode !== 'inactive') classes.push('inactive');
    if (this.mode === 'archived') classes.push('archived');
    return classes.join(' ');
  }

  getDateValue(pt: PaymentType): string {
    if (this.mode === 'archived' && pt.deleted_at) {
      return pt.deleted_at;
    }
    // Pour les autres modes, on affiche la date de dernière mise à jour
    return pt.updated_at || pt.created_at;
  }

  getDateLabel(): string {
    switch (this.mode) {
      case 'archived': return 'Archivé le';
      case 'inactive': return 'Inactif depuis';
      default: return 'Créé le';
    }
  }

  // Utilisation des méthodes statiques du modèle pour la cohérence
  getPaymentTypeIcon = PaymentTypeUtils.getTypeIcon;
  getStatusText = PaymentTypeUtils.getStatusText;
  getStatusColor = PaymentTypeUtils.getStatusColor;
  getStatusIcon = PaymentTypeUtils.getStatusIcon;

  formatDate(dateString: string): string {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
  }
}