// src/app/features/cards/services/card.service.ts

import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, BehaviorSubject, throwError, of } from 'rxjs';
import { map, catchError, tap, shareReplay } from 'rxjs/operators';
import {
  Card,
  CardFilter,
  CardStats,
  Transaction,
  CardUtils
} from '../../../core/models/card';
import { environment } from '../../../../environments/environment';

export interface ApiResponse<T> {
  cards?: T;
  card?: Card;
  message?: string;
  error?: string;
  user_info?: any;
  health_service_id?: number;
  old_card?: Card;
  new_card?: Card;
  owner?: {
    id: number;
    name: string;
    email: string;
  };
}

export interface CardBalance {
  card_number: string;
  balance: number;
  currency: string;
  user_id?: number;
  card_status?: string;
}

export interface BlockCardRequest {
  block_type: 'administrative' | 'request' | 'lost' | 'stolen' | 'suspicious';
  reason: string;
  create_new?: boolean;
}

export interface VerifyCardRequest {
  verification_code: string;
}

@Injectable({
  providedIn: 'root'
})
export class CardService {
  private readonly apiUrl = `${environment.apiUrl}/cards`;

  // États réactifs
  private cardsSubject = new BehaviorSubject<Card[]>([]);
  private loadingSubject = new BehaviorSubject<boolean>(false);
  private statsSubject = new BehaviorSubject<CardStats | null>(null);
  private selectedCardSubject = new BehaviorSubject<Card | null>(null);

  // Observables publics
  public cards$ = this.cardsSubject.asObservable();
  public loading$ = this.loadingSubject.asObservable();
  public stats$ = this.statsSubject.asObservable();
  public selectedCard$ = this.selectedCardSubject.asObservable();

  // Cache pour optimiser les performances
  private cardsCache = new Map<string, { data: Card[], timestamp: number }>();
  private readonly CACHE_DURATION = 5 * 60 * 1000; // 5 minutes

  constructor(private http: HttpClient) {
    this.loadUserCards();
  }

  // ========== MÉTHODES PUBLIQUES - GESTION DES CARTES ==========

  /**
   * Récupère toutes les cartes (admin uniquement)
   */
  getAllCards(): Observable<Card[]> {
    this.setLoading(true);

    return this.http.get<ApiResponse<Card[]>>(`${this.apiUrl}`)
      .pipe(
        map(response => response.cards || []),
        tap(cards => {
          this.cardsSubject.next(cards);
          this.updateStats(cards);
        }),
        catchError(this.handleError),
        shareReplay(1),
        tap(() => this.setLoading(false))
      );
  }

  /**
   * Récupère les cartes de l'utilisateur connecté
   */
  getUserCards(showAll: boolean = false): Observable<Card[]> {
    const cacheKey = `user_cards_${showAll}`;
    const cached = this.getCachedData(cacheKey);

    if (cached) {
      this.cardsSubject.next(cached);
      this.updateStats(cached);
      return of(cached);
    }

    this.setLoading(true);

    let params = new HttpParams();
    if (showAll) {
      params = params.set('show_all', 'true');
    }

    return this.http.get<ApiResponse<Card[]>>(`${this.apiUrl}/user`, { params })
      .pipe(
        map(response => response.cards || []),
        tap(cards => {
          this.setCachedData(cacheKey, cards);
          this.cardsSubject.next(cards);
          this.updateStats(cards);
        }),
        catchError(this.handleError),
        shareReplay(1),
        tap(() => this.setLoading(false))
      );
  }

  /**
   * Récupère les détails d'une carte spécifique
   */
  getCard(id: number): Observable<Card> {
    this.setLoading(true);

    return this.http.get<ApiResponse<Card>>(`${this.apiUrl}/${id}`)
      .pipe(
        map(response => {
          if (!response.card) {
            throw new Error('Carte non trouvée');
          }
          return response.card;
        }),
        tap(card => this.selectedCardSubject.next(card)),
        catchError(this.handleError),
        shareReplay(1),
        tap(() => this.setLoading(false))
      );
  }

