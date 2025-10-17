// src/app/features/scan-card-page/scan-card-page.component.ts

import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatCardModule } from '@angular/material/card';
import { MatChipsModule } from '@angular/material/chips';

import { CardService } from '../cards/services/card.service';
import { Card, Transaction, CardUtils } from '../../core/models/card';

@Component({
  selector: 'app-scan-card-page',
  standalone: true,
  imports: [
    CommonModule,
    MatProgressSpinnerModule,
    MatButtonModule,
    MatIconModule,
    MatCardModule,
    MatChipsModule
  ],
  templateUrl: './scan-card-page.component.html',
  styleUrls: ['./scan-card-page.component.css']
})
export class ScanCardPageComponent implements OnInit {

  // Données
  card: Card | null = null;
  lastTransaction: Transaction | null = null;

  // États
  loading: boolean = true;
  error: string | null = null;
  showAnimation: boolean = false;

  // Expose CardUtils au template
  CardUtils = CardUtils;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private cardService: CardService
  ) {}

  ngOnInit(): void {
    // Récupérer l'ID depuis l'URL
    const cardId = this.route.snapshot.params['id'];

    if (!cardId) {
      this.error = 'ID de carte manquant';
      this.loading = false;
      return;
    }

    // Charger les données
    this.loadCardData(cardId);
  }

  /**
   * Charger les données de la carte
   */
  private async loadCardData(cardId: number): Promise<void> {
    this.loading = true;
    this.error = null;

    try {
      // Charger la carte
      this.card = await this.cardService.getCard(cardId).toPromise() ?? null;

      // Charger la dernière transaction
      await this.loadLastTransaction(cardId);

      // Animation de succès
      setTimeout(() => {
        this.showAnimation = true;
      }, 100);

    } catch (error: any) {
      console.error('❌ Erreur chargement carte:', error);
      this.error = error.message || 'Impossible de charger les informations de la carte';
    } finally {
      this.loading = false;
    }
  }

  /**
   * Charger la dernière transaction
   */
  private async loadLastTransaction(cardId: number): Promise<void> {
    try {
      const transactions = await this.cardService
        .getCardTransactions(cardId)
        .toPromise();

      if (transactions && transactions.length > 0) {
        this.lastTransaction = transactions.sort((a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        )[0];
      }
    } catch (error) {
      console.warn('⚠️ Impossible de charger les transactions:', error);
    }
  }

  /**
   * Retourner à l'accueil
   */
  goHome(): void {
    this.router.navigate(['/']);
  }

  /**
   * Recharger les données
   */
  reload(): void {
    const cardId = this.route.snapshot.params['id'];
    this.loadCardData(cardId);
  }
}
