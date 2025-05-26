// src/app/features/users/components/user-form/user-form.component.ts
import { Component, Inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  FormBuilder,
  FormGroup,
  Validators,
  ReactiveFormsModule,
  AbstractControl,
  ValidationErrors,
  ValidatorFn
} from '@angular/forms';
import { MatDialogModule, MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatDividerModule } from '@angular/material/divider';
import { MatStepperModule } from '@angular/material/stepper';
import { User } from '../../../../core/models/user';

interface UserFormData {
  mode: 'create' | 'edit';
  user?: User;
}

@Component({
  selector: 'app-user-form',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatDialogModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatCheckboxModule,
    MatDividerModule,
    MatStepperModule
  ],
  templateUrl: './user-form.component.html',
  styleUrls: ['./user-form.component.css']
})
export class UserFormComponent implements OnInit {
  userForm: FormGroup<any>;
  isEditMode = false;
  hidePassword = true;
  hideConfirmPassword = true;
  isSubmitting = false;

  // Validator pour vérifier la correspondance des mots de passe
  private passwordMatchValidator: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
    const formGroup = control as FormGroup;
    const pwd = formGroup.get('password')?.value;
    const confirm = formGroup.get('password_confirmation')?.value;
    return pwd && confirm && pwd !== confirm ? { mismatch: true } : null;
  };

  constructor(
    private fb: FormBuilder,
    public dialogRef: MatDialogRef<UserFormComponent>,
    @Inject(MAT_DIALOG_DATA) public data: UserFormData
  ) {
    this.isEditMode = data.mode === 'edit';
    this.userForm = this.createForm();
  }

  ngOnInit(): void {
    if (this.isEditMode && this.data.user) {
      this.populateForm(this.data.user);
    }
  }

  private createForm(): FormGroup<any> {
    // On utilise FormGroup<any> pour permettre l'ajout dynamique de contrôles
    const form = this.fb.group({
      first_name: ['', [Validators.required, Validators.minLength(2)]],
      last_name: ['', [Validators.required, Validators.minLength(2)]],
      email: ['', [Validators.required, Validators.email]],
      contact_email: ['', [Validators.email]],
      phone: ['', [Validators.pattern(/^\+221\s\d{2}\s\d{3}\s\d{2}\s\d{2}$/)]],
      role: ['patient', [Validators.required]],
      is_active: [true],
      city: [''],
      address: ['']
    }) as FormGroup<any>;

    if (!this.isEditMode) {
      // Cast en any pour contourner le typage strict
      (form as any).addControl('password', this.fb.control('', [
        Validators.required,
        Validators.minLength(8),
        Validators.pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
      ]));
      (form as any).addControl('password_confirmation', this.fb.control('', [Validators.required]));

      // Validator personnalisé pour vérifier que les mots de passe correspondent
      form.setValidators(this.passwordMatchValidator);
    }

    return form;
  }

  private populateForm(user: User): void {
    this.userForm.patchValue({
      first_name: user.first_name,
      last_name: user.last_name,
      email: user.email,
      contact_email: user.contact_email || '',
      phone: user.phone || '',
      role: user.role,
      is_active: user.is_active,
      city: user.city || '',
      address: user.address || ''
    });
  }

  onSubmit(): void {
    if (this.userForm.valid) {
      this.isSubmitting = true;
      const formData = { ...this.userForm.value };

      // Supprimer les mots de passe en mode édition
      if (this.isEditMode) {
        delete formData.password;
        delete formData.password_confirmation;
      }

      setTimeout(() => {
        const result: User = {
          id: this.isEditMode ? this.data.user!.id : Date.now(),
          ...formData,
          email_verified_at: this.isEditMode ? this.data.user!.email_verified_at : null,
          last_login_at: this.isEditMode ? this.data.user!.last_login_at : null,
          created_at: this.isEditMode ? this.data.user!.created_at : new Date(),
          updated_at: new Date(),
          deleted_at: null
        };

        this.isSubmitting = false;
        this.dialogRef.close(result);
      }, 1000);
    } else {
      this.markFormGroupTouched(this.userForm);
    }
  }

  private markFormGroupTouched(formGroup: FormGroup<any>): void {
    Object.keys(formGroup.controls).forEach(key => {
      const control = formGroup.get(key);
      control?.markAsTouched();
      if (control instanceof FormGroup) {
        this.markFormGroupTouched(control as FormGroup<any>);
      }
    });
  }

  onCancel(): void {
    this.dialogRef.close();
  }

  // Getters et helpers pour le template
  get f() {
    return this.userForm.controls;
  }

  hasError(fieldName: string, errorType: string): boolean {
    return !!this.userForm.get(fieldName)?.hasError(errorType);
  }

  isFieldInvalid(fieldName: string): boolean {
    const field = this.userForm.get(fieldName);
    return field ? field.invalid && (field.dirty || field.touched) : false;
  }
}