  /**
   * Récupère le solde d'une carte (admin)
   */
  getCardBalance(id: number): Observable<CardBalance> {
    return this.http.get<CardBalance>(`${this.apiUrl}/${id}/balance`)
      .pipe(
        catchError(this.handleError),
        shareReplay(1)
      );
  }

  /**
   * Récupère le solde de la carte de l'utilisateur
   */
  getUserCardBalance(): Observable<CardBalance> {
    return this.http.get<CardBalance>(`${this.apiUrl}/user/balance`)
      .pipe(
        catchError(this.handleError),
        shareReplay(1)
      );
  }

  // ========== MÉTHODES DE GESTION DES ACTIONS ==========

  /**
   * Vérifie l'accès à une carte avec le code de vérification
   */
  verifyCardAccess(request: VerifyCardRequest): Observable<any> {
    return this.http.post<ApiResponse<any>>(`${this.apiUrl}/verify`, request)
      .pipe(
        catchError(this.handleError),
        shareReplay(1)
      );
  }

  /**
   * Bloque la carte de l'utilisateur pour sécurité
   */
  blockUserCardForSecurity(reason?: string): Observable<Card> {
    const payload = reason ? { reason } : {};

    return this.http.post<ApiResponse<Card>>(`${this.apiUrl}/user/block-security`, payload)
      .pipe(
        map(response => {
          if (!response.card) {
            throw new Error('Erreur lors du blocage');
          }
          return response.card;
        }),
        tap(() => this.invalidateCache()),
        catchError(this.handleError),
        shareReplay(1)
      );
  }

  /**
   * Bloque une carte (admin)
   */
  blockCard(id: number, request: BlockCardRequest): Observable<any> {
    return this.http.post<ApiResponse<any>>(`${this.apiUrl}/${id}/block`, request)
      .pipe(
        tap(() => this.invalidateCache()),
        catchError(this.handleError),
        shareReplay(1)
      );
  }

  /**
   * Débloque une carte (admin)
   */
  unblockCard(id: number, reason?: string): Observable<any> {
    const payload = reason ? { reason } : {};

    return this.http.post<ApiResponse<any>>(`${this.apiUrl}/${id}/unblock`, payload)
      .pipe(
        tap(() => this.invalidateCache()),
        catchError(this.handleError),
        shareReplay(1)
      );
  }

  /**
   * Vérifie et bloque les cartes expirées
   */
  checkExpiredCards(id?: number): Observable<any> {
    const url = id ? `${this.apiUrl}/check-expired/${id}` : `${this.apiUrl}/check-expired`;

    return this.http.post<ApiResponse<any>>(url, {})
      .pipe(
        tap(() => this.invalidateCache()),
        catchError(this.handleError),
        shareReplay(1)
      );
  }

  // ========== MÉTHODES DE FILTRAGE ET TRI ==========

  /**
   * Filtre les cartes selon les critères
   */
  filterCards(cards: Card[], filter: CardFilter): Card[] {
    return CardUtils.filterCards(cards, filter);
  }

  /**
   * Trie les cartes
   */
  sortCards(cards: Card[], sortBy: string, direction: 'asc' | 'desc' = 'desc'): Card[] {
    return CardUtils.sortCards(cards, sortBy, direction);
  }

  /**
   * Applique filtres et tri combinés
   */
  applyFiltersAndSort(
    cards: Card[],
    filter: CardFilter,
    sortBy: string = 'created_at',
    direction: 'asc' | 'desc' = 'desc'
  ): Card[] {
    const filtered = this.filterCards(cards, filter);
    return this.sortCards(filtered, sortBy, direction);
  }

  // ========== MÉTHODES DE RECHERCHE ==========

  /**
   * Recherche de cartes par terme
   */
  searchCards(searchTerm: string): Observable<Card[]> {
    return this.cards$.pipe(
      map(cards => {
        if (!searchTerm.trim()) {
          return cards;
        }

        const filter: CardFilter = { searchTerm: searchTerm.trim() };
        return this.filterCards(cards, filter);
      })
    );
  }

  /**
   * Recherche avancée avec filtres multiples
   */
  advancedSearch(filter: CardFilter): Observable<Card[]> {
    return this.cards$.pipe(
      map(cards => this.filterCards(cards, filter))
    );
  }

  // ========== MÉTHODES UTILITAIRES ==========

