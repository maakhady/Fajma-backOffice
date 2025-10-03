import { Component, Inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatDialogRef, MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatTabsModule } from '@angular/material/tabs';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatChipsModule } from '@angular/material/chips';
import { MatDividerModule } from '@angular/material/divider';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Transaction } from '../../../../core/models/transaction';
import { TransactionService } from '../../services/transaction.service';

export interface TransactionDetailDialogData {
  transaction: Transaction;
  isAdmin?: boolean;
}

interface StatusHistoryItem {
  status: string;
  date: Date;
  user?: string;
  comment?: string;
}

@Component({
  selector: 'app-transaction-detail',
  standalone: true,
  imports: [
    CommonModule,
    MatDialogModule,
    MatTabsModule,
    MatButtonModule,
    MatIconModule,
    MatChipsModule,
    MatDividerModule,
    MatProgressSpinnerModule,
    MatSnackBarModule,
    MatTooltipModule
  ],
  templateUrl: './transaction-detail.component.html',
  styleUrls: ['./transaction-detail.component.css']
})
export class TransactionDetailComponent implements OnInit {
  transaction: Transaction;
  isAdmin: boolean;
  loading = false;
  cancelling = false;

  // Historique simulé (à adapter selon votre backend)
  statusHistory: StatusHistoryItem[] = [];

  constructor(
    public dialogRef: MatDialogRef<TransactionDetailComponent>,
    @Inject(MAT_DIALOG_DATA) public data: TransactionDetailDialogData,
    private transactionService: TransactionService,
    private snackBar: MatSnackBar
  ) {
    this.transaction = data.transaction;
    this.isAdmin = data.isAdmin || false;
  }

  ngOnInit(): void {
    this.initializeStatusHistory();
  }

  /**
   * Initialise l'historique des statuts
   * À adapter selon votre backend si vous avez une vraie table d'historique
   */
  private initializeStatusHistory(): void {
    this.statusHistory = [
      {
        status: 'pending',
        date: new Date(this.transaction.created_at || new Date()),
        user: this.getUserFullName(),
        comment: 'Transaction créée'
      }
    ];

    if (this.transaction.paymentStatus?.name !== 'pending') {
      this.statusHistory.push({
        status: this.transaction.paymentStatus?.name || 'completed',
        date: new Date(this.transaction.updated_at || new Date()),
        comment: 'Statut mis à jour'
      });
    }
  }

  /**
   * Retourne le nom complet de l'utilisateur
   */
  private getUserFullName(): string {
    if (!this.transaction.user) return 'N/A';
    return `${this.transaction.user.first_name} ${this.transaction.user.last_name}`.trim();
  }

  /**
   * Ferme le dialog
   */
  close(): void {
    this.dialogRef.close();
  }

  /**
   * Annule une transaction (statut pending uniquement)
   */
  cancelTransaction(): void {
    if (this.transaction.paymentStatus?.name !== 'pending') {
      this.snackBar.open('Seules les transactions en attente peuvent être annulées', 'Fermer', {
        duration: 3000
      });
      return;
    }

    if (!confirm('Êtes-vous sûr de vouloir annuler cette transaction ?')) {
      return;
    }

    this.cancelling = true;

    // Utilise transaction_uid pour l'utilisateur, id pour l'admin
    const identifier = this.isAdmin
      ? this.transaction.id.toString()
      : this.transaction.transaction_uid;

    const apiCall = this.isAdmin
      ? this.transactionService.updateStatus(this.transaction.id, {
          payment_status_id: 4, // ID du statut "cancelled" (à adapter)
          reason: 'Annulation demandée par l\'utilisateur'
        })
      : this.transactionService.cancelTransaction(identifier);

    apiCall.subscribe({
      next: (updated) => {
        this.transaction = updated;
        this.snackBar.open('Transaction annulée avec succès', 'Fermer', {
          duration: 3000,
          panelClass: ['success-snackbar']
        });
        this.cancelling = false;
        this.dialogRef.close(updated); // Retourne la transaction mise à jour
      },
      error: (error) => {
        console.error('Erreur lors de l\'annulation:', error);
        this.snackBar.open(
          error.message || 'Erreur lors de l\'annulation de la transaction',
          'Fermer',
          {
            duration: 3000,
            panelClass: ['error-snackbar']
          }
        );
        this.cancelling = false;
      }
    });
  }

  /**
   * Imprime le reçu de transaction
   */
  printReceipt(): void {
    window.print();
  }

