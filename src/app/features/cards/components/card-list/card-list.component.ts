// src/app/features/cards/components/card-list/card-list.component.ts

import { Component, Input, Output, EventEmitter, ViewChild, AfterViewInit, OnChanges, SimpleChanges, ChangeDetectorRef, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatTableModule, MatTableDataSource } from '@angular/material/table';
import { MatPaginatorModule, MatPaginator } from '@angular/material/paginator';
import { MatSortModule, MatSort } from '@angular/material/sort';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatChipsModule } from '@angular/material/chips';
import { MatMenuModule } from '@angular/material/menu';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatDividerModule } from '@angular/material/divider';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatBadgeModule } from '@angular/material/badge';
import { Subject, takeUntil } from 'rxjs';

import { Card, CardUtils } from '../../../../core/models/card';
import { CardService, BlockCardRequest } from '../../services/card.service';
import { AuthService } from '../../../../core/services/auth.service';

export type ViewMode = 'table' | 'cards';

export type CardAction = {
  type: 'view' | 'edit' | 'block' | 'unblock' | 'activate' | 'deactivate' | 'recharge' | 'renew' | 'delete' | 'restore' | 'forceDelete';
  card: Card;
};

@Component({
  selector: 'app-card-list',
  standalone: true,
  imports: [
    CommonModule,
    MatTableModule,
    MatPaginatorModule,
    MatSortModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatChipsModule,
    MatMenuModule,
    MatCheckboxModule,
    MatDividerModule,
    MatTooltipModule,
    MatBadgeModule
  ],
  templateUrl: './card-list.component.html',
  styleUrls: ['./card-list.component.css']
})
export class CardListComponent implements OnInit, AfterViewInit, OnChanges, OnDestroy {
  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  // Inputs
  @Input() cards: Card[] = [];
  @Input() selectedCards: Card[] = [];
  @Input() viewMode: ViewMode = 'cards';
  @Input() isLoading = false;
  @Input() userRole = 'admin';

  // Outputs
  @Output() cardAction = new EventEmitter<CardAction>();
  @Output() selectionChange = new EventEmitter<Card[]>();
  @Output() selectAll = new EventEmitter<void>();

  // Configuration du tableau
  displayedColumns: string[] = [
    'select',
    'card_visual',
    'card_number',
    'holder',
    'type',
    'status',
    'balance',
    'expires_at',
    'actions'
  ];

  // Source de données
  dataSource = new MatTableDataSource<Card>();

  // Gestion des subscriptions
  private destroy$ = new Subject<void>();

  // État utilisateur connecté
  currentUser: any = null;

  // Cache pour les URLs de QR Code
  private qrCodeCache = new Map<string, string>();

  constructor(
    private cdr: ChangeDetectorRef,
    private cardService: CardService,
    private authService: AuthService
  ) {}

  ngOnInit(): void {
    this.getCurrentUser();
    this.subscribeToCardService();
  }

  ngAfterViewInit(): void {
    this.dataSource.paginator = this.paginator;
    this.dataSource.sort = this.sort;
    this.cdr.detectChanges();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['cards']) {
      this.dataSource.data = this.cards;
      this.qrCodeCache.clear();
      this.preGenerateQRCodes();
    }
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  // ========== GESTION UTILISATEUR ==========

  /**
   * Récupère l'utilisateur connecté
   */
  private getCurrentUser(): void {
    this.authService.currentUser$
      .pipe(takeUntil(this.destroy$))
      .subscribe(user => {
        this.currentUser = user;
        this.cdr.detectChanges();
      });
  }

  /**
   * S'abonne aux observables du service de cartes
   */
  private subscribeToCardService(): void {
    // Écouter les changements de cartes
    this.cardService.cards$
      .pipe(takeUntil(this.destroy$))
      .subscribe(cards => {
        if (cards.length > 0) {
          this.dataSource.data = cards;
          this.preGenerateQRCodes();
        }
      });

    // Écouter l'état de chargement
    this.cardService.loading$
      .pipe(takeUntil(this.destroy$))
      .subscribe(loading => {
        this.isLoading = loading;
        this.cdr.detectChanges();
      });
  }

  // ========== GESTION QR CODES ==========

