// src/app/features/payment/pages/error/error.component.ts
import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatDividerModule } from '@angular/material/divider';
import { MatExpansionModule } from '@angular/material/expansion';

@Component({
  selector: 'app-payment-error',
  standalone: true,
  imports: [
    CommonModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatDividerModule,
    MatExpansionModule
  ],
  templateUrl: './error.component.html',
  styleUrls: ['./error.component.css']
})
export class PaymentErrorComponent implements OnInit {
  // Paramètres de l'URL
  provider = '';
  reference = '';
  status = '';
  amount = '';
  errorCode = '';
  errorMessage = '';
  cardNumber = '';

  // État du composant
  isLoading = true;
  showTechnicalDetails = false;

  constructor(
    private route: ActivatedRoute,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.loadErrorData();
  }

  /**
   * Charge les données d'erreur depuis les paramètres d'URL
   */
  private loadErrorData(): void {
    this.route.queryParams.subscribe(params => {
      this.provider = params['provider'] || 'wave';
      this.reference = params['reference'] || 'N/A';
      this.status = params['status'] || 'failed';
      this.amount = params['amount'] || '0';
      this.errorCode = params['error_code'] || 'UNKNOWN_ERROR';
      this.errorMessage = params['error_message'] || 'Une erreur est survenue lors du paiement';
      this.cardNumber = params['card_number'] || '';

      // Simuler un petit délai de chargement pour l'animation
      setTimeout(() => {
        this.isLoading = false;
      }, 300);
    });
  }

  /**
   * Formate le montant en FCFA
   */
  formatAmount(amount: string | number): string {
    const numAmount = typeof amount === 'string' ? parseFloat(amount) : amount;
    return new Intl.NumberFormat('fr-FR', {
      style: 'currency',
      currency: 'XOF',
      minimumFractionDigits: 0
    }).format(numAmount);
  }

  /**
   * Masque le numéro de carte
   */
  maskCardNumber(cardNumber: string): string {
    if (!cardNumber || cardNumber.length <= 4) return '****';
    return '****' + cardNumber.slice(-4);
  }

  /**
   * Obtient le nom du provider formaté
   */
  getProviderName(): string {
    const providers: { [key: string]: string } = {
      'wave': 'Wave',
      'orange_money': 'Orange Money',
      'om': 'Orange Money'
    };
    return providers[this.provider.toLowerCase()] || 'Wave';
  }

  /**
   * Obtient l'icône du provider
   */
  getProviderIcon(): string {
    const icons: { [key: string]: string } = {
      'wave': 'waves',
      'orange_money': 'phone_android',
      'om': 'phone_android'
    };
    return icons[this.provider.toLowerCase()] || 'payment';
  }

  /**
   * Obtient le message d'erreur user-friendly
   */
  getUserFriendlyErrorMessage(): string {
    const errorMessages: { [key: string]: string } = {
      'INSUFFICIENT_FUNDS': 'Solde insuffisant sur votre compte ' + this.getProviderName(),
      'PAYMENT_CANCELLED': 'Vous avez annulé le paiement',
      'PAYMENT_TIMEOUT': 'Le délai de paiement a expiré',
      'INVALID_CREDENTIALS': 'Identifiants de paiement invalides',
      'NETWORK_ERROR': 'Erreur de connexion réseau',
      'PROVIDER_ERROR': 'Erreur du service ' + this.getProviderName(),
      'TRANSACTION_DECLINED': 'Transaction refusée par ' + this.getProviderName(),
      'CARD_BLOCKED': 'Votre carte est bloquée',
      'LIMIT_EXCEEDED': 'Limite de transaction dépassée',
      'UNKNOWN_ERROR': 'Une erreur inconnue est survenue'
    };

    return errorMessages[this.errorCode] || this.errorMessage;
  }

  /**
   * Obtient les suggestions d'action selon le type d'erreur
   */
  getActionSuggestions(): string[] {
    const suggestions: { [key: string]: string[] } = {
      'INSUFFICIENT_FUNDS': [
        'Vérifiez le solde de votre compte ' + this.getProviderName(),
        'Rechargez votre compte avant de réessayer',
        'Essayez avec un montant inférieur'
      ],
      'PAYMENT_CANCELLED': [
        'Réessayez le paiement si vous le souhaitez',
        'Vérifiez les détails de la transaction avant de confirmer'
      ],
      'PAYMENT_TIMEOUT': [
        'Assurez-vous d\'avoir une connexion internet stable',
        'Réessayez le paiement',
        'Complétez la transaction dans le délai imparti'
      ],
      'INVALID_CREDENTIALS': [
        'Vérifiez vos identifiants ' + this.getProviderName(),
        'Assurez-vous d\'utiliser le bon compte',
        'Réinitialisez votre code PIN si nécessaire'
      ],
      'NETWORK_ERROR': [
        'Vérifiez votre connexion internet',
        'Réessayez dans quelques instants',
        'Contactez votre opérateur si le problème persiste'
      ],
      'CARD_BLOCKED': [
        'Contactez le support pour débloquer votre carte',
        'Vérifiez le statut de votre carte dans votre profil'
      ],
      'LIMIT_EXCEEDED': [
        'Vérifiez vos limites de transaction',
        'Effectuez plusieurs transactions plus petites',
        'Contactez le support pour augmenter votre limite'
      ]
    };

    return suggestions[this.errorCode] || [
      'Vérifiez vos informations de paiement',
      'Réessayez dans quelques instants',
      'Contactez le support si le problème persiste'
    ];
  }

  /**
   * Toggle l'affichage des détails techniques
   */
  toggleTechnicalDetails(): void {
    this.showTechnicalDetails = !this.showTechnicalDetails;
  }

  /**
   * Navigation vers la liste des cartes pour réessayer
   */
  retryPayment(): void {
    this.router.navigate(['/cards']);
  }

  /**
   * Navigation vers le tableau de bord
   */
  goToDashboard(): void {
    this.router.navigate(['/dashboard']);
  }

  /**
   * Navigation vers le support
   */
  contactSupport(): void {
    // TODO: Implémenter la navigation vers le support
    console.log('Contacter le support pour l\'erreur:', this.errorCode);
    // Exemple: this.router.navigate(['/support'], { queryParams: { error: this.errorCode } });
  }

  /**
   * Copie la référence de transaction
   */
  copyReference(): void {
    if (navigator.clipboard && this.reference !== 'N/A') {
      navigator.clipboard.writeText(this.reference).then(() => {
        console.log('Référence copiée:', this.reference);
        // TODO: Afficher un toast de confirmation
      });
    }
  }

  /**
   * Vérifie si l'erreur est critique (nécessite support)
   */
  isCriticalError(): boolean {
    const criticalErrors = ['CARD_BLOCKED', 'INVALID_CREDENTIALS', 'LIMIT_EXCEEDED'];
    return criticalErrors.includes(this.errorCode);
  }

  /**
   * Vérifie si l'utilisateur peut réessayer
   */
  canRetry(): boolean {
    const nonRetryableErrors = ['CARD_BLOCKED', 'INVALID_CREDENTIALS'];
    return !nonRetryableErrors.includes(this.errorCode);
  }
}