// ========================
// RESET PASSWORD COMPONENT (TypeScript)
// ========================
import { Component, OnInit, OnDestroy, Inject, PLATFORM_ID } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { Subject } from 'rxjs';

// ========================
// INTERFACES
// ========================
interface ResetPasswordData {
  newPassword: string;
  confirmPassword: string;
}

interface PasswordStrength {
  score: number;
  label: string;
  color: string;
  suggestions: string[];
}

@Component({
  selector: 'app-reset-password',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule
  ],
  templateUrl: './reset-password.component.html',
  styleUrls: ['./reset-password.component.css']
})
export class ResetPasswordComponent implements OnInit, OnDestroy {

  // ========================
  // VARIABLES & GESTION DU CYCLE DE VIE
  // ========================

  private destroy$ = new Subject<void>();
  private isBrowser: boolean;

  // ========================
  // DONNÉES DU FORMULAIRE
  // ========================

  resetPasswordData: ResetPasswordData = {
    newPassword: '',
    confirmPassword: ''
  };

  // ========================
  // ÉTATS UI
  // ========================

  isLoading: boolean = false;
  errorMessage: string = '';
  successMessage: string = '';
  email: string = '';
  isVerified: boolean = false;
  passwordResetComplete: boolean = false;

  // Gestion de la visibilité des mots de passe
  showNewPassword: boolean = false;
  showConfirmPassword: boolean = false;

  // Force du mot de passe
  passwordStrength: PasswordStrength = {
    score: 0,
    label: '',
    color: '',
    suggestions: []
  };

  // ========================
  // RÈGLES DE VALIDATION
  // ========================

