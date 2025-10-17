// src/app/features/payment-types/components/gateway-config-form/gateway-config-form.component.ts (CORRIGÉ)

import { Component, OnInit, inject } from '@angular/core';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef, MatDialogModule } from '@angular/material/dialog';
import { PaymentTypeService } from '../../services/payment-type.service';
import { CommonModule } from '@angular/common';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatSelectModule } from '@angular/material/select';

@Component({
  selector: 'app-gateway-config-form',
  standalone: true,
  // =================== SECTION CORRIGÉE ===================
  // Ajout de tous les modules nécessaires pour le template HTML
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatSnackBarModule,
    MatProgressSpinnerModule,
    MatSlideToggleModule,
    MatSelectModule
  ],
  // =========================================================
  templateUrl: './gateway-config-form.component.html',
  // On réutilise bien le style du formulaire générique, c'est parfait !
  styleUrls: ['../payment-type-form/payment-type-form.component.css']
})
export class GatewayConfigFormComponent implements OnInit {
  public data: { gateway: 'wave' | 'orange_money' } = inject(MAT_DIALOG_DATA);
  private fb = inject(FormBuilder);
  private paymentTypeService = inject(PaymentTypeService);
  private dialogRef = inject(MatDialogRef<GatewayConfigFormComponent>);
  private snack = inject(MatSnackBar);

  configForm!: FormGroup;
  isSubmitting = false;
  title = '';
  
  ngOnInit(): void {
    if (this.data.gateway === 'wave') {
      this.title = 'Configuration de Wave';
      this.initializeWaveForm();
    } else {
      this.title = 'Configuration d\'Orange Money';
      this.initializeOMForm();
    }
    this.loadExistingConfig();
  }

  private initializeWaveForm(): void {
    this.configForm = this.fb.group({
      api_key: ['', Validators.required],
      success_url: ['', [Validators.required, Validators.pattern('https?://.+')]],
      error_url: ['', [Validators.required, Validators.pattern('https?://.+')]],
      webhook_secret: [''],
      base_url: ['https://api.wave.com', Validators.pattern('https?://.+')],
      enable_balance: [true],
    });
  }

  private initializeOMForm(): void {
    this.configForm = this.fb.group({
      api_key: ['', Validators.required],
      api_secret: ['', Validators.required],
      merchant_id: ['', Validators.required],
      merchant_name: ['', Validators.required],
      environment: ['sandbox', Validators.required],
    });
  }

  private loadExistingConfig(): void {
    this.paymentTypeService.getAllPaymentTypes().subscribe(types => {
      const existing = types.find(t => t.name === this.data.gateway);
      if (existing && existing.config) {
        this.configForm.patchValue(existing.config);
      }
    });
  }

  submit(): void {
    if (this.configForm.invalid) {
      this.toast('Veuillez remplir tous les champs requis.', 'error');
      return;
    }
    this.isSubmitting = true;
    const payload = this.configForm.value;

    const request$ = this.data.gateway === 'wave'
      ? this.paymentTypeService.configureWave(payload)
      : this.paymentTypeService.configureOrangeMoney(payload);
    
    request$.subscribe({
      next: (result) => this.dialogRef.close(result),
      error: (err) => {
        this.isSubmitting = false;
        this.toast(err.error?.message || 'Une erreur est survenue', 'error');
      },
      complete: () => this.isSubmitting = false
    });
  }

  cancel(): void {
    this.dialogRef.close();
  }

  private toast(msg: string, type: 'success' | 'error' | 'info' = 'info'): void {
    this.snack.open(msg, 'OK', {
      duration: 3000,
      panelClass: [`fajma-snackbar-${type}`],
      horizontalPosition: 'end',
      verticalPosition: 'top'
    });
  }
}