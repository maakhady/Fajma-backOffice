// ========================
// VERIFY OTP COMPONENT (TypeScript)
// ========================
import { Component, OnInit, OnDestroy, Inject, PLATFORM_ID, ElementRef, ViewChildren, QueryList } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { Subject } from 'rxjs';

// ========================
// INTERFACES
// ========================
interface OtpData {
  digit1: string;
  digit2: string;
  digit3: string;
  digit4: string;
  digit5: string;
  digit6: string;
}

@Component({
  selector: 'app-verify-otp',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule
  ],
  templateUrl: './verify-otp.component.html',
  styleUrls: ['./verify-otp.component.css']
})
export class VerifyOtpComponent implements OnInit, OnDestroy {

  // ========================
  // VARIABLES & GESTION DU CYCLE DE VIE
  // ========================

  private destroy$ = new Subject<void>();
  private isBrowser: boolean;

  @ViewChildren('otpInput') otpInputs!: QueryList<ElementRef>;

  // ========================
  // DONNÉES DU FORMULAIRE
  // ========================

  otpData: OtpData = {
    digit1: '',
    digit2: '',
    digit3: '',
    digit4: '',
    digit5: '',
    digit6: ''
  };

  // ========================
  // ÉTATS UI
  // ========================

  isLoading: boolean = false;
  errorMessage: string = '';
  successMessage: string = '';
  email: string = '';

  // Timer pour renvoyer le code
  resendTimer: number = 60;
  canResend: boolean = false;
  private timerInterval: any;

