// src/app/features/users/components/user-form/user-form.component.ts
import { Component, Inject, OnInit, OnDestroy, ViewChild, ElementRef } from '@angular/core';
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
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatCardModule } from '@angular/material/card';
import { MatChipsModule } from '@angular/material/chips';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { Subject, takeUntil } from 'rxjs';
import Swal from 'sweetalert2';

import { User } from '../../../../core/models/user';
import { UserService, CreateUserRequest, UpdateUserRequest } from '../../services/user.service';
import { AuthService, RegisterData } from '../../../../core/services/auth.service';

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
    MatStepperModule,
    MatProgressSpinnerModule,
    MatProgressBarModule,
    MatTooltipModule,
    MatCardModule,
    MatChipsModule,
    MatSlideToggleModule
  ],
  templateUrl: './user-form.component.html',
  styleUrls: ['./user-form.component.css']
})
export class UserFormComponent implements OnInit, OnDestroy {
  @ViewChild('fileInput') fileInput!: ElementRef<HTMLInputElement>;

  userForm: FormGroup<any>;
  isEditMode = false;
  hidePassword = true;
  hideConfirmPassword = true;
  isSubmitting = false;

  // Photo de profil
  selectedPhoto: File | null = null;
  photoPreviewUrl: string | null = null;

  // Animation states
  showPasswordStrength = false;
  currentStep = 0;

  // Destruction du composant
  private destroy$ = new Subject<void>();

