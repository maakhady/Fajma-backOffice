// src/app/features/cards/components/recharge-dialog/recharge-dialog.component.ts
import { Component, Inject, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { MatDialogModule, MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatSelectModule } from '@angular/material/select';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Subject, takeUntil } from 'rxjs';

import { Card } from '../../../../core/models/card';
import { PaymentMean, PaymentMeanService } from '../../../../core/services/payment-mean.service';

@Component({
  selector: 'app-recharge-dialog',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatSelectModule,
    MatIconModule,
    MatProgressSpinnerModule,
    MatTooltipModule
  ],
  templateUrl: './recharge-dialog.component.html',
  styleUrls: ['./recharge-dialog.component.css']
})
export class RechargeDialogComponent implements OnInit, OnDestroy {
  rechargeForm: FormGroup;
  paymentMeans: PaymentMean[] = [];
  isLoading = false;
  previewBalance: number | null = null;

  private destroy$ = new Subject<void>();

  constructor(
    private fb: FormBuilder,
    private dialogRef: MatDialogRef<RechargeDialogComponent>,
    private paymentMeanService: PaymentMeanService,
    @Inject(MAT_DIALOG_DATA) public data: { card: Card }
  ) {
    this.rechargeForm = this.fb.group({
      amount: ['', [Validators.required, Validators.min(100)]],
      payment_mean_id: ['', Validators.required]
    });
  }

  ngOnInit(): void {
    this.loadPaymentMeans();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  /**
   * Charge les moyens de paiement Wave de l'utilisateur
   */
  loadPaymentMeans(): void {
    this.isLoading = true;
    
    this.paymentMeanService.getUserPaymentMeans(true)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (means) => {
          // Filtrer pour ne garder que Wave
          this.paymentMeans = this.paymentMeanService.getWavePaymentMeans(means);
          
          // Sélectionner le moyen par défaut
          const defaultMean = this.paymentMeans.find(pm => pm.is_default);
          if (defaultMean) {
            this.rechargeForm.patchValue({ payment_mean_id: defaultMean.id });
          } else if (this.paymentMeans.length === 1) {
            // Si un seul moyen, le sélectionner automatiquement
            this.rechargeForm.patchValue({ payment_mean_id: this.paymentMeans[0].id });
          }
          
          this.isLoading = false;
        },
        error: (error) => {
          console.error('Erreur chargement moyens de paiement:', error);
          this.isLoading = false;
        }
      });
  }

  /**
   * Récupère le moyen de paiement sélectionné
   */
  get selectedPaymentMean(): PaymentMean | undefined {
    const id = this.rechargeForm.get('payment_mean_id')?.value;
    return this.paymentMeans.find(pm => pm.id === id);
  }

  /**
   * Met à jour le solde prévisionnel lors de la saisie du montant
   */
  onAmountChange(): void {
    const amount = this.rechargeForm.get('amount')?.value;
    if (amount && amount >= 100) {
      this.previewBalance = this.data.card.balance + Number(amount);
    } else {
      this.previewBalance = null;
    }
  }

  /**
   * Gère le changement de moyen de paiement
   */
  onPaymentMeanChange(): void {
    // Logique supplémentaire si nécessaire
    console.log('Moyen de paiement sélectionné:', this.selectedPaymentMean);
  }

  /**
   * Formate le numéro de téléphone masqué
   */
  formatPhone(identifier: string): string {
    return this.paymentMeanService.maskAccountIdentifier(identifier);
  }

  /**
   * Masque le numéro de carte
   */
  maskCardNumber(cardNumber: string): string {
    if (!cardNumber || cardNumber.length <= 4) return '****';
    return '****' + cardNumber.slice(-4);
  }

  /**
   * Formate le montant en FCFA
   */
  formatBalance(balance: number): string {
    return new Intl.NumberFormat('fr-FR', {
      style: 'currency',
      currency: 'XOF',
      minimumFractionDigits: 0
    }).format(balance);
  }

  /**
   * Redirige vers la page de gestion des moyens de paiement
   */
  goToPaymentMeans(): void {
    this.dialogRef.close('redirect_to_payment_means');
  }

  /**
   * Valide et ferme le dialogue avec les données du formulaire
   */
  onRecharge(): void {
    if (this.rechargeForm.valid) {
      this.dialogRef.close(this.rechargeForm.value);
    }
  }

  /**
   * Annule et ferme le dialogue
   */
  onCancel(): void {
    this.dialogRef.close(null);
  }
}