  /**
   * Télécharge le reçu
   * Option 1: Utilise l'endpoint backend si disponible
   * Option 2: Génère un fichier texte localement
   */
  downloadReceipt(): void {
    // Si vous avez l'endpoint backend /receipt, utilisez cette méthode:
    if (!this.isAdmin && this.transaction.transaction_uid) {
      this.transactionService.getReceipt(this.transaction.transaction_uid).subscribe({
        next: (blob) => {
          const url = window.URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          link.download = `recu-${this.transaction.transaction_uid}.pdf`;
          link.click();
          window.URL.revokeObjectURL(url);
          this.snackBar.open('Reçu téléchargé', 'Fermer', { duration: 2000 });
        },
        error: (error) => {
          console.error('Erreur lors du téléchargement:', error);
          // Fallback sur la génération locale
          this.downloadReceiptAsText();
        }
      });
    } else {
      // Sinon génération locale
      this.downloadReceiptAsText();
    }
  }

  /**
   * Télécharge le reçu en format texte (fallback)
   */
  private downloadReceiptAsText(): void {
    const receiptContent = this.generateReceiptText();
    const blob = new Blob([receiptContent], { type: 'text/plain;charset=utf-8' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `recu-${this.transaction.transaction_uid || this.transaction.id}.txt`;
    link.click();
    window.URL.revokeObjectURL(url);

    this.snackBar.open('Reçu téléchargé', 'Fermer', { duration: 2000 });
  }

  /**
   * Génère le contenu textuel du reçu
   */
  private generateReceiptText(): string {
    const userName = this.getUserFullName();
    const cardNumber = this.transaction.card?.card_number || 'N/A';
    const providerName = this.transaction.provider?.structure_name || 'N/A';

    return `
===========================================
           REÇU DE TRANSACTION
===========================================

ID Transaction: ${this.transaction.transaction_uid || this.transaction.id}
Date: ${new Date(this.transaction.created_at || new Date()).toLocaleString('fr-FR')}

-------------------------------------------
INFORMATIONS CLIENT
-------------------------------------------
Utilisateur: ${userName}
Email: ${this.transaction.user?.email || 'N/A'}

-------------------------------------------
DÉTAILS DE LA TRANSACTION
-------------------------------------------
Type: ${this.transaction.transactionType?.display_name || this.transaction.transactionType?.name || 'N/A'}
Montant: ${this.transaction.amount.toLocaleString('fr-FR')} FCFA
Statut: ${this.transaction.paymentStatus?.display_name || this.transaction.paymentStatus?.name || 'N/A'}
Moyen de paiement: ${this.transaction.paymentMean?.paymentType?.display_name || 'N/A'}

${this.transaction.card ? `
Carte: ${cardNumber}
Solde précédent: ${this.transaction.previous_balance.toLocaleString('fr-FR')} FCFA
Solde actuel: ${this.transaction.current_balance.toLocaleString('fr-FR')} FCFA
` : ''}

${this.transaction.description ? `Description: ${this.transaction.description}` : ''}

-------------------------------------------
FOURNISSEUR
-------------------------------------------
${providerName}

===========================================
        Merci pour votre confiance!
===========================================
    `;
  }


  /**
   * Retourne la couleur du chip selon le statut
   */
  getStatusColor(): string {
    const status = this.transaction.paymentStatus?.name?.toLowerCase();
    switch (status) {
      case 'paid':
      case 'completed':
      case 'success':
        return 'success';
      case 'pending':
      case 'processing':
        return 'warning';
      case 'failed':
      case 'cancelled':
        return 'error';
      default:
        return 'default';
    }
  }

  /**
   * Retourne l'icône selon le statut
   */
  getStatusIcon(): string {
    const status = this.transaction.paymentStatus?.name?.toLowerCase();
    switch (status) {
      case 'paid':
      case 'completed':
      case 'success':
        return 'check_circle';
      case 'pending':
        return 'schedule';
      case 'processing':
        return 'sync';
      case 'failed':
        return 'error';
      case 'cancelled':
        return 'cancel';
      default:
        return 'info';
    }
  }

  /**
   * Vérifie si la transaction peut être annulée
   */
  canCancel(): boolean {
    return this.transaction.paymentStatus?.name === 'pending' && !this.cancelling;
  }

  /**
   * Retourne le nom d'affichage de la devise
   */
  getCurrency(): string {
    // Par défaut FCFA pour l'Afrique de l'Ouest
    return 'FCFA';
  }

  /**
   * Formate un montant avec la devise
   */
  formatAmount(amount: number): string {
    return `${amount.toLocaleString('fr-FR')} ${this.getCurrency()}`;
  }

  /**
   * Retourne les métadonnées formatées pour l'affichage
   */
  getMetadata(): any {
    return this.transaction.metadata || {};
  }
}