  /**
   * Pré-génération des QR codes pour optimiser les performances
   */
  private preGenerateQRCodes(): void {
    this.cards.forEach(card => {
      const qrData = this.generateQRData(card);
      const cacheKey = this.getQRCacheKey(card);
      if (!this.qrCodeCache.has(cacheKey)) {
        this.qrCodeCache.set(cacheKey, this.generateQRCodeURL(qrData));
      }
    });
  }

  /**
   * Clé de cache basée sur les propriétés importantes de la carte
   */
  private getQRCacheKey(card: Card): string {
    return `${card.id}-${card.card_number}-${card.status}`;
  }

  /**
   * Méthode pour obtenir l'URL du QR Code avec cache
   */
  getQRCodeUrl(card: Card): string {
    const cacheKey = this.getQRCacheKey(card);

    if (!this.qrCodeCache.has(cacheKey)) {
      const qrData = this.generateQRData(card);
      const url = this.generateQRCodeURL(qrData);
      this.qrCodeCache.set(cacheKey, url);
    }

    return this.qrCodeCache.get(cacheKey)!;
  }

  /**
   * Génère l'URL du QR Code
   */
  private generateQRCodeURL(data: string): string {
    return `https://api.qrserver.com/v1/create-qr-code/?size=120x120&data=${encodeURIComponent(data)}`;
  }

  // ========== GESTION SÉLECTION ==========

  toggleSelection(card: Card): void {
    const updatedSelection = [...this.selectedCards];
    const index = updatedSelection.findIndex(c => c.id === card.id);

    if (index > -1) {
      updatedSelection.splice(index, 1);
    } else {
      updatedSelection.push(card);
    }

    this.selectionChange.emit(updatedSelection);
  }

  isSelected(card: Card): boolean {
    return this.selectedCards.some(c => c.id === card.id);
  }

  onSelectAll(): void {
    this.selectAll.emit();
  }

  // ========== ACTIONS SUR LES CARTES ==========

  onCardAction(type: CardAction['type'], card: Card): void {
    // Émettre l'action pour le composant parent
    this.cardAction.emit({ type, card });
  }

  // ========== MÉTHODES UTILITAIRES CARDUTILS ==========

  maskCardNumber(cardNumber: string): string {
    return CardUtils.maskCardNumber(cardNumber);
  }

  formatCardNumber(cardNumber: string): string {
    return CardUtils.formatCardNumber(cardNumber);
  }

  getStatusColor(card: Card): string {
    return CardUtils.getStatusColor(card);
  }

  getStatusText(card: Card): string {
    return CardUtils.getStatusText(card);
  }

  getStatusIcon(card: Card): string {
    return CardUtils.getStatusIcon(card);
  }

  getTypeColor(type: string): string {
    return CardUtils.getTypeColor(type);
  }

  getTypeLabel(type: string): string {
    return CardUtils.getTypeLabel(type);
  }

  getTypeIcon(type: string): string {
    return CardUtils.getTypeIcon(type);
  }

  formatBalance(balance: number): string {
    return CardUtils.formatBalance(balance);
  }

  formatDate(date: Date | null): string {
    return CardUtils.formatDate(date);
  }

  getCardHolderName(card: Card): string {
    return CardUtils.getCardHolderName(card);
  }

  getUserInitials(card: Card): string {
    return CardUtils.getInitials(card);
  }

  isExpired(card: Card): boolean {
    return CardUtils.isExpired(card);
  }

  isExpiringSoon(card: Card): boolean {
    return CardUtils.isExpiringSoon(card);
  }

  getDaysUntilExpiry(card: Card): number | null {
    return CardUtils.getDaysUntilExpiry(card);
  }

  getAvailableActions(card: Card): string[] {
    return CardUtils.getAvailableActions(card);
  }

  generateQRData(card: Card): string {
    return CardUtils.generateQRData(card);
  }

  // ========== VÉRIFICATIONS D'ÉTAT ==========

  get isAllSelected(): boolean {
    return this.selectedCards.length === this.dataSource.data.length && this.dataSource.data.length > 0;
  }

  get isIndeterminate(): boolean {
    return this.selectedCards.length > 0 && this.selectedCards.length < this.dataSource.data.length;
  }

  get hasCards(): boolean {
    return this.dataSource.data.length > 0;
  }

