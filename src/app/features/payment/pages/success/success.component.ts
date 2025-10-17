// src/app/features/payment/pages/success/success.component.ts
import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatDividerModule } from '@angular/material/divider';

@Component({
  selector: 'app-payment-success',
  standalone: true,
  imports: [
    CommonModule, 
    MatCardModule, 
    MatButtonModule, 
    MatIconModule,
    MatDividerModule
  ],
  templateUrl: './success.component.html',
  styleUrls: ['./success.component.css']
})
export class PaymentSuccessComponent implements OnInit {
  // Paramètres de l'URL
  provider = '';
  reference = '';
  status = '';
  amount = '';
  cardNumber = '';
  transactionDate = '';

  // État du composant
  isLoading = true;

  constructor(
    private route: ActivatedRoute,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.loadPaymentData();
  }

  /**
   * Charge les données du paiement depuis les paramètres d'URL
   */
  private loadPaymentData(): void {
    this.route.queryParams.subscribe(params => {
      this.provider = params['provider'] || 'wave';
      this.reference = params['reference'] || 'N/A';
      this.status = params['status'] || 'success';
      this.amount = params['amount'] || '0';
      this.cardNumber = params['card_number'] || '';
      this.transactionDate = params['date'] || new Date().toISOString();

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
   * Formate la date de transaction
   */
  formatDate(dateString: string): string {
    if (!dateString) return 'N/A';
    
    const date = new Date(dateString);
    return new Intl.DateTimeFormat('fr-FR', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(date);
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
   * Navigation vers la liste des cartes
   */
  goToCards(): void {
    this.router.navigate(['/cards']);
  }

  /**
   * Navigation vers le tableau de bord
   */
  goToDashboard(): void {
    this.router.navigate(['/dashboard']);
  }

  /**
   * Navigation vers l'historique des transactions
   */
  goToTransactions(): void {
    this.router.navigate(['/transactions']);
  }

  /**
   * Télécharge le reçu de paiement
   */
  downloadReceipt(): void {
    // TODO: Implémenter la génération et le téléchargement du reçu
    console.log('Téléchargement du reçu pour la transaction:', this.reference);
    
    // Exemple d'implémentation future:
    // this.paymentService.downloadReceipt(this.reference).subscribe(...)
  }

  /**
   * Partage les détails du paiement
   */
  sharePayment(): void {
    if (navigator.share) {
      navigator.share({
        title: 'Paiement réussi',
        text: `Paiement de ${this.formatAmount(this.amount)} effectué avec succès via ${this.getProviderName()}`,
        url: window.location.href
      }).catch(err => console.log('Erreur lors du partage:', err));
    } else {
      // Fallback: copier le lien
      navigator.clipboard.writeText(window.location.href);
      console.log('Lien copié dans le presse-papiers');
    }
  }
}