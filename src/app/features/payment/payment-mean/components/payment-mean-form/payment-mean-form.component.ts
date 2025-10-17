// src/app/features/payment/payment-mean/components/payment-mean-form/payment-mean-form.component.ts

import { Component, Inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MatDialogModule, MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatIconModule } from '@angular/material/icon'; // ✅ **CORRECTION : Import ajouté**
import { Observable } from 'rxjs';
import { finalize } from 'rxjs/operators';
import Swal from 'sweetalert2';

import { PaymentMeanService } from '../../../../../core/services/payment-mean.service';
import { PaymentTypeService } from '../../../payment-type/services/payment-type.service';
import { PaymentType } from '../../../../../core/models/payment-type';
import { PaymentMean } from '../../../../../core/models/payment-mean';

export interface PaymentMeanFormData {
  mode: 'create' | 'edit';
  paymentMean?: PaymentMean;
}

@Component({
  selector: 'app-payment-mean-form',
  standalone: true,
  imports: [
    CommonModule, ReactiveFormsModule, MatDialogModule, MatFormFieldModule,
    MatInputModule, MatButtonModule, MatSelectModule, MatSlideToggleModule,
    MatProgressSpinnerModule,
    MatIconModule 
  ],
  templateUrl: './payment-mean-form.component.html',
  styleUrls: ['./payment-mean-form.component.css']
})
export class PaymentMeanFormComponent implements OnInit {
  form: FormGroup;
  isSaving = false;
  mode: 'create' | 'edit';
  paymentTypes$: Observable<PaymentType[]>;

  constructor(
    private fb: FormBuilder,
    public dialogRef: MatDialogRef<PaymentMeanFormComponent>,
    @Inject(MAT_DIALOG_DATA) public data: PaymentMeanFormData,
    private paymentMeanService: PaymentMeanService,
    private paymentTypeService: PaymentTypeService
  ) {
    this.mode = data.mode;
    this.form = this.fb.group({
      payment_type_id: ['', [Validators.required]],
      account_identifier: ['', [Validators.required, Validators.minLength(9)]],
      is_default: [false],
    });

    this.paymentTypes$ = this.paymentTypeService.getActivePaymentTypes();
  }

  ngOnInit(): void {
    if (this.mode === 'edit' && this.data.paymentMean) {
      this.form.patchValue({
        payment_type_id: this.data.paymentMean.payment_type_id,
        account_identifier: '••••••••',
        is_default: this.data.paymentMean.is_default
      });

      this.form.get('account_identifier')?.valueChanges.subscribe(val => {
        if (val === '••••••••') {
          this.form.get('account_identifier')?.setValue('', { emitEvent: false });
        }
      });
    }
  }

  get title(): string {
    return this.mode === 'create' ? 'Lier un moyen de paiement' : 'Modifier le moyen de paiement';
  }

  save(): void {
    if (this.form.invalid || this.isSaving) {
      return;
    }
    this.isSaving = true;
    let formData = this.form.value;

    if (this.mode === 'edit' && !this.form.get('account_identifier')?.dirty) {
        delete formData.account_identifier;
    }

    const request$ = this.mode === 'create'
      ? this.paymentMeanService.createPaymentMean(formData)
      : this.paymentMeanService.updatePaymentMean(this.data.paymentMean!.id, formData);

    request$.pipe(finalize(() => this.isSaving = false)).subscribe({
      next: (result) => this.dialogRef.close(result),
      error: (err) => {
        Swal.fire('Erreur', err.message || 'Une erreur est survenue lors de la sauvegarde.', 'error');
        console.error("Erreur lors de la sauvegarde:", err);
      }
    });
  }

  onCancel(): void {
    this.dialogRef.close();
  }
}
