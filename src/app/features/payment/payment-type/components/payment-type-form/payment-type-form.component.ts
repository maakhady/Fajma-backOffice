// src/app/features/payment-types/components/payment-type-form/payment-type-form.component.ts
import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { CdkTextareaAutosize, TextFieldModule } from '@angular/cdk/text-field';

// Imports du Service et Modèle
import { PaymentTypeService } from '../../services/payment-type.service';
import { PaymentType } from '../../../../../core/models/payment-type';

// Imports Angular Material
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

// Interface pour les données injectées dans le dialogue
interface DialogData {
  paymentType?: PaymentType;
  mode?: 'create' | 'edit';
}

@Component({
  selector: 'app-payment-type-form',
  standalone: true,
  imports: [
    CommonModule, ReactiveFormsModule, MatCardModule, MatFormFieldModule,
    MatInputModule, MatSelectModule, MatButtonModule, MatIconModule,
    MatSnackBarModule, MatProgressSpinnerModule, MatDialogModule, TextFieldModule,
  ],
  templateUrl: './payment-type-form.component.html',
  styleUrls: ['./payment-type-form.component.css']
})
export class PaymentTypeFormComponent implements OnInit {
  // Injections
  private fb = inject(FormBuilder);
  private snack = inject(MatSnackBar);
  private paymentTypeService = inject(PaymentTypeService);
  private cdr = inject(ChangeDetectorRef);
  private dialogRef = inject(MatDialogRef<PaymentTypeFormComponent>);
  public data: DialogData = inject(MAT_DIALOG_DATA);

  // Propriétés du composant
  public form: FormGroup;
  public isEdit = false;
  public isSubmitting = false;
  private paymentTypeId?: number;


  public statuses = [
    { value: true, label: 'Actif' },
    { value: false, label: 'Inactif' },
  ];

  constructor() {
    this.form = this.fb.group({
      // On garde 'name', mais il sera entré manuellement
      name: ['', [Validators.required, Validators.pattern(/^[a-z0-9_]+$/)]], // Doit être un "slug"
      display_name: ['', [Validators.required, Validators.minLength(3)]],
      description: [''],
      is_active: [true, Validators.required],
    });
  }

  ngOnInit(): void {
    this.isEdit = this.data.mode === 'edit';
    if (this.isEdit && this.data.paymentType) {
      this.paymentTypeId = this.data.paymentType.id;
      this.form.patchValue(this.data.paymentType);
    }
  }

  isInvalid(fieldName: string): boolean {
    const field = this.form.get(fieldName);
    return !!(field && field.invalid && (field.dirty || field.touched));
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.toast('Veuillez corriger les erreurs du formulaire.', 'error');
      return;
    }

    this.isSubmitting = true;
    const payload = this.form.value;

    const request$ = this.isEdit && this.paymentTypeId
      ? this.paymentTypeService.updatePaymentType(this.paymentTypeId, payload)
      : this.paymentTypeService.createPaymentType(payload);

    request$.subscribe({
      next: (result) => {
        const message = this.isEdit
          ? 'Type de paiement mis à jour avec succès.'
          : 'Type de paiement créé avec succès.';
        this.toast(message, 'success');
        this.dialogRef.close(result); // Renvoyer le résultat au composant parent
      },
      error: (e) => {
        console.error(e);
        this.isSubmitting = false;
        this.toast(e?.error?.message || "Échec de l'opération.", 'error');
        this.cdr.markForCheck();
      },
      complete: () => {
        this.isSubmitting = false;
        this.cdr.markForCheck();
      }
    });
  }

  cancel(): void {
    this.dialogRef.close();
  }

  private toast(msg: string, type: 'success' | 'error' | 'info' = 'info'): void { // [1] On ajoute 'info' aux types possibles
    this.snack.open(msg, 'OK', {
      duration: 4000,
      panelClass: [`fajma-snackbar-${type}`], // [2] On utilise une syntaxe plus simple et évolutive pour la classe CSS
      horizontalPosition: 'end',
      verticalPosition: 'top'
    });
 }
}