  /**
   * Sélectionne une carte
   */
  selectCard(card: Card | null): void {
    this.selectedCardSubject.next(card);
  }

  /**
   * Recharge les données
   */
  refreshData(): Observable<Card[]> {
    this.invalidateCache();
    return this.loadUserCards();
  }

  /**
   * Charge les cartes utilisateur
   */
  private loadUserCards(): Observable<Card[]> {
    return this.getUserCards();
  }

  /**
   * Met à jour les statistiques
   */
  private updateStats(cards: Card[]): void {
    const stats = CardUtils.calculateStats(cards);
    this.statsSubject.next(stats);
  }

  /**
   * Gère l'état de chargement
   */
  private setLoading(loading: boolean): void {
    this.loadingSubject.next(loading);
  }

  // ========== GESTION DU CACHE ==========

  /**
   * Récupère les données du cache
   */
  private getCachedData(key: string): Card[] | null {
    const cached = this.cardsCache.get(key);
    if (!cached) return null;

    const isExpired = Date.now() - cached.timestamp > this.CACHE_DURATION;
    if (isExpired) {
      this.cardsCache.delete(key);
      return null;
    }

    return cached.data;
  }

  /**
   * Met en cache les données
   */
  private setCachedData(key: string, data: Card[]): void {
    this.cardsCache.set(key, {
      data,
      timestamp: Date.now()
    });
  }

  /**
   * Invalide le cache
   */
  private invalidateCache(): void {
    this.cardsCache.clear();
  }

  // ========== GESTION DES ERREURS ==========

  /**
   * Gère les erreurs HTTP
   */
  private handleError = (error: any): Observable<never> => {
    console.error('Erreur CardService:', error);

    let errorMessage = 'Une erreur est survenue';

    if (error.error?.error) {
      errorMessage = error.error.error;
    } else if (error.error?.message) {
      errorMessage = error.error.message;
    } else if (error.message) {
      errorMessage = error.message;
    }

    this.setLoading(false);
    return throwError(() => new Error(errorMessage));
  };

  // ========== MÉTHODES UTILITAIRES STATIQUES ==========

  /**
   * Masque le numéro de carte
   */
  static maskCardNumber(cardNumber: string, showLast: number = 4): string {
    return CardUtils.maskCardNumber(cardNumber, showLast);
  }

  /**
   * Formate le numéro de carte
   */
  static formatCardNumber(cardNumber: string): string {
    return CardUtils.formatCardNumber(cardNumber);
  }

  /**
   * Formate le solde
   */
  static formatBalance(balance: number): string {
    return CardUtils.formatBalance(balance);
  }

  /**
   * Formate une date
   */
  static formatDate(date: Date | null): string {
    return CardUtils.formatDate(date);
  }

  /**
   * Obtient le statut formaté
   */
  static getStatusText(card: Card): string {
    return CardUtils.getStatusText(card);
  }

  /**
   * Obtient la couleur du statut
   */
  static getStatusColor(card: Card): string {
    return CardUtils.getStatusColor(card);
  }

  /**
   * Vérifie si une carte est expirée
   */
  static isExpired(card: Card): boolean {
    return CardUtils.isExpired(card);
  }

  /**
   * Vérifie si une carte expire bientôt
   */
  static isExpiringSoon(card: Card): boolean {
    return CardUtils.isExpiringSoon(card);
  }

  /**
   * Obtient les actions disponibles
   */
  static getAvailableActions(card: Card): string[] {
    return CardUtils.getAvailableActions(card);
  }

  /**
   * Génère un QR Code pour la carte
   */
  static generateQRData(card: Card): string {
    return CardUtils.generateQRData(card);
  }

  /**
   * Valide un numéro de carte
   */
  static isValidCardNumber(cardNumber: string): boolean {
    return CardUtils.isValidCardNumber(cardNumber);
  }

  // ========== MÉTHODES DE NETTOYAGE ==========

  /**
   * Nettoie les ressources du service
   */
  ngOnDestroy(): void {
    this.cardsSubject.complete();
    this.loadingSubject.complete();
    this.statsSubject.complete();
    this.selectedCardSubject.complete();
    this.invalidateCache();
  }
}
