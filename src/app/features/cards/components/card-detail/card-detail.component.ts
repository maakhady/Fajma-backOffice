// src/app/features/cards/components/card-detail/card-detail.component.ts
import { Component, Inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatDialogModule, MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatTabsModule } from '@angular/material/tabs';
import { MatDividerModule } from '@angular/material/divider';
import { MatChipsModule } from '@angular/material/chips';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatMenuModule } from '@angular/material/menu';
import { MatBadgeModule } from '@angular/material/badge';

import * as QRCode from 'qrcode';
import { forkJoin, of } from 'rxjs';
import { catchError, finalize } from 'rxjs/operators';

import { Card, Transaction, CardUtils } from '../../../../core/models/card';
import { CardService } from '../../services/card.service';

export interface CardDetailDialogData {
  cardId: number;
}

@Component({
  selector: 'app-card-detail',
  standalone: true,
  imports: [
    CommonModule, MatDialogModule, MatButtonModule, MatIconModule, MatProgressSpinnerModule,
    MatSnackBarModule, MatTabsModule, MatDividerModule, MatChipsModule, MatTooltipModule, MatMenuModule, MatBadgeModule
  ],
  templateUrl: './card-detail.component.html',
  styleUrls: ['./card-detail.component.css']
})
export class CardDetailComponent implements OnInit {
  card!: Card;
  transactions: Transaction[] = [];
  qrCodeDataUrl: string | null = null;
  isLoading = true;
  isLoadingTransactions = false;

  // Exposer CardUtils et Math au template pour un accès direct
  CardUtils = CardUtils;
  Math = Math;

  constructor(
    public dialogRef: MatDialogRef<CardDetailComponent>,
    @Inject(MAT_DIALOG_DATA) public data: CardDetailDialogData,
    private cardService: CardService,
    private snackBar: MatSnackBar
  ) {}

  ngOnInit(): void {
    if (!this.data.cardId) {
      this.showNotification('ID de carte manquant.', 'error');
      this.dialogRef.close();
      return;
    }
    this.loadAllData();
  }

  loadAllData(): void {
    this.isLoading = true;
    this.isLoadingTransactions = true;
    forkJoin({
      card: this.cardService.getCard(this.data.cardId),
      transactions: this.cardService.getCardTransactions(this.data.cardId)
    }).pipe(
      catchError(error => {
        this.showNotification('Erreur lors du chargement des données de la carte.', 'error');
        this.dialogRef.close();
        return of(null);
      }),
      finalize(() => {
        this.isLoading = false;
        this.isLoadingTransactions = false;
      })
    ).subscribe(result => {
      if (result) {
        this.card = result.card;
        // ✅ TYPAGE CORRIGÉ
        this.transactions = result.transactions.sort((a: Transaction, b: Transaction) => 
            new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
        this.generateCardQrCode();
      }
    });
  }

  // generateCardQrCode(): void {
  //   const qrData = CardUtils.generateQRData(this.card);
  //   QRCode.toDataURL(qrData, { errorCorrectionLevel: 'H', width: 200 })
  //     .then(url => { this.qrCodeDataUrl = url; })
  //     .catch(err => {
  //       console.error('Erreur QR Code:', err);
  //       this.showNotification('Erreur de génération du QR Code', 'error');
  //     });
  // }

  generateCardQrCode(): void {
  // ❌ ANCIEN CODE (JSON brut)
  // const qrData = CardUtils.generateQRData(this.card);
  
  // ✅ NOUVEAU CODE (URL vers page web)
  // Option A : Utiliser votre domaine de production
  // const baseUrl = 'https://votre-domaine.com';
  
  // Option B : Utiliser l'URL actuelle du navigateur (recommandé pour dev)
  const baseUrl = window.location.origin;
  
  // Créer l'URL de scan avec l'ID de la carte
  const qrData = `${baseUrl}/scan-card/${this.card.id}`;
  
  console.log('🔗 QR Code URL générée:', qrData);
  
  QRCode.toDataURL(qrData, { 
    errorCorrectionLevel: 'H', 
    width: 200 
  })
    .then(url => { 
      this.qrCodeDataUrl = url; 
      console.log('✅ QR Code généré avec succès');
    })
    .catch(err => {
      console.error('❌ Erreur QR Code:', err);
      this.showNotification('Erreur de génération du QR Code', 'error');
    });
}

  // --- ACTIONS DE LA MODALE ---
  onClose(): void {
    this.dialogRef.close();
  }

  // Délègue les actions au composant parent
  onAction(action: 'edit' | 'block' | 'unblock' | 'recharge' | 'renew' | 'delete'): void {
    this.dialogRef.close({ action, card: this.card });
  }


  // --- PERMISSIONS D'AFFICHAGE ---
  canBlockCard(): boolean {
    return this.card?.status === 'activated' && !CardUtils.isExpired(this.card);
  }

  canUnblockCard(): boolean {
    return this.card?.status === 'blocked';
  }

  canRechargeCard(): boolean {
    return CardUtils.canPerformTransaction(this.card);
  }

  canRenewCard(): boolean {
    return CardUtils.isExpired(this.card);
  }

  canDeleteCard(): boolean {
    // Adapter selon les règles métier (ex: admin seulement)
    return true;
  }

  // --- UTILITAIRES D'AFFICHAGE ---
  getTransactionIcon(tx: Transaction): string {
    return tx.type === 'credit' || tx.type === 'recharge' ? 'arrow_upward' : 'arrow_downward';
  }

  getTransactionColor(tx: Transaction): string {
    if (tx.status === 'failed') return 'error';
    if (tx.status === 'pending') return 'warning';
    return tx.type === 'credit' || tx.type === 'recharge' ? 'success' : 'info';
  }

  private showNotification(message: string, type: 'success' | 'error' | 'info'): void {
    this.snackBar.open(message, 'Fermer', {
      duration: 3000,
      panelClass: [`fajma-snackbar-${type}`]
    });
  }
}