  private readonly PASSWORD_MIN_LENGTH = 8;
  private readonly PASSWORD_REQUIREMENTS = {
    minLength: 8,
    hasUppercase: /[A-Z]/,
    hasLowercase: /[a-z]/,
    hasNumbers: /\d/,
    hasSpecialChars: /[!@#$%^&*(),.?":{}|<>]/
  };

  constructor(
    private router: Router,
    private route: ActivatedRoute,
    @Inject(PLATFORM_ID) private platformId: Object
  ) {
    this.isBrowser = isPlatformBrowser(this.platformId);
  }

  // ========================
  // CYCLE DE VIE
  // ========================

  ngOnInit(): void {
    if (this.isBrowser) {
      this.validateAccess();
    }
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  // ========================
  // MÉTHODES UTILITAIRES POUR LOCALSTORAGE
  // ========================

  /**
   * Obtenir un élément du localStorage de manière sécurisée
   */
  private getLocalStorageItem(key: string): string | null {
    if (this.isBrowser && typeof localStorage !== 'undefined') {
      return localStorage.getItem(key);
    }
    return null;
  }

  /**
   * Définir un élément dans le localStorage de manière sécurisée
   */
  private setLocalStorageItem(key: string, value: string): void {
    if (this.isBrowser && typeof localStorage !== 'undefined') {
      localStorage.setItem(key, value);
    }
  }

  /**
   * Supprimer un élément du localStorage de manière sécurisée
   */
  private removeLocalStorageItem(key: string): void {
    if (this.isBrowser && typeof localStorage !== 'undefined') {
      localStorage.removeItem(key);
    }
  }

  // ========================
  // INITIALISATION
  // ========================

  /**
   * Valider l'accès à la page de réinitialisation
   */
  private validateAccess(): void {
    this.route.queryParams.subscribe(params => {
      this.email = params['email'] || this.getLocalStorageItem('verified_email') || '';
      this.isVerified = params['verified'] === 'true' || this.getLocalStorageItem('otp_verified') === 'true';

      if (!this.email || !this.isVerified) {
        // Rediriger vers forgot-password si pas d'accès valide
        this.router.navigate(['/forgot-password']);
      }
    });
  }

  // ========================
  // MÉTHODES PUBLIQUES - GESTION DU FORMULAIRE
  // ========================

  /**
   * Gérer la soumission du formulaire
   */
  onResetPassword(): void {
    if (this.isFormValid()) {
      this.isLoading = true;
      this.errorMessage = '';

      // Simulation de réinitialisation
      setTimeout(() => {
        this.handleSuccessfulReset();
        this.isLoading = false;
      }, 2000);
    }
  }

  /**
   * Basculer la visibilité du nouveau mot de passe
   */
  toggleNewPasswordVisibility(): void {
    this.showNewPassword = !this.showNewPassword;
  }

  /**
   * Basculer la visibilité de la confirmation
   */
  toggleConfirmPasswordVisibility(): void {
    this.showConfirmPassword = !this.showConfirmPassword;
  }

  /**
   * Gérer le changement du nouveau mot de passe
   */
  onNewPasswordChange(): void {
    this.passwordStrength = this.calculatePasswordStrength(this.resetPasswordData.newPassword);
    this.clearErrors();
  }

  /**
   * Gérer le changement de la confirmation
   */
  onConfirmPasswordChange(): void {
    this.clearErrors();
  }

  /**
   * Retourner à la page de connexion
   */
  goBackToLogin(): void {
    this.clearStoredData();
    this.router.navigate(['/login']);
  }

  /**
   * Continuer vers le dashboard après réinitialisation
   */
  continueToDashboard(): void {
    this.clearStoredData();
    this.router.navigate(['/login']);
  }

  // ========================
  // MÉTHODES PRIVÉES - VALIDATION
  // ========================

  /**
   * Vérifier si le formulaire est valide
   */
  private isFormValid(): boolean {
    const errors = this.getValidationErrors();
    if (errors.length > 0) {
      this.errorMessage = errors[0];
      return false;
    }
    return true;
  }

  /**
   * Obtenir les erreurs de validation
   */
  private getValidationErrors(): string[] {
    const errors: string[] = [];

    if (!this.resetPasswordData.newPassword) {
      errors.push('Le nouveau mot de passe est requis.');
    } else if (!this.isPasswordStrong(this.resetPasswordData.newPassword)) {
      errors.push('Le mot de passe doit contenir au moins 8 caractères, une majuscule, une minuscule, un chiffre et un caractère spécial.');
    }

    if (!this.resetPasswordData.confirmPassword) {
      errors.push('La confirmation du mot de passe est requise.');
    } else if (this.resetPasswordData.newPassword !== this.resetPasswordData.confirmPassword) {
      errors.push('Les mots de passe ne correspondent pas.');
    }

    return errors;
  }

  /**
   * Vérifier si le mot de passe est suffisamment fort
   */
  private isPasswordStrong(password: string): boolean {
    const reqs = this.PASSWORD_REQUIREMENTS;
    return password.length >= reqs.minLength &&
           reqs.hasUppercase.test(password) &&
           reqs.hasLowercase.test(password) &&
           reqs.hasNumbers.test(password) &&
           reqs.hasSpecialChars.test(password);
  }

  /**
   * Calculer la force du mot de passe
   */
  private calculatePasswordStrength(password: string): PasswordStrength {
    if (!password) {
      return { score: 0, label: '', color: '', suggestions: [] };
    }

    let score = 0;
    const suggestions: string[] = [];
    const reqs = this.PASSWORD_REQUIREMENTS;

    // Vérifications
    if (password.length >= reqs.minLength) score++;
    else suggestions.push('Au moins 8 caractères');

    if (reqs.hasUppercase.test(password)) score++;
    else suggestions.push('Une lettre majuscule');

    if (reqs.hasLowercase.test(password)) score++;
    else suggestions.push('Une lettre minuscule');

    if (reqs.hasNumbers.test(password)) score++;
    else suggestions.push('Un chiffre');

    if (reqs.hasSpecialChars.test(password)) score++;
    else suggestions.push('Un caractère spécial');

    // Bonus pour la longueur
    if (password.length >= 12) score++;

    // Déterminer le niveau
    let label = '';
    let color = '';

    if (score <= 2) {
      label = 'Très faible';
      color = '#e74c3c';
    } else if (score <= 3) {
      label = 'Faible';
      color = '#f39c12';
    } else if (score <= 4) {
      label = 'Moyen';
      color = '#f1c40f';
    } else if (score <= 5) {
      label = 'Fort';
      color = '#27ae60';
    } else {
      label = 'Très fort';
      color = '#2ecc71';
    }

    return { score, label, color, suggestions };
  }

  // ========================
  // MÉTHODES PUBLIQUES - GETTERS
  // ========================

  /**
   * Vérifier si les mots de passe correspondent
   */
  public doPasswordsMatch(): boolean {
    return this.resetPasswordData.newPassword === this.resetPasswordData.confirmPassword &&
           this.resetPasswordData.confirmPassword !== '';
  }

  /**
   * Obtenir l'email masqué
   */
  public getMaskedEmail(): string {
    if (!this.email) return '';

    const [localPart, domain] = this.email.split('@');
    if (localPart.length <= 2) return this.email;

    const maskedLocal = localPart[0] + '*'.repeat(localPart.length - 2) + localPart[localPart.length - 1];
    return `${maskedLocal}@${domain}`;
  }

  /**
   * Obtenir le pourcentage de force du mot de passe
   */
  public getPasswordStrengthPercentage(): number {
    return Math.min((this.passwordStrength.score / 5) * 100, 100);
  }

  // ========================
  // MÉTHODES PRIVÉES - UTILITAIRES
  // ========================

  /**
   * Effacer les messages d'erreur
   */
  private clearErrors(): void {
    this.errorMessage = '';
  }

  /**
   * Nettoyer les données stockées
   */
  private clearStoredData(): void {
    this.removeLocalStorageItem('otp_verified');
    this.removeLocalStorageItem('verified_email');
  }

  /**
   * Gérer une réinitialisation réussie
   */
  private handleSuccessfulReset(): void {
    this.passwordResetComplete = true;
    this.successMessage = 'Votre mot de passe a été réinitialisé avec succès !';

    // Nettoyer les données sensibles
    this.resetPasswordData = {
      newPassword: '',
      confirmPassword: ''
    };

    console.log('Mot de passe réinitialisé avec succès pour:', this.email);
  }
}
