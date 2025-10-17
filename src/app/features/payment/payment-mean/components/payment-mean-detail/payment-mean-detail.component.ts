import { Component, Inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatDialogModule, MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatChipsModule } from '@angular/material/chips';
import { MatDividerModule } from '@angular/material/divider';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTooltipModule } from '@angular/material/tooltip';
import Swal from 'sweetalert2';

import { PaymentMean, PaymentMeanUtils } from '../../../../../core/models/payment-mean';
import { PaymentMeanMode } from '../../payment-mean.component';
import { PaymentMeanService } from '../../../../../core/services/payment-mean.service';
import { finalize } from 'rxjs';

export interface PaymentMeanDetailData {
  paymentMean: PaymentMean;
  context: PaymentMeanMode;
}

@Component({
  selector: 'app-payment-mean-detail',
  standalone: true,
  imports: [
    CommonModule, MatDialogModule, MatButtonModule, MatIconModule, MatChipsModule,
    MatDividerModule, MatProgressSpinnerModule, MatTooltipModule
  ],
  templateUrl: './payment-mean-detail.component.html',
  styleUrls: ['./payment-mean-detail.component.css']
})
export class PaymentMeanDetailComponent implements OnInit {
  paymentMean: PaymentMean;
  context: PaymentMeanMode;
  isDecrypting = false;
  decryptedIdentifier: string | null = null;

  // Action permissions
  canEdit = false;
  canActivate = false;
  canDeactivate = false;
  canArchive = false;
  canRestore = false;
  canForceDelete = false;

  constructor(
    public dialogRef: MatDialogRef<PaymentMeanDetailComponent>,
    @Inject(MAT_DIALOG_DATA) public data: PaymentMeanDetailData,
    private paymentMeanService: PaymentMeanService
  ) {
    this.paymentMean = data.paymentMean;
    this.context = data.context || 'active';
  }

  ngOnInit(): void {
    this.determineAvailableActions();
  }

  private determineAvailableActions(): void {
    this.canEdit = this.context === 'active';
    this.canActivate = this.context === 'inactive' || (this.context === 'active' && this.paymentMean.status === 'inactive');
    this.canDeactivate = this.context === 'active' && this.paymentMean.status === 'active';
    this.canArchive = this.context === 'active' || this.context === 'inactive';
    this.canRestore = this.context === 'archived';
    this.canForceDelete = this.context === 'archived';
  }

  onAction(actionType: 'edit' | 'activate' | 'deactivate' | 'delete' | 'restore' | 'forceDelete'): void {
    this.dialogRef.close({ type: actionType, paymentMean: this.paymentMean });
  }

  decryptIdentifier(): void {
    if (this.isDecrypting || this.decryptedIdentifier) return;

    this.isDecrypting = true;
    this.paymentMeanService.decryptIdentifier(this.paymentMean.id).pipe(
      finalize(() => this.isDecrypting = false)
    ).subscribe({
      next: (identifier) => {
        this.decryptedIdentifier = identifier;
      },
      error: (err) => {
        Swal.fire('Erreur', err.message || 'Impossible de déchiffrer l\'identifiant.', 'error');
      }
    });
  }

  onClose(): void {
    this.dialogRef.close();
  }

  // --- Helpers for template ---
  getFullName = PaymentMeanUtils.getFullName;
  getIcon = PaymentMeanUtils.getIcon;
  getStatusText = PaymentMeanUtils.getStatusText;
  getStatusColor = PaymentMeanUtils.getStatusColor;

  formatDate(dateString: string | undefined | null): string {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleString('fr-FR', { dateStyle: 'long', timeStyle: 'short' });
  }
}
