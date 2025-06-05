// ========================
// FORGOT PASSWORD COMPONENT (TypeScript)
// ========================
import { Component, OnInit, OnDestroy, Inject, PLATFORM_ID } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Subject } from 'rxjs';

// ========================
// INTERFACES
// ========================
interface ForgotPasswordData {
  email: string;
}

@Component({
  selector: 'app-forgot-password',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule
  ],
  templateUrl: './forgot-password.component.html',
  styleUrls: ['./forgot-password.component.css']
})
export class ForgotPasswordComponent implements OnInit, OnDestroy {

  // ========================
  // VARIABLES & GESTION DU CYCLE DE VIE
  // ========================

  private destroy$ = new Subject<void>();
  private isBrowser: boolean;

  // ========================
  // DONNÉES DU FORMULAIRE
  // ========================

  forgotPasswordData: ForgotPasswordData = {
    email: ''
  };

  // ========================
  // ÉTATS UI
  // ========================

  isLoading: boolean = false;
  errorMessage: string = '';
  successMessage: string = '';
  emailSent: boolean = false;

  // ========================
  // EMAIL ADMINISTRATEUR AUTORISÉ
  // ========================

  private readonly ADMIN_EMAIL = 'khady@fajma-admin.sn';

  constructor(
    private router: Router,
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

  // ========================
  // INITIALISATION
  // ========================

  /**
   * Vérifier si l'utilisateur est déjà connecté
   */
  private checkExistingAuth(): void {
    const authToken = this.getLocalStorageItem('fajma_auth_token');
    if (authToken) {
      this.router.navigate(['/dashboard']);
    }
  }

  // ========================
  // MÉTHODES PUBLIQUES
  // ========================

  /**
   * Gérer la soumission du formulaire de mot de passe oublié
   */
  onForgotPassword(): void {
    if (this.isFormValid()) {
      this.isLoading = true;
      this.errorMessage = '';
      this.successMessage = '';

      // Simulation d'envoi d'email
      setTimeout(() => {
        if (this.isAuthorizedEmail()) {
          this.handleSuccessfulRequest();
        } else {
          this.handleUnauthorizedEmail();
        }
        this.isLoading = false;
      }, 2000);
    } else {
      this.errorMessage = 'Veuillez entrer une adresse email valide.';
    }
  }

  /**
   * Retourner à la page de connexion
   */
  goBackToLogin(): void {
    this.router.navigate(['/login']);
  }


  gotoverify(): void {
  if (this.forgotPasswordData.email) {
    this.router.navigate(['/verify-otp'], {
      queryParams: { email: this.forgotPasswordData.email }
    });
  } else {
    this.errorMessage = 'Veuillez d\'abord entrer votre adresse email.';
  }
  }
  
  /**
   * Renvoyer l'email de réinitialisation
   */
  resendEmail(): void {
    this.emailSent = false;
    this.successMessage = '';
    this.onForgotPassword();
  }

  // ========================
  // MÉTHODES PRIVÉES - VALIDATION
  // ========================

  /**
   * Vérifier si le formulaire est valide
   */
  private isFormValid(): boolean {
    return this.forgotPasswordData.email.trim() !== '' &&
           this.isValidEmail(this.forgotPasswordData.email);
  }

  /**
   * Valider le format de l'email
   */
  private isValidEmail(email: string): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }

  /**
   * Vérifier si l'email est autorisé
   */
  private isAuthorizedEmail(): boolean {
    return this.forgotPasswordData.email === this.ADMIN_EMAIL;
  }

  // ========================
  // MÉTHODES PRIVÉES - GESTION DES RÉPONSES
  // ========================

  /**
   * Gérer une demande réussie
   */
  private handleSuccessfulRequest(): void {
    this.emailSent = true;
    this.successMessage = `Un email de réinitialisation a été envoyé à ${this.forgotPasswordData.email}. Veuillez vérifier votre boîte de réception et suivre les instructions.`;
    console.log('Email de réinitialisation envoyé avec succès');
  }

  /**
   * Gérer un email non autorisé
   */
  private handleUnauthorizedEmail(): void {
    this.errorMessage = 'Cette adresse email n\'est pas reconnue dans notre système. Veuillez contacter l\'administrateur.';
  }
}