  // ========================
  // CODE OTP CORRECT (pour simulation)
  // ========================
  private readonly CORRECT_OTP = '123456';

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
      this.getEmailFromRoute();
      this.startResendTimer();
    }
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
    if (this.timerInterval) {
      clearInterval(this.timerInterval);
    }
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

  // ========================
  // INITIALISATION
  // ========================

  /**
   * Récupérer l'email depuis les paramètres de route
   */
  private getEmailFromRoute(): void {
    this.route.queryParams.subscribe(params => {
      this.email = params['email'] || '';
      if (!this.email) {
        // Si pas d'email, rediriger vers forgot-password
        this.router.navigate(['/forgot-password']);
      }
    });
  }

  /**
   * Démarrer le timer pour renvoyer le code
   */
  private startResendTimer(): void {
    this.canResend = false;
    this.resendTimer = 60;

    this.timerInterval = setInterval(() => {
      this.resendTimer--;
      if (this.resendTimer <= 0) {
        this.canResend = true;
        clearInterval(this.timerInterval);
      }
    }, 1000);
  }

  // ========================
  // MÉTHODES PUBLIQUES - GESTION OTP
  // ========================

  /**
   * Gérer la saisie dans les champs OTP
   */
  onOtpInput(event: any, currentIndex: number): void {
    const input = event.target;
    const value = input.value;

    // Permettre seulement les chiffres
    if (!/^\d$/.test(value) && value !== '') {
      input.value = '';
      return;
    }

    // Passer au champ suivant si un chiffre est saisi
    if (value && currentIndex < 5) {
      const nextInput = this.otpInputs.toArray()[currentIndex + 1];
      if (nextInput) {
        nextInput.nativeElement.focus();
      }
    }

    // Vérifier automatiquement si tous les champs sont remplis
    setTimeout(() => {
      if (this.isOtpComplete()) {
        this.verifyOtp();
      }
    }, 100);
  }

  /**
   * Gérer la touche retour arrière
   */
  onOtpKeydown(event: KeyboardEvent, currentIndex: number): void {
    if (event.key === 'Backspace') {
      const input = event.target as HTMLInputElement;

      // Si le champ actuel est vide, aller au champ précédent
      if (!input.value && currentIndex > 0) {
        const prevInput = this.otpInputs.toArray()[currentIndex - 1];
        if (prevInput) {
          prevInput.nativeElement.focus();
        }
      }
    }
  }

  /**
   * Gérer le collage de code OTP
   */
  onOtpPaste(event: ClipboardEvent): void {
    event.preventDefault();
    const pastedData = event.clipboardData?.getData('text') || '';

    // Vérifier si c'est un code à 6 chiffres
    if (/^\d{6}$/.test(pastedData)) {
      const digits = pastedData.split('');

      // Remplir tous les champs
      this.otpData.digit1 = digits[0];
      this.otpData.digit2 = digits[1];
      this.otpData.digit3 = digits[2];
      this.otpData.digit4 = digits[3];
      this.otpData.digit5 = digits[4];
      this.otpData.digit6 = digits[5];

      // Mettre à jour les inputs
      this.otpInputs.toArray().forEach((input, index) => {
        input.nativeElement.value = digits[index];
      });

      // Vérifier automatiquement
      setTimeout(() => {
        this.verifyOtp();
      }, 100);
    }
  }

  /**
   * Vérifier le code OTP
   */
  verifyOtp(): void {
    if (!this.isOtpComplete()) {
      this.errorMessage = 'Veuillez saisir le code complet à 6 chiffres.';
      return;
    }

    this.isLoading = true;
    this.errorMessage = '';

    const enteredOtp = this.getEnteredOtp();

    // Simulation de vérification
    setTimeout(() => {
      if (enteredOtp === this.CORRECT_OTP) {
        this.handleSuccessfulVerification();
      } else {
        this.handleFailedVerification();
      }
      this.isLoading = false;
    }, 1500);
  }

  /**
   * Renvoyer le code OTP
   */
  resendOtp(): void {
    if (!this.canResend) return;

    this.isLoading = true;
    this.errorMessage = '';
    this.clearOtpFields();

    // Simulation d'envoi
    setTimeout(() => {
      this.successMessage = 'Un nouveau code a été envoyé à votre adresse email.';
      this.startResendTimer();
      this.isLoading = false;

      // Effacer le message de succès après 3 secondes
      setTimeout(() => {
        this.successMessage = '';
      }, 3000);
    }, 2000);
  }

  /**
   * Retourner à la page de mot de passe oublié
   */
  goBackToForgotPassword(): void {
    this.router.navigate(['/forgot-password']);
  }


  goToResetPassword(): void {
  // Marquer comme vérifié (simulation pour test)
  this.setLocalStorageItem('otp_verified', 'true');
  this.setLocalStorageItem('verified_email', this.email);

  // Naviguer avec les paramètres requis
  this.router.navigate(['/reset-password'], {
    queryParams: {
      email: this.email,
      verified: 'true'
    }
  });
}




  // ========================
  // MÉTHODES PRIVÉES - UTILITAIRES
  // ========================

  /**
   * Vérifier si tous les champs OTP sont remplis
   */
  public isOtpComplete(): boolean {
    return Object.values(this.otpData).every(digit => digit.trim() !== '');
  }


  /**
   * Obtenir le code OTP saisi
   */
  private getEnteredOtp(): string {
    return Object.values(this.otpData).join('');
  }

  /**
   * Vider tous les champs OTP
   */
  private clearOtpFields(): void {
    this.otpData = {
      digit1: '',
      digit2: '',
      digit3: '',
      digit4: '',
      digit5: '',
      digit6: ''
    };

    // Vider également les inputs DOM
    this.otpInputs?.toArray().forEach(input => {
      input.nativeElement.value = '';
    });

    // Focus sur le premier champ
    if (this.otpInputs?.first) {
      this.otpInputs.first.nativeElement.focus();
    }
  }

  // ========================
  // MÉTHODES PRIVÉES - GESTION DES RÉPONSES
  // ========================

  /**
   * Gérer une vérification réussie
   */
  private handleSuccessfulVerification(): void {
    this.successMessage = 'Code vérifié avec succès !';

    // Sauvegarder l'état de vérification
    this.setLocalStorageItem('otp_verified', 'true');
    this.setLocalStorageItem('verified_email', this.email);

    // Rediriger vers la page de réinitialisation de mot de passe
    setTimeout(() => {
      this.router.navigate(['/reset-password'], {
        queryParams: { email: this.email, verified: 'true' }
      });
    }, 1500);
  }

  /**
   * Gérer une vérification échouée
   */
  private handleFailedVerification(): void {
    this.errorMessage = 'Code incorrect. Veuillez réessayer.';
    this.clearOtpFields();
  }

  // ========================
  // MÉTHODES PUBLIQUES - UTILITAIRES UI
  // ========================

  /**
   * Obtenir le temps restant formaté
   */
  getFormattedTime(): string {
    const minutes = Math.floor(this.resendTimer / 60);
    const seconds = this.resendTimer % 60;
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  }

  /**
   * Masquer l'email pour la sécurité
   */
  getMaskedEmail(): string {
    if (!this.email) return '';

    const [localPart, domain] = this.email.split('@');
    if (localPart.length <= 2) return this.email;

    const maskedLocal = localPart[0] + '*'.repeat(localPart.length - 2) + localPart[localPart.length - 1];
    return `${maskedLocal}@${domain}`;
  }
}
