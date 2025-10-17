// src/app/features/payment-type/components/payment-type-detail/payment-type-detail.component.ts

import { Component, Inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatDialogModule, MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatChipsModule } from '@angular/material/chips';
import { MatDividerModule } from '@angular/material/divider';
import { MatTabsModule } from '@angular/material/tabs';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
// ✅ CORRECTION : KeyValuePipe a été retiré car il n'est pas utilisé.

import { PaymentType, PaymentTypeUtils } from '../../../../../core/models/payment-type';
import { PaymentTypeMode } from '../../payment-type.component';

// Interface pour les données injectées dans le dialogue
export interface PaymentTypeDetailData {
  paymentType: PaymentType;
  context: PaymentTypeMode;
}

@Component({
  selector: 'app-payment-type-detail',
  standalone: true,
  imports: [
    CommonModule, MatDialogModule, MatButtonModule, MatIconModule, MatChipsModule,
    MatDividerModule, MatTabsModule, MatProgressSpinnerModule // KeyValuePipe retiré d'ici
  ],
  templateUrl: './payment-type-detail.component.html',
  styleUrls: ['./payment-type-detail.component.css']
})
export class PaymentTypeDetailComponent implements OnInit {
  paymentType: PaymentType;
  context: PaymentTypeMode;
  isLoading = false;

  // Permissions pour les actions
  canEdit = false;
  canActivate = false;
  canDeactivate = false;
  canArchive = false;
  canRestore = false;
  canForceDelete = false;

  // Pour l'affichage de la configuration
  configEntries: { key: string, value: any }[] = [];

  constructor(
    public dialogRef: MatDialogRef<PaymentTypeDetailComponent>,
    @Inject(MAT_DIALOG_DATA) public data: PaymentTypeDetailData
  ) {
    this.paymentType = data.paymentType;
    this.context = data.context || 'active';
  }

  ngOnInit(): void {
    this.determineAvailableActions();
    if (this.paymentType.config) {
      this.configEntries = Object.entries(this.paymentType.config).map(([key, value]) => ({ key, value }));
    }
  }

  // Détermine quelles actions sont possibles en fonction du contexte
  private determineAvailableActions(): void {
    this.canEdit = this.context === 'active';
    this.canActivate = this.context === 'inactive' || (this.context === 'active' && !this.paymentType.is_active);
    this.canDeactivate = this.context === 'active' && this.paymentType.is_active;
    this.canArchive = this.context === 'active' || this.context === 'inactive';
    this.canRestore = this.context === 'archived';
    this.canForceDelete = this.context === 'archived';
  }

  // Ferme le dialogue et renvoie une action à effectuer
  onAction(actionType: 'edit' | 'activate' | 'deactivate' | 'archive' | 'restore' | 'forceDelete'): void {
    const emitActionType = actionType === 'archive' ? 'delete' : actionType;
    this.dialogRef.close({ type: emitActionType, paymentType: this.paymentType });
  }

  onClose(): void {
    this.dialogRef.close();
  }

  // --- Méthodes utilitaires pour le template ---
  getStatusText = PaymentTypeUtils.getStatusText;
  getStatusColor = PaymentTypeUtils.getStatusColor;
  getPaymentTypeIcon = PaymentTypeUtils.getTypeIcon;

  // ✅ CORRECTION : La signature de la fonction accepte maintenant 'undefined'
  formatDate(dateString: string | null | undefined): string {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleString('fr-FR', {
      day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit'
    });
  }

  isSensitiveKey(key: string): boolean {
    const sensitiveKeywords = ['secret', 'key', 'token', 'password', 'private'];
    return sensitiveKeywords.some(keyword => key.toLowerCase().includes(keyword));
  }
}