  /**
   * Détermine le statut effectif d'une carte
   * Prend en compte l'expiration et l'archivage
   */
  getEffectiveStatus(card: Card): string {
    // Priorité 1: Vérifier si archivée
    if (this.isArchived(card)) {
      return 'archived';
    }
    
    // Priorité 2: Vérifier si expirée
    if (this.isExpired(card)) {
      return 'expired';
    }
    
    // Priorité 3: Retourner le statut normal
    return card.status;
  }

  /**
   * Vérifie si une carte est archivée (soft delete)
   * Une carte archivée a un deleted_at non null
   */
  isArchived(card: Card): boolean {
    // Vérifier la propriété deleted_at (soft delete Laravel)
    return !!(card as any).deleted_at;
  }

  // ========== PERMISSIONS ==========

  canEditCard(card: Card): boolean {
    if (this.userRole === 'admin') return true;
    if (this.userRole === 'user' && this.currentUser) {
      return card.user_id === this.currentUser.id;
    }
    return false;
  }

  canDeleteCard(card: Card): boolean {
    return this.userRole === 'admin';
  }

  canBlockCard(card: Card): boolean {
    if (this.userRole === 'admin') return true;
    if (this.userRole === 'user' && this.currentUser) {
      return card.user_id === this.currentUser.id && card.status === 'activated';
    }
    return false;
  }

  canUnblockCard(card: Card): boolean {
    return this.userRole === 'admin' && card.status === 'blocked';
  }

  canRechargeCard(card: Card): boolean {
    return this.userRole === 'admin' && CardUtils.canPerformTransaction(card);
  }

  canRenewCard(card: Card): boolean {
    return this.userRole === 'admin' && this.isExpired(card);
  }

  // ========== ACTIONS RAPIDES ==========

  quickPay(card: Card): void {
    if (CardUtils.canPerformTransaction(card)) {
      this.onCardAction('view', card);
    }
  }

  quickRecharge(card: Card): void {
    if (this.canRechargeCard(card)) {
      this.onCardAction('recharge', card);
    }
  }

  quickBlock(card: Card): void {
    if (this.canBlockCard(card)) {
      this.onCardAction('block', card);
    }
  }

  quickSettings(card: Card): void {
    if (this.canEditCard(card)) {
      this.onCardAction('edit', card);
    }
  }

  // ========== MÉTHODES D'AFFICHAGE ==========

  getExpiryStatusClass(card: Card): string {
    if (this.isExpired(card)) return 'expired';
    if (this.isExpiringSoon(card)) return 'expiring-soon';
    return 'valid';
  }

  getExpiryText(card: Card): string {
    const days = this.getDaysUntilExpiry(card);
    if (days === null) return 'Pas d\'expiration';
    if (days < 0) return 'Expirée';
    if (days === 0) return 'Expire aujourd\'hui';
    if (days === 1) return 'Expire demain';
    if (days <= 30) return `Expire dans ${days} jours`;
    return this.formatDate(card.expires_at);
  }

  getCardBackgroundClass(card: Card): string {
    const baseClass = card.type_card === 'physical' ? 'physical-card' : 'virtual-card';
    const statusClass = card.status;
    const expiryClass = this.isExpired(card) ? 'expired' : '';
    
    return `${baseClass} ${statusClass} ${expiryClass}`.trim();
  }

  isActionAvailable(action: string, card: Card): boolean {
    const availableActions = this.getAvailableActions(card);
    return availableActions.includes(action);
  }

  // ========== MÉTHODES DE COMPATIBILITÉ ==========

  /**
   * @deprecated Utilisez getQRCodeUrl() à la place
   */
  generateQRCode(data: string): string {
    console.warn('generateQRCode() is deprecated. Use getQRCodeUrl() instead.');
    return this.generateQRCodeURL(data);
  }

  // ========== MÉTHODES DE RAFRAÎCHISSEMENT ==========

  /**
   * Rafraîchit les données des cartes
   */
  refreshCards(): void {
    this.cardService.refreshData()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (cards) => {
          console.log('Données actualisées');
        },
        error: (error) => {
          console.error('Erreur lors de l\'actualisation:', error);
        }
      });
  }

  // ========== GESTION DES ERREURS ==========

  /**
   * Gère les erreurs de service
   */
  private handleServiceError(error: any, card?: Card): void {
    console.error('Erreur CardListComponent:', error);
    
    let message = 'Une erreur est survenue';
    if (error?.message) {
      message = error.message;
    }

    console.error(message, card);
  }
}