  // Validator personnalisé pour l'email @fajma.sn
  private fajmaEmailValidator: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
    const email = control.value;
    if (!email) return null;
    return email.endsWith('@fajma.sn') ? null : { fajmaEmail: true };
  };

  // Validator pour vérifier la correspondance des mots de passe
  private passwordMatchValidator: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
    const formGroup = control as FormGroup;
    const pwd = formGroup.get('password')?.value;
    const confirm = formGroup.get('password_confirmation')?.value;
    return pwd && confirm && pwd !== confirm ? { mismatch: true } : null;
  };

  // Validator pour le téléphone sénégalais
  private senegalPhoneValidator: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
    const phone = control.value;
    if (!phone) return null;
    const phoneRegex = /^(\+221\s?)?[7][0-8]\s?\d{3}\s?\d{2}\s?\d{2}$/;
    return phoneRegex.test(phone.replace(/\s/g, '')) ? null : { senegalPhone: true };
  };

  constructor(
    private fb: FormBuilder,
    private userService: UserService,
    private authService: AuthService,
    public dialogRef: MatDialogRef<UserFormComponent>,
    @Inject(MAT_DIALOG_DATA) public data: UserFormData
  ) {
    this.isEditMode = data.mode === 'edit';
    this.userForm = this.createForm();
  }

  ngOnInit(): void {
    if (this.isEditMode && this.data.user) {
      this.populateForm(this.data.user);
      this.photoPreviewUrl = this.data.user.profile_photo || null;
    }

    // Surveiller les changements du mot de passe pour l'animation
    if (!this.isEditMode) {
      this.userForm.get('password')?.valueChanges.pipe(
        takeUntil(this.destroy$)
      ).subscribe(value => {
        this.showPasswordStrength = !!value;
      });
    }
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private createForm(): FormGroup<any> {
    const form = this.fb.group({
      first_name: ['', [Validators.required, Validators.minLength(2)]],
      last_name: ['', [Validators.required, Validators.minLength(2)]],
      email: ['', [Validators.required, Validators.email, this.fajmaEmailValidator]],
      contact_email: ['', [Validators.email]],
      phone: ['', [this.senegalPhoneValidator]],
      role: ['patient', [Validators.required]],
      is_active: [true]
    }) as FormGroup<any>;

    if (!this.isEditMode) {
      (form as any).addControl('password', this.fb.control('', [
        Validators.required,
        Validators.minLength(8),
        Validators.pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
      ]));
      (form as any).addControl('password_confirmation', this.fb.control('', [Validators.required]));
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
      is_active: user.is_active
    });
  }

  // ========================
  // GESTION DE LA PHOTO DE PROFIL
  // ========================

  onPhotoSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files[0]) {
      const file = input.files[0];

      if (!file.type.startsWith('image/')) {
        this.showError('Format invalide', 'Veuillez sélectionner une image valide (JPG, PNG, GIF, WEBP)');
        return;
      }

      if (file.size > 5 * 1024 * 1024) {
        this.showError('Fichier trop volumineux', `La taille de l'image ne doit pas dépasser 5 MB<br>Taille actuelle : ${(file.size / 1024 / 1024).toFixed(2)} MB`);
        return;
      }

      this.selectedPhoto = file;

      const reader = new FileReader();
      reader.onload = (e) => {
        this.photoPreviewUrl = e.target?.result as string;
      };
      reader.readAsDataURL(file);

      this.showToast('success', 'Photo sélectionnée avec succès !');
    }
  }

  removePhoto(): void {
    Swal.fire({
      title: 'Supprimer la photo ?',
      text: 'Voulez-vous vraiment supprimer la photo de profil ?',
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Oui, supprimer',
      cancelButtonText: 'Annuler',
      buttonsStyling: false,
      customClass: {
        popup: 'fajma-swal-popup',
        title: 'fajma-swal-title',
        confirmButton: 'fajma-swal-confirm',
        cancelButton: 'fajma-swal-cancel'
      }
    }).then((result) => {
      if (result.isConfirmed) {
        this.selectedPhoto = null;
        this.photoPreviewUrl = null;
        if (this.fileInput) {
          this.fileInput.nativeElement.value = '';
        }
        this.showToast('success', 'Photo supprimée');
      }
    });
  }

  triggerFileInput(): void {
    this.fileInput.nativeElement.click();
  }

  // ========================
  // SOUMISSION DU FORMULAIRE - INTÉGRATION API
  // ========================

  onSubmit(): void {
    if (this.userForm.valid) {
      this.isSubmitting = true;

      if (this.isEditMode) {
        this.updateUser();
      } else {
        this.createUser();
      }
    } else {
      this.markFormGroupTouched(this.userForm);
      this.showValidationError();
    }
  }

  private createUser(): void {
    const formData = { ...this.userForm.value };

    // Préparer les données pour l'API de création
    const createRequest: CreateUserRequest = {
      first_name: formData.first_name,
      last_name: formData.last_name,
      email: formData.email,
      contact_email: formData.contact_email || undefined,
      phone: formData.phone || undefined,
      password: formData.password,
      password_confirmation: formData.password_confirmation,
      role: formData.role,
      profile_photo: this.selectedPhoto || undefined
    };

    // Afficher le loader avec style Fajma
    Swal.fire({
      title: 'Création en cours...',
      html: `
        <div class="creation-progress">
          <div class="progress-icon">
            <i class="material-icons rotating">person_add</i>
          </div>
          <p>Création de <strong>${formData.first_name} ${formData.last_name}</strong></p>
          <div class="progress-bar"></div>
        </div>
      `,
      allowOutsideClick: false,
      showConfirmButton: false,
      customClass: {
        popup: 'fajma-swal-loading',
        htmlContainer: 'fajma-loading-content'
      },
      didOpen: () => {
        Swal.showLoading();
      }
    });

    // Utiliser l'AuthService pour l'inscription (plus approprié pour la création)
    const registerData: RegisterData = {
      first_name: createRequest.first_name,
      last_name: createRequest.last_name,
      email: createRequest.email,
      phone: createRequest.phone,
      password: createRequest.password,
      password_confirmation: createRequest.password_confirmation,
      role: createRequest.role,
      profile_photo: createRequest.profile_photo
    };

    this.authService.register(registerData).pipe(
      takeUntil(this.destroy$)
    ).subscribe({
      next: (response) => {
        this.isSubmitting = false;

        Swal.fire({
          title: 'Utilisateur créé !',
          html: `
            <div class="success-message">
              <div class="success-icon">
                <i class="material-icons">check_circle</i>
              </div>
              <p><strong>${response.user.first_name} ${response.user.last_name}</strong></p>
              <p>a été créé avec succès</p>
              <div class="user-details">
                <span class="user-email">${response.user.email}</span>
                <span class="user-role">${this.getRoleLabel(response.user.role)}</span>
              </div>
            </div>
          `,
          icon: 'success',
          confirmButtonText: 'Parfait !',
          timer: 4000,
          timerProgressBar: true,
          customClass: {
            popup: 'fajma-swal-success',
            confirmButton: 'fajma-swal-confirm'
          }
        });

        this.dialogRef.close(response.user);
      },
      error: (error) => {
        this.isSubmitting = false;
        this.showCreateError(error.message || 'Erreur lors de la création de l\'utilisateur');
      }
    });
  }

  private updateUser(): void {
    if (!this.data.user) return;

    const formData = { ...this.userForm.value };

    // Préparer les données pour l'API de mise à jour
    const updateRequest: UpdateUserRequest = {
      first_name: formData.first_name,
      last_name: formData.last_name,
      contact_email: formData.contact_email || undefined,
      phone: formData.phone || undefined,
      role: formData.role,
      is_active: formData.is_active,
      profile_photo: this.selectedPhoto || undefined
    };

    // Afficher le loader avec style Fajma
    Swal.fire({
      title: 'Modification en cours...',
      html: `
        <div class="update-progress">
          <div class="progress-icon">
            <i class="material-icons rotating">edit</i>
          </div>
          <p>Mise à jour de <strong>${formData.first_name} ${formData.last_name}</strong></p>
          <div class="progress-bar fajma-progress-bar"></div>
        </div>
      `,
      allowOutsideClick: false,
      showConfirmButton: false,
      customClass: {
        popup: 'fajma-swal-loading',
        htmlContainer: 'fajma-loading-content'
      },
      didOpen: () => {
        Swal.showLoading();
      }
    });

    this.userService.updateUser(this.data.user.id, updateRequest).pipe(
      takeUntil(this.destroy$)
    ).subscribe({
      next: (updatedUser) => {
        this.isSubmitting = false;

        Swal.fire({
          title: 'Utilisateur modifié !',
          html: `
            <div class="success-message">
              <div class="success-icon">
                <i class="material-icons">check_circle</i>
              </div>
              <p><strong>${updatedUser.first_name} ${updatedUser.last_name}</strong></p>
              <p>a été modifié avec succès</p>
              <div class="user-details">
                <span class="user-email">${updatedUser.email}</span>
                <span class="user-role">${this.getRoleLabel(updatedUser.role)}</span>
                <span class="user-status ${updatedUser.is_active ? 'active' : 'inactive'}">
                  ${updatedUser.is_active ? 'Actif' : 'Inactif'}
                </span>
              </div>
            </div>
          `,
          icon: 'success',
          confirmButtonText: 'Parfait !',
          timer: 3000,
          timerProgressBar: true,
          customClass: {
            popup: 'fajma-swal-success',
            confirmButton: 'fajma-swal-confirm'
          }
        });

        this.dialogRef.close(updatedUser);
      },
      error: (error) => {
        this.isSubmitting = false;
        this.showUpdateError(error.message || 'Erreur lors de la modification de l\'utilisateur');
      }
    });
  }

  private showCreateError(errorMessage: string): void {
    Swal.fire({
      title: 'Erreur de création',
      html: `
        <div class="error-message">
          <div class="error-icon">
            <i class="material-icons">error</i>
          </div>
          <p>${errorMessage}</p>
          <div class="error-hint">
            <i class="material-icons">info</i>
            <span>Vérifiez les informations saisies et réessayez</span>
          </div>
        </div>
      `,
      icon: 'error',
      confirmButtonText: 'Réessayer',
      customClass: {
        popup: 'fajma-swal-popup',
        title: 'fajma-swal-title',
        confirmButton: 'fajma-swal-confirm'
      }
    });
  }

  private showUpdateError(errorMessage: string): void {
    Swal.fire({
      title: 'Erreur de modification',
      html: `
        <div class="error-message">
          <div class="error-icon">
            <i class="material-icons">error</i>
          </div>
          <p>${errorMessage}</p>
          <div class="error-hint">
            <i class="material-icons">info</i>
            <span>Vérifiez les informations et réessayez</span>
          </div>
        </div>
      `,
      icon: 'error',
      confirmButtonText: 'Réessayer',
      customClass: {
        popup: 'fajma-swal-popup',
        title: 'fajma-swal-title',
        confirmButton: 'fajma-swal-confirm'
      }
    });
  }

  private showValidationError(): void {
    const errors = this.getFormErrors();

    Swal.fire({
      title: 'Formulaire incomplet',
      html: `
        <div class="validation-errors">
          <div class="validation-icon">
            <i class="material-icons">warning</i>
          </div>
          <p>Veuillez corriger les erreurs suivantes :</p>
          <ul class="error-list">
            ${errors.map(error => `<li><i class="material-icons">close</i> ${error}</li>`).join('')}
          </ul>
        </div>
      `,
      icon: 'warning',
      confirmButtonText: 'Corriger',
      customClass: {
        popup: 'fajma-swal-popup',
        title: 'fajma-swal-title',
        confirmButton: 'fajma-swal-confirm'
      }
    });
  }

  private getFormErrors(): string[] {
    const errors: string[] = [];

    Object.keys(this.userForm.controls).forEach(key => {
      const control = this.userForm.get(key);
      if (control && control.invalid && (control.dirty || control.touched)) {
        errors.push(this.getErrorMessage(key));
      }
    });

    if (this.userForm.hasError('mismatch')) {
      errors.push('Les mots de passe ne correspondent pas');
    }

    return errors;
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
    if (this.userForm.dirty || this.selectedPhoto) {
      Swal.fire({
        title: 'Annuler les modifications ?',
        text: 'Vous avez des modifications non sauvegardées. Voulez-vous vraiment quitter ?',
        icon: 'warning',
        showCancelButton: true,
        confirmButtonText: 'Oui, quitter',
        cancelButtonText: 'Continuer l\'édition',
        customClass: {
          popup: 'fajma-swal-popup',
          title: 'fajma-swal-title',
          confirmButton: 'fajma-swal-confirm',
          cancelButton: 'fajma-swal-cancel'
        }
      }).then((result) => {
        if (result.isConfirmed) {
          this.dialogRef.close();
        }
      });
    } else {
      this.dialogRef.close();
    }
  }

  // ========================
  // GETTERS ET HELPERS
  // ========================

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

  getErrorMessage(fieldName: string): string {
    const field = this.userForm.get(fieldName);
    if (!field || !field.errors) return '';

    if (field.hasError('required')) {
      const fieldLabels: { [key: string]: string } = {
        'first_name': 'Le prénom',
        'last_name': 'Le nom',
        'email': 'L\'email',
        'password': 'Le mot de passe',
        'password_confirmation': 'La confirmation du mot de passe',
        'role': 'Le rôle'
      };
      return `${fieldLabels[fieldName] || 'Ce champ'} est requis`;
    }

    if (field.hasError('email')) {
      return 'Format d\'email invalide';
    }

    if (field.hasError('fajmaEmail')) {
      return 'L\'email d\'authentification doit se terminer par @fajma.sn';
    }

    if (field.hasError('senegalPhone')) {
      return 'Format de téléphone sénégalais invalide (ex: +221 77 123 45 67)';
    }

    if (field.hasError('minlength')) {
      const minLength = field.errors['minlength'].requiredLength;
      return `Minimum ${minLength} caractères requis`;
    }

    if (field.hasError('pattern')) {
      if (fieldName === 'password') {
        return 'Le mot de passe doit contenir au moins une majuscule, une minuscule et un chiffre';
      }
    }

    if (this.userForm.hasError('mismatch') && fieldName === 'password_confirmation') {
      return 'Les mots de passe ne correspondent pas';
    }

    return 'Champ invalide';
  }

  getRoleLabel(role: string): string {
    const roleLabels: { [key: string]: string } = {
      'patient': 'Patient',
      'medecin': 'Médecin',
      'prestataire': 'Prestataire',
      'admin': 'Administrateur'
    };
    return roleLabels[role] || role;
  }

  getRoleIcon(role: string): string {
    const roleIcons: { [key: string]: string } = {
      'patient': 'person',
      'medecin': 'medical_services',
      'prestataire': 'business',
      'admin': 'admin_panel_settings'
    };
    return roleIcons[role] || 'person';
  }

  getRoleColor(role: string): string {
    const roleColors: { [key: string]: string } = {
      'patient': 'primary',
      'medecin': 'accent',
      'prestataire': 'warn',
      'admin': 'warn'
    };
    return roleColors[role] || 'primary';
  }

  // ========================
  // MÉTHODES POUR LA VALIDATION DU MOT DE PASSE
  // ========================

  hasMinLength(): boolean {
    const password = this.userForm.get('password')?.value || '';
    return password.length >= 8;
  }

  hasLowerCase(): boolean {
    const password = this.userForm.get('password')?.value || '';
    return /[a-z]/.test(password);
  }

  hasUpperCase(): boolean {
    const password = this.userForm.get('password')?.value || '';
    return /[A-Z]/.test(password);
  }

  hasNumber(): boolean {
    const password = this.userForm.get('password')?.value || '';
    return /\d/.test(password);
  }

  hasSpecialChar(): boolean {
    const password = this.userForm.get('password')?.value || '';
    return /[!@#$%^&*(),.?":{}|<>]/.test(password);
  }

  getPasswordStrength(): number {
    const password = this.userForm.get('password')?.value || '';
    let strength = 0;

    if (this.hasMinLength()) strength++;
    if (this.hasLowerCase()) strength++;
    if (this.hasUpperCase()) strength++;
    if (this.hasNumber()) strength++;
    if (this.hasSpecialChar()) strength++;

    return strength;
  }

  getPasswordStrengthText(): string {
    const strength = this.getPasswordStrength();
    const texts = ['Très faible', 'Faible', 'Moyen', 'Fort', 'Très fort'];
    return texts[strength - 1] || 'Aucun';
  }

  getPasswordStrengthColor(): string {
    const strength = this.getPasswordStrength();
    const colors = ['#f44336', '#ff9800', '#ffeb3b', '#8bc34a', '#4caf50'];
    return colors[strength - 1] || '#e0e0e0';
  }

  getPasswordStrengthPercentage(): number {
    return (this.getPasswordStrength() / 5) * 100;
  }

  // ========================
  // MÉTHODES UTILITAIRES
  // ========================

  private showError(title: string, text: string): void {
    Swal.fire({
      title,
      html: text,
      icon: 'error',
      confirmButtonText: 'OK',
      customClass: {
        popup: 'fajma-swal-popup',
        title: 'fajma-swal-title',
        confirmButton: 'fajma-swal-confirm'
      }
    });
  }

  private showToast(icon: 'success' | 'error' | 'warning' | 'info', title: string): void {
    const Toast = Swal.mixin({
      toast: true,
      position: 'top-end',
      showConfirmButton: false,
      timer: 3000,
      timerProgressBar: true,
      didOpen: (toast) => {
        toast.addEventListener('mouseenter', Swal.stopTimer);
        toast.addEventListener('mouseleave', Swal.resumeTimer);
      },
      customClass: {
        popup: 'fajma-toast',
        timerProgressBar: 'fajma-progress-bar'
      }
    });

    Toast.fire({
      icon,
      title
    });
  }

  formatPhoneNumber(event: any): void {
    let value = event.target.value.replace(/\D/g, '');

    if (value.startsWith('221')) {
      value = value.substring(3);
    }

    if (value.length > 0) {
      if (value.length <= 2) {
        value = `+221 ${value}`;
      } else if (value.length <= 5) {
        value = `+221 ${value.substring(0, 2)} ${value.substring(2)}`;
      } else if (value.length <= 7) {
        value = `+221 ${value.substring(0, 2)} ${value.substring(2, 5)} ${value.substring(5)}`;
      } else if (value.length <= 9) {
        value = `+221 ${value.substring(0, 2)} ${value.substring(2, 5)} ${value.substring(5, 7)} ${value.substring(7)}`;
      } else {
        value = `+221 ${value.substring(0, 2)} ${value.substring(2, 5)} ${value.substring(5, 7)} ${value.substring(7, 9)}`;
      }
    }

    this.userForm.get('phone')?.setValue(value);
  }
}