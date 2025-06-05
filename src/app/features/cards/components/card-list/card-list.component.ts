// src/app/features/cards/components/card-list/card-list.component.ts
import { Component, Input, Output, EventEmitter, ViewChild, AfterViewInit, OnChanges, SimpleChanges, ChangeDetectorRef } from '@angular/core';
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

import { Card, CardUtils } from '../../../../core/models/card';

export type ViewMode = 'table' | 'cards';

export interface CardAction {
  type: 'view' | 'edit' | 'block' | 'unblock' | 'activate' | 'deactivate' | 'recharge' | 'renew' | 'delete';
  card: Card;
}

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
export class CardListComponent implements AfterViewInit, OnChanges {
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

  // ✅ SOLUTION : Cache pour les URLs de QR Code
  private qrCodeCache = new Map<string, string>();

  constructor(private cdr: ChangeDetectorRef) {}

  ngAfterViewInit(): void {
    this.dataSource.paginator = this.paginator;
    this.dataSource.sort = this.sort;

    // ✅ Déclencher la détection des changements après l'initialisation
    this.cdr.detectChanges();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['cards']) {
      this.dataSource.data = this.cards;
      // ✅ Vider le cache quand les cartes changent
      this.qrCodeCache.clear();
      // ✅ Pré-générer les QR codes
      this.preGenerateQRCodes();
    }
  }

  // ✅ SOLUTION : Pré-génération des QR codes
  private preGenerateQRCodes(): void {
    this.cards.forEach(card => {
      const qrData = this.generateQRData(card);
      const cacheKey = this.getQRCacheKey(card);
      if (!this.qrCodeCache.has(cacheKey)) {
        this.qrCodeCache.set(cacheKey, this.generateQRCodeURL(qrData));
      }
    });
  }

  // ✅ SOLUTION : Clé de cache basée sur les propriétés importantes de la carte
  private getQRCacheKey(card: Card): string {
    return `${card.id}-${card.card_number}-${card.status}`;
  }

  // ✅ SOLUTION : Méthode pour obtenir l'URL du QR Code avec cache
  getQRCodeUrl(card: Card): string {
    const cacheKey = this.getQRCacheKey(card);

    if (!this.qrCodeCache.has(cacheKey)) {
      const qrData = this.generateQRData(card);
      const url = this.generateQRCodeURL(qrData);
      this.qrCodeCache.set(cacheKey, url);
    }

    return this.qrCodeCache.get(cacheKey)!;
  }

  // ✅ SOLUTION : Séparer la génération de l'URL de la logique métier
  private generateQRCodeURL(data: string): string {
    return `https://api.qrserver.com/v1/create-qr-code/?size=120x120&data=${encodeURIComponent(data)}`;
  }

  // Gestion de la sélection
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

  // Actions sur les cartes
  onCardAction(type: CardAction['type'], card: Card): void {
    this.cardAction.emit({ type, card });
  }

  // Méthodes utilitaires du modèle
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
    if (!card.user) return 'NA';
    const firstInitial = card.user.first_name.charAt(0).toUpperCase();
    const lastInitial = card.user.last_name.charAt(0).toUpperCase();
    return `${firstInitial}${lastInitial}`;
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

  // Vérification des états
  get isAllSelected(): boolean {
    return this.selectedCards.length === this.dataSource.data.length && this.dataSource.data.length > 0;
  }

  get isIndeterminate(): boolean {
    return this.selectedCards.length > 0 && this.selectedCards.length < this.dataSource.data.length;
  }

  get hasCards(): boolean {
    return this.dataSource.data.length > 0;
  }

  // Permissions selon le rôle
  canEditCard(card: Card): boolean {
    if (this.userRole === 'admin') return true;
    if (this.userRole === 'user' && card.user_id === this.getCurrentUserId()) return true;
    return false;
  }

  canDeleteCard(card: Card): boolean {
    return this.userRole === 'admin';
  }

  canBlockCard(card: Card): boolean {
    if (this.userRole === 'admin') return true;
    if (this.userRole === 'user' && card.user_id === this.getCurrentUserId()) return card.status === 'activated';
    return false;
  }

  canUnblockCard(card: Card): boolean {
    return this.userRole === 'admin' && card.status === 'blocked';
  }

  canRechargeCard(card: Card): boolean {
    return this.userRole === 'admin' && card.status === 'activated';
  }

  canRenewCard(card: Card): boolean {
    return this.userRole === 'admin' && this.isExpired(card);
  }

  // Méthode utilitaire pour obtenir l'ID utilisateur actuel
  private getCurrentUserId(): number {
    // À remplacer par votre service d'authentification
    return 1; // Simulé
  }

  // ⚠️ DEPRECATED : Remplacée par getQRCodeUrl()
  generateQRCode(data: string): string {
    console.warn('generateQRCode() is deprecated. Use getQRCodeUrl() instead.');
    return this.generateQRCodeURL(data);
  }

  // Méthodes pour les actions rapides dans les cartes
  quickPay(card: Card): void {
    this.onCardAction('view', card);
  }

  quickRecharge(card: Card): void {
    this.onCardAction('recharge', card);
  }

  quickBlock(card: Card): void {
    this.onCardAction('block', card);
  }

  quickSettings(card: Card): void {
    this.onCardAction('edit', card);
  }

  // Gestion des couleurs d'expiration
  getExpiryStatusClass(card: Card): string {
    if (this.isExpired(card)) return 'expired';
    if (this.isExpiringSoon(card)) return 'valid';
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

  // Méthode pour obtenir la couleur de fond de la carte selon le type
  getCardBackgroundClass(card: Card): string {
    if (card.type_card === 'physical') {
      return `physical-card ${card.status}`;
    } else {
      return `virtual-card ${card.status}`;
    }
  }

  // Méthode pour déterminer si une action est disponible
  isActionAvailable(action: string, card: Card): boolean {
    const availableActions = this.getAvailableActions(card);
    return availableActions.includes(action);
  }
}
