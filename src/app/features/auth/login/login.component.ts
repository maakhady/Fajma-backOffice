// src/app/features/auth/login/login.component.ts

// ========================
// IMPORTATIONS ANGULAR
// ========================
import { Component, OnInit, OnDestroy, Inject, PLATFORM_ID } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';

// ========================
// IMPORTATIONS SERVICES
// ========================
import { AuthService, LoginCredentials } from '../../../core/services/auth.service';

// ========================
// INTERFACES
// ========================
interface LoginData {
  email: string;
  password: string;
}

interface ValidationErrors {
  email: string[];
  password: string[];
}

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule
  ],
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.css']
})
export class LoginComponent implements OnInit, OnDestroy {

  // ========================
  // VARIABLES & GESTION DU CYCLE DE VIE
  // ========================

  private destroy$ = new Subject<void>();
  private isBrowser: boolean;

  // ========================
  // DONNÉES DU FORMULAIRE
  // ========================

  loginData: LoginData = {
    email: '',
    password: ''
  };

  // ========================
  // ÉTATS UI
  // ========================

  showPassword: boolean = false;
  rememberMe: boolean = false;
  isLoading: boolean = false;
  errorMessage: string = '';

  // ========================
  // VALIDATION TEMPS RÉEL
  // ========================

  validationErrors: ValidationErrors = {
    email: [],
    password: []
  };

  fieldTouched = {
    email: false,
    password: false
  };

  isFormValid: boolean = false;

  constructor(
    private router: Router,
    private authService: AuthService,
    @Inject(PLATFORM_ID) private platformId: Object
  ) {
    this.isBrowser = isPlatformBrowser(this.platformId);
  }

  // ========================
  // CYCLE DE VIE
  // ========================

