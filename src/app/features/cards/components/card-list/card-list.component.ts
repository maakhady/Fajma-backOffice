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

import { Card, CardUtils, BlockCardRequest } from '../../../../core/models/card';
import { CardService } from '../../services/card.service';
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


  // AJOUTER CETTE LIGNE ICI
  @Input() listContext: 'active' | 'blocked' | 'deactivated' | 'archived' | 'expired' = 'active';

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

  // ========== GESTION VISIBILITÉ SOLDE - NOUVEAU ==========
  private balanceVisibility = new Map<number, boolean>();
  private balanceTimers = new Map<number, any>();
  private readonly BALANCE_HIDE_DELAY = 130000; // 130 secondes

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
    this.balanceTimers.forEach(timer => clearTimeout(timer));
    this.balanceTimers.clear();
    this.balanceVisibility.clear();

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
  // ❌ ANCIEN CODE (JSON brut)
  // return CardUtils.generateQRData(card);

  // ✅ NOUVEAU CODE (URL vers page web)
  const baseUrl = window.location.origin;
  return `${baseUrl}/scan-card/${card.id}`;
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
    if (this.listContext === 'archived') {
      return false;
    }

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
    if (this.listContext === 'archived') {
      return false;
    }

    if (this.userRole === 'admin') return true;
    if (this.userRole === 'user' && this.currentUser) {
      return card.user_id === this.currentUser.id && card.status === 'activated';
    }
    return false;
  }

  canUnblockCard(card: Card): boolean {
    if (this.listContext === 'archived') {
      return false;
    }

    return this.userRole === 'admin' && card.status === 'blocked';
  }

  canRechargeCard(card: Card): boolean {
    if (this.listContext === 'archived') {
      return false;
    }

    return this.userRole === 'admin' && CardUtils.canPerformTransaction(card);
  }
  canRenewCard(card: Card): boolean {
   if (this.listContext === 'archived') {
      return false;
    }

    return this.userRole === 'admin' && this.isExpired(card);
  }

  canRestoreCard(card: Card): boolean {
    return this.listContext === 'archived' && this.userRole === 'admin';
  }

  canActivateCard(card: Card): boolean {
    // Pas d'activation dans le contexte archivé
    if (this.listContext === 'archived') {
      return false;
    }

    return this.userRole === 'admin' &&
           (card.status === 'deactivated' || card.status === 'blocked');
  }
  canDeactivateCard(card: Card): boolean {
    // Pas de désactivation dans le contexte archivé
    if (this.listContext === 'archived') {
      return false;
    }

    return this.userRole === 'admin' &&
           (card.status === 'activated' || card.status === 'blocked');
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

  // ========== GESTION VISIBILITÉ SOLDE - NOUVEAU ==========

  /**
   * Vérifie si le solde est visible pour une carte
   */
  isBalanceVisible(cardId: number): boolean {
    return this.balanceVisibility.get(cardId) || false;
  }

  /**
   * Toggle la visibilité du solde
   * Affiche le solde et le cache automatiquement après 130s
   */
  toggleBalance(card: Card, event?: Event): void {
    if (event) {
      event.stopPropagation();
    }

    const isCurrentlyVisible = this.isBalanceVisible(card.id);

    if (isCurrentlyVisible) {
      // Si visible, cacher immédiatement
      this.hideBalance(card.id);
    } else {
      // Si caché, afficher et programmer le masquage automatique
      this.showBalance(card.id);
    }
  }

  /**
   * Affiche le solde et programme le masquage automatique
   */
  private showBalance(cardId: number): void {
    // Afficher le solde
    this.balanceVisibility.set(cardId, true);
    this.cdr.detectChanges();

    // Annuler le timer précédent si existe
    if (this.balanceTimers.has(cardId)) {
      clearTimeout(this.balanceTimers.get(cardId));
    }

    // Programmer le masquage automatique après 130s
    const timer = setTimeout(() => {
      this.hideBalance(cardId);
    }, this.BALANCE_HIDE_DELAY);

    this.balanceTimers.set(cardId, timer);
  }

  /**
   * Cache le solde et nettoie le timer
   */
  private hideBalance(cardId: number): void {
    this.balanceVisibility.set(cardId, false);
    this.cdr.detectChanges();

    // Nettoyer le timer
    if (this.balanceTimers.has(cardId)) {
      clearTimeout(this.balanceTimers.get(cardId));
      this.balanceTimers.delete(cardId);
    }
  }

  /**
   * Cache tous les soldes visibles
   */
  hideAllBalances(): void {
    this.balanceTimers.forEach(timer => clearTimeout(timer));
    this.balanceTimers.clear();
    this.balanceVisibility.clear();
    this.cdr.detectChanges();
  }

  /**
   * Formate le solde masqué avec des étoiles
   */
  getMaskedBalance(): string {
    return '••••• FCFA';
  }

  /**
   * Vérifie si l'utilisateur peut voir le solde
   */
  canViewBalance(card: Card): boolean {
    if (this.userRole === 'admin') return true;
    if (this.userRole === 'user' && this.currentUser) {
      return card.user_id === this.currentUser.id;
    }
    return false;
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

   // ========== GESTION DU CONTEXTE (LISTCONTEXT) ==========

  /**
   * Vérifie si on est dans le contexte archivé
   */
  isInArchivedContext(): boolean {
    return this.listContext === 'archived';
  }

  /**
   * Vérifie si on peut éditer selon le contexte
   */
  canEditInContext(card: Card): boolean {
    // Pas d'édition dans le contexte archivé
    if (this.listContext === 'archived') {
      return false;
    }

    return this.canEditCard(card);
  }

  /**
   * Vérifie si on peut recharger selon le contexte
   */
  canRechargeInContext(card: Card): boolean {
    // Pas de recharge dans le contexte archivé
    if (this.listContext === 'archived') {
      return false;
    }

    return this.canRechargeCard(card);
  }

  /**
   * Retourne le texte approprié pour le bouton de suppression selon le contexte
   */
  getDeleteButtonText(): string {
    return this.listContext === 'archived' ? 'Supprimer définitivement' : 'Archiver';
  }

  /**
   * Retourne l'icône appropriée pour le bouton de suppression selon le contexte
   */
  getDeleteButtonIcon(): string {
    return this.listContext === 'archived' ? 'delete_forever' : 'archive';
  }

  /**
   * Retourne la classe CSS selon le contexte pour styling
   */
  getContextClass(): string {
    return `context-${this.listContext}`;
  }

  /**
   * Message d'état vide adapté au contexte
   */
  getEmptyStateMessage(): string {
    const messages = {
      active: 'Aucune carte active trouvée',
      blocked: 'Aucune carte bloquée',
      deactivated: 'Aucune carte désactivée',
      archived: 'Aucune carte archivée',
      expired: 'Aucune carte expirée.'
    };

    return messages[this.listContext];
  }

  /**
   * Description de l'état vide adapté au contexte
   */
  getEmptyStateDescription(): string {
    const descriptions = {
      active: 'Il n\'y a aucune carte active correspondant à vos critères.',
      blocked: 'Aucune carte n\'est actuellement bloquée.',
      deactivated: 'Aucune carte n\'est désactivée pour le moment.',
      archived: 'Vous n\'avez aucune carte archivée.',
      expired: 'Vous n\'avez aucune carte expirée.'

    };

    return descriptions[this.listContext];
  }

  /**
   * Icône d'état vide adaptée au contexte
   */
  getEmptyStateIcon(): string {
    const icons = {
      active: 'credit_card_off',
      blocked: 'block',
      deactivated: 'pause_circle',
      archived: 'inventory_2',
      expired: 'event_busy'
    };

    return icons[this.listContext];
  }

  /**
   * Détermine les actions disponibles selon le contexte et le statut de la carte
   */
  // Méthode mise à jour avec le cas 'expired'
getAvailableActionsInContext(card: Card): string[] {
  const actions: string[] = ['view'];

  switch (this.listContext) {
    case 'active':
      if (card.status === 'activated' && !this.isExpired(card)) {
        actions.push('edit', 'recharge', 'block', 'deactivate', 'delete');
      } else if (card.status === 'blocked') {
        actions.push('unblock', 'deactivate', 'delete');
      } else if (card.status === 'deactivated') {
        actions.push('activate', 'delete');
      } else if (this.isExpired(card)) {
        actions.push('renew', 'forceDelete');
      }
      break;

    case 'blocked':
      actions.push('unblock', 'activate', 'deactivate', 'delete');
      if (!this.isExpired(card)) {
        actions.push('edit', 'recharge');
      }
      break;

    case 'deactivated':
      actions.push('activate', 'delete');
      if (!this.isExpired(card)) {
        actions.push('edit');
      }
      break;

    case 'archived':
      actions.push('restore', 'forceDelete');
      break;

    case 'expired':
      actions.push('renew', 'delete');
      // Si la carte n'est pas bloquée, on peut aussi permettre l'édition
      if (card.status !== 'blocked') {
        actions.push('edit');
      }
      break;
  }

  return actions;
}
  /**
   * Vérifie si une action est disponible pour une carte dans le contexte actuel
   */
  isActionAvailableInContext(action: string, card: Card): boolean {
    return this.getAvailableActionsInContext(card).includes(action);
  }

  /**
   * Retourne la couleur du badge selon le contexte
   */
  getContextBadgeColor(): string {
  const colors: Record<'active' | 'blocked' | 'deactivated' | 'archived' | 'expired', string> = {
    active: 'primary',
    blocked: 'warn',
    deactivated: 'accent',
    archived: 'basic',
    expired: 'warn'
  };

  return colors[this.listContext];
}

  /**
   * Retourne le label du contexte actuel
   */
  getContextLabel(): string {
  const labels: Record<'active' | 'blocked' | 'deactivated' | 'archived' | 'expired', string> = {
    active: 'Actives',
    blocked: 'Bloquées',
    deactivated: 'Désactivées',
    archived: 'Archivées',
    expired: 'Expirées'
  };

  return labels[this.listContext];
}


}
