// ========================
// IMPORTATIONS ANGULAR
// ========================
import { Component, OnInit, OnDestroy, Inject, PLATFORM_ID } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';

// ========================
// INTERFACES
// ========================
interface LoginData {
  email: string;
  password: string;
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
  // IDENTIFIANTS DE CONNEXION AUTORISÉS
  // ========================

  private readonly ADMIN_EMAIL = 'khady@fajma-admin.sn';
  private readonly ADMIN_PASSWORD = 'fajma2025';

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
      this.loadRememberMePreferences();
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
   * Vérifier si l'utilisateur est déjà connecté
   */
  private checkExistingAuth(): void {
    const authToken = this.getLocalStorageItem('fajma_auth_token');
    if (authToken) {
      this.router.navigate(['/dashboard']);
    }
  }

  /**
   * Charger les préférences de "se souvenir de moi"
   */
  private loadRememberMePreferences(): void {
    const rememberMe = this.getLocalStorageItem('fajma_remember_me');
    if (rememberMe === 'true') {
      this.rememberMe = true;
      const savedEmail = this.getLocalStorageItem('fajma_admin_email');
      if (savedEmail) {
        this.loginData.email = savedEmail;
      }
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
   * Gérer la soumission du formulaire de connexion
   */
  onLogin(): void {
    if (this.isFormValid()) {
      this.isLoading = true;
      this.errorMessage = '';

      // Simulation d'une authentification
      setTimeout(() => {
        if (this.authenticateUser()) {
          this.handleSuccessfulLogin();
        } else {
          this.handleFailedLogin();
        }
        this.isLoading = false;
      }, 1500);
    } else {
      this.errorMessage = 'Veuillez remplir tous les champs correctement.';
    }
  }

  // ========================
  // MÉTHODES PRIVÉES - VALIDATION
  // ========================

  /**
   * Vérifier si le formulaire est valide
   */
  private isFormValid(): boolean {
    return this.loginData.email.trim() !== '' &&
           this.loginData.password.trim() !== '' &&
           this.isValidEmail(this.loginData.email);
  }

  /**
   * Valider le format de l'email
   */
  private isValidEmail(email: string): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }

  // ========================
  // MÉTHODES PRIVÉES - AUTHENTIFICATION
  // ========================

  /**
   * Authentifier l'utilisateur
   */
  private authenticateUser(): boolean {
    return this.loginData.email === this.ADMIN_EMAIL &&
           this.loginData.password === this.ADMIN_PASSWORD;
  }

  /**
   * Gérer une connexion réussie
   */
  private handleSuccessfulLogin(): void {
    // Sauvegarder les informations de session
    this.saveAuthenticationData();

    // Rediriger vers le tableau de bord
    this.router.navigate(['/dashboard']);

    console.log('Connexion réussie - Redirection vers /dashboard');
  }

  /**
   * Gérer une connexion échouée
   */
  private handleFailedLogin(): void {
    this.errorMessage = 'Identifiants incorrects. Veuillez vérifier votre email et mot de passe.';

    // Effacer le mot de passe pour la sécurité
    this.loginData.password = '';
  }

  // ========================
  // MÉTHODES PRIVÉES - GESTION DES DONNÉES
  // ========================

  /**
   * Sauvegarder les données d'authentification
   */
  private saveAuthenticationData(): void {
    // Gestion du "se souvenir de moi"
    if (this.rememberMe) {
      this.setLocalStorageItem('fajma_remember_me', 'true');
      this.setLocalStorageItem('fajma_admin_email', this.loginData.email);
    } else {
      this.removeLocalStorageItem('fajma_remember_me');
      this.removeLocalStorageItem('fajma_admin_email');
    }

    // Sauvegarder le token d'authentification
    const authToken = this.generateAuthToken();
    this.setLocalStorageItem('fajma_auth_token', authToken);
    this.setLocalStorageItem('fajma_user_role', 'admin');
    this.setLocalStorageItem('fajma_user_email', this.loginData.email);
    this.setLocalStorageItem('fajma_login_time', new Date().toISOString());
  }

  /**
   * Générer un token d'authentification simple
   */
  private generateAuthToken(): string {
    const payload = {
      email: this.loginData.email,
      role: 'admin',
      timestamp: Date.now()
    };
    return btoa(JSON.stringify(payload));
  }
  // ========================
  // MÉTHODES PUBLIQUES - NAVIGATION
  // ========================
  goToForgotPassword(event: Event) {
    event.preventDefault(); // Empêche le comportement par défaut du lien
    this.router.navigate(['/forgot-password']);
  }
}