  ngOnInit(): void {
    if (this.isBrowser) {
      this.checkExistingAuth();
      this.loadRememberMePreferences();
    }

    // Écouter l'état de chargement du service
    this.authService.isLoading$
      .pipe(takeUntil(this.destroy$))
      .subscribe(loading => {
        this.isLoading = loading;
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  // ========================
  // VALIDATION TEMPS RÉEL
  // ========================

  /**
   * Validation de l'email en temps réel
   */
  onEmailChange(): void {
    this.fieldTouched.email = true;
    this.validateEmail();
    this.updateFormValidity();
  }

  /**
   * Validation du mot de passe en temps réel
   */
  onPasswordChange(): void {
    this.fieldTouched.password = true;
    this.validatePassword();
    this.updateFormValidity();
  }

  /**
   * Validation de l'email
   */
  private validateEmail(): void {
    this.validationErrors.email = [];
    const email = this.loginData.email.trim();

    if (!email) {
      this.validationErrors.email.push('L\'email est requis');
      return;
    }

    if (email.length < 3) {
      this.validationErrors.email.push('L\'email doit contenir au moins 3 caractères');
    }

    if (!this.isValidEmailFormat(email)) {
      this.validationErrors.email.push('Format d\'email invalide');
    }
  }

  /**
   * Validation du mot de passe
   */
  private validatePassword(): void {
    this.validationErrors.password = [];
    const password = this.loginData.password;

    if (!password) {
      this.validationErrors.password.push('Le mot de passe est requis');
      return;
    }

    if (password.length < 6) {
      this.validationErrors.password.push('Le mot de passe doit contenir au moins 6 caractères');
    }

    if (password.length > 255) {
      this.validationErrors.password.push('Le mot de passe ne peut pas dépasser 255 caractères');
    }

    // Vérifications de sécurité optionnelles
    if (!/[A-Za-z]/.test(password)) {
      this.validationErrors.password.push('Le mot de passe doit contenir au moins une lettre');
    }
  }

  /**
   * Mettre à jour la validité du formulaire
   */
  private updateFormValidity(): void {
    this.isFormValid = this.validationErrors.email.length === 0 &&
                      this.validationErrors.password.length === 0 &&
                      this.loginData.email.trim() !== '' &&
                      this.loginData.password !== '';
  }

  /**
   * Vérifier si un champ a des erreurs et a été touché
   */
  hasFieldError(field: keyof ValidationErrors): boolean {
    return this.fieldTouched[field] && this.validationErrors[field].length > 0;
  }

  /**
   * Obtenir les erreurs d'un champ
   */
  getFieldErrors(field: keyof ValidationErrors): string[] {
    return this.hasFieldError(field) ? this.validationErrors[field] : [];
  }

  /**
   * Vérifier si un champ est valide
   */
  isFieldValid(field: keyof ValidationErrors): boolean {
    return this.fieldTouched[field] && this.validationErrors[field].length === 0 && this.loginData[field].trim() !== '';
  }

  /**
   * Obtenir les classes CSS pour un champ
   */
  getFieldClasses(field: keyof ValidationErrors): string {
    let classes = 'form-input';

    if (this.fieldTouched[field]) {
      if (this.hasFieldError(field)) {
        classes += ' error';
      } else if (this.isFieldValid(field)) {
        classes += ' valid';
      }
    }

    return classes;
  }

  // ========================
  // INITIALISATION
  // ========================

  /**
   * Vérifier si l'utilisateur est déjà connecté
   */
  private checkExistingAuth(): void {
    if (this.authService.isAuthenticated()) {
      this.router.navigate(['/dashboard']);
    }
  }

  /**
   * Charger les préférences de "se souvenir de moi"
   */
  private loadRememberMePreferences(): void {
    const preferences = this.authService.loadRememberMePreferences();
    this.rememberMe = preferences.rememberMe;

    if (preferences.savedEmail) {
      this.loginData.email = preferences.savedEmail;
      // Déclencher la validation pour l'email pré-rempli
      this.fieldTouched.email = true;
      this.validateEmail();
      this.updateFormValidity();
    }
  }

  // ========================
  // MÉTHODES PUBLIQUES
  // ========================

  /**
   * Basculer la visibilité du mot de passe
   */
  togglePasswordVisibility(): void {
    this.showPassword = !this.showPassword;
  }

  /**
   * Gérer la perte de focus (blur) sur un champ
   */
  onFieldBlur(field: keyof typeof this.fieldTouched): void {
    this.fieldTouched[field] = true;

    if (field === 'email') {
      this.validateEmail();
    } else if (field === 'password') {
      this.validatePassword();
    }

    this.updateFormValidity();
  }

  /**
   * Gérer la soumission du formulaire de connexion
   */
  onLogin(): void {
    // Marquer tous les champs comme touchés
    this.fieldTouched.email = true;
    this.fieldTouched.password = true;

    // Valider tous les champs
    this.validateEmail();
    this.validatePassword();
    this.updateFormValidity();

    if (!this.isFormValid) {
      this.errorMessage = 'Veuillez corriger les erreurs avant de continuer.';
      return;
    }

    this.errorMessage = '';

    const credentials: LoginCredentials = {
      email: this.loginData.email.trim(),
      password: this.loginData.password,
      rememberMe: this.rememberMe
    };

    this.authService.login(credentials)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          console.log('Connexion réussie:', response);

          // Sauvegarder les préférences "Se souvenir de moi"
          this.authService.saveRememberMePreferences(this.rememberMe, this.loginData.email);

          // Redirection selon le rôle de l'utilisateur
          this.redirectAfterLogin(response.user.role);
        },
        error: (error) => {
          console.error('Erreur de connexion:', error);
          this.errorMessage = error || 'Erreur lors de la connexion. Veuillez réessayer.';

          // Effacer le mot de passe pour la sécurité
          this.loginData.password = '';
          this.fieldTouched.password = false;
          this.validatePassword();
          this.updateFormValidity();
        }
      });
  }

  /**
   * Redirection après connexion selon le rôle
   */
  private redirectAfterLogin(role: string): void {
    switch (role) {
      case 'admin':
        this.router.navigate(['/dashboard']);
        break;
      case 'medecin':
        this.router.navigate(['/acces-refuse']);
        break;
      case 'patient':
        this.router.navigate(['/acces-refuse']);
        break;
      case 'prestataire':
        this.router.navigate(['/acces-refuse']);
        break;
      default:
        this.router.navigate(['/login']);
    }
  }

  // ========================
  // MÉTHODES PRIVÉES - VALIDATION
  // ========================

  /**
   * Valider le format de l'email
   */
  private isValidEmailFormat(email: string): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }

  // ========================
  // MÉTHODES PUBLIQUES - NAVIGATION
  // ========================

  /**
   * Aller à la page mot de passe oublié
   */
  goToForgotPassword(event: Event): void {
    event.preventDefault();
    this.router.navigate(['/forgot-password']);
  }

  /**
   * Aller à la page d'inscription (si nécessaire)
   */
  goToRegister(event: Event): void {
    event.preventDefault();
    // Décommentez si vous avez une page d'inscription
    // this.router.navigate(['/register']);
  }
}
