// src/app/features/providers-fajma/components/provider-form/provider-form.component.ts

import { Component, ChangeDetectionStrategy, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, Validators, FormGroup, ReactiveFormsModule, AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';
import { Router } from '@angular/router';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatDialogModule, MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { Observable } from 'rxjs';

import { ProviderService } from '../../services/provider.service';
import { Provider, ProviderStatus, ProviderType } from '../../../../core/models/provider';

// Angular Material (tous les modules nécessaires sont ici)
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';


// Classe des validateurs personnalisés (peut rester dans ce fichier ou être externalisée)
export class ProviderValidators {
  static phoneNumber(): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      if (!control.value) return null;
      const phoneRegex = /^(\+221|221)?[0-9\s\-()]{8,15}$/;
      if (!phoneRegex.test(String(control.value).replace(/\s/g, ''))) {
        return { invalidPhone: true };
      }
      return null;
    };
  }

  static commissionRate(max = 100): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      if (control.value === null || control.value === undefined || control.value === '') return null;
      const value = Number(control.value);
      if (isNaN(value)) return { invalidNumber: true };
      if (value < 0) return { min: true };
      if (value > max) return { max: true };
      return null;
    };
  }
}

interface DialogData {
  provider?: Provider;
  providerId?: number;
  mode?: 'create' | 'edit';
}

@Component({
  selector: 'app-provider-form',
  standalone: true,
  templateUrl: './provider-form.component.html',
  styleUrls: ['./provider-form.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule, ReactiveFormsModule, MatCardModule, MatFormFieldModule, MatInputModule,
    MatSelectModule, MatButtonModule, MatIconModule, MatSnackBarModule, MatProgressBarModule,
    MatDialogModule, MatProgressSpinnerModule
  ]
})
export class ProviderFormComponent implements OnInit {

  // Injections
  private fb = inject(FormBuilder);
  private router = inject(Router);
  private snack = inject(MatSnackBar);
  private providers = inject(ProviderService);
  private cdr = inject(ChangeDetectorRef);
  private dialogRef = inject(MatDialogRef<ProviderFormComponent>, { optional: true });
  private dialogData = inject<DialogData>(MAT_DIALOG_DATA, { optional: true });

  // Propriétés du composant (rendues public pour le template)
  public isEdit = false;
  public providerId?: number;
  public isSubmitting = false;
  public logoPreview: string | null = null;
  public selectedLogoFile: File | null = null;
  private maxFileSize = 2 * 1024 * 1024;

  public providerTypes: { value: ProviderType; label: string; icon: string }[] = [
    { value: 'prestataire_sante', label: 'Prestataire Santé', icon: 'local_hospital' },
    { value: 'service_finance',   label: 'Service Finance',   icon: 'account_balance' },
  ];
  public statuses: { value: ProviderStatus; label: string; chip: string }[] = [
    { value: 'active',   label: 'Actif',      chip: 'status-active' },
    { value: 'inactive', label: 'Inactif',    chip: 'status-inactive' },
    { value: 'pending',  label: 'En attente', chip: 'status-pending' },
  ];

  public form: FormGroup = this.fb.group({
    structure_name: ['', [Validators.required, Validators.minLength(3)]],
    address:        ['', [Validators.required]],
    phone:          ['', [ProviderValidators.phoneNumber()]],
    email:          ['', [Validators.required, Validators.email]],
    provider_type:  ['prestataire_sante', [Validators.required]],
    status:         ['pending', [Validators.required]],
    commission_rate:[null, [Validators.min(0), Validators.max(100)]],
  });

  ngOnInit(): void {
    const provider = this.dialogData?.provider;
    const providerId = this.dialogData?.providerId;

    if (provider) {
      this.isEdit = true;
      this.providerId = provider.id;
      this.loadProviderFromData(provider);
    } else if (providerId) {
      this.isEdit = true;
      this.providerId = providerId;
      this.loadProvider(providerId);
    }
  }

  private loadProviderFromData(provider: Provider): void {
    this.form.patchValue(provider);
    this.logoPreview = provider.logo ?? null;
    this.cdr.markForCheck();
  }

  private loadProvider(id: number): void {
    this.providers.getProvider(id).subscribe({
      next: (p) => this.loadProviderFromData(p),
      error: (e) => this.toast(e.message || 'Impossible de charger le prestataire.', 'error')
    });
  }
  
  // Méthode de validation utilisée par le template
  public isInvalid(fieldName: string): boolean {
    const field = this.form.get(fieldName);
    return !!(field && field.invalid && (field.dirty || field.touched));
  }

  public onLogoFileChange(evt: Event): void {
    const input = evt.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;
    this.onLogoSelected(file);
    input.value = ''; // Permet de re-sélectionner le même fichier
  }

  public onLogoSelected(file: File | null): void {
    if (!file) {
      this.selectedLogoFile = null;
      this.logoPreview = null;
      this.cdr.markForCheck();
      return;
    }

    if (file.size > this.maxFileSize) {
      this.toast('Le fichier est trop volumineux (max 2MB).', 'error');
      return;
    }
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      this.toast('Format non supporté (JPG, PNG, WEBP).', 'error');
      return;
    }

    this.selectedLogoFile = file;
    const reader = new FileReader();
    reader.onload = () => {
      this.logoPreview = String(reader.result);
      this.cdr.markForCheck();
    };
    reader.readAsDataURL(file);
  }

  public submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.toast('Veuillez corriger les erreurs du formulaire.', 'error');
      return;
    }

    this.isSubmitting = true;
    const request$ = this.selectedLogoFile ? this.submitWithFormData() : this.submitWithJson();
    
    request$.subscribe({
      next: (result) => {
        this.isSubmitting = false;
        const message = this.isEdit ? 'Prestataire mis à jour avec succès.' : 'Prestataire créé avec succès.';
        this.toast(message, 'success');
        this.dialogRef?.close(result);
      },
      error: (e) => {
        this.isSubmitting = false;
        this.handleServerErrors(e);
      },
      complete: () => this.cdr.markForCheck()
    });
  }
  
  private submitWithJson(): Observable<Provider> {
    const payload = this.form.value;
    return this.isEdit && this.providerId
      ? this.providers.updateProvider(this.providerId, payload)
      : this.providers.createProvider(payload);
  }
  
  private submitWithFormData(): Observable<Provider> {
    const fd = new FormData();
    Object.entries(this.form.value).forEach(([key, value]) => {
      if (value !== null && value !== undefined) {
        fd.append(key, String(value));
      }
    });
    if (this.selectedLogoFile) {
      fd.append('logo', this.selectedLogoFile, this.selectedLogoFile.name);
    }
    
    return this.isEdit && this.providerId
      ? this.providers.updateProviderFormData(this.providerId, fd)
      : this.providers.createProviderFormData(fd);
  }
  
  private handleServerErrors(error: any): void {
    if (error?.status === 422 && error.error?.errors) {
      Object.keys(error.error.errors).forEach(field => {
        this.form.get(field)?.setErrors({ serverError: { message: error.error.errors[field][0] } });
      });
      this.toast('Certaines données sont invalides.', 'error');
    } else {
      this.toast(error?.error?.message || 'Échec de l\'opération.', 'error');
    }
  }

  public cancel(): void {
    this.dialogRef?.close();
  }

  private toast(msg: string, type: 'success'|'error'|'info' = 'info'): void {
    this.snack.open(msg, 'OK', {
      duration: 3000,
      panelClass: [`fajma-snackbar-${type}`],
      horizontalPosition: 'end',
      verticalPosition: 'top'
    });
  }
}