// src/app/features/cards/services/card.service.ts

import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, BehaviorSubject, throwError, of } from 'rxjs';
import { map, catchError, tap, shareReplay, finalize } from 'rxjs/operators';
import { Card, CardFilter, CardStats, CardUtils, RechargeResponse, RechargeRequest, BlockCardRequest, Transaction } from '../../../core/models/card';
import { environment } from '../../../../environments/environment';

// ========== INTERFACES API ==========

export interface ApiResponse<T> {
  cards?: T;
  card?: Card;
  expired_cards?: Card[];
  transactions?: Transaction[];
  message?: string;
  error?: string;
  success?: number;
  failed?: number;
  new_balance?: number;
  new_expiry_date?: string;
  old_card?: Card;
  new_card?: Card;
  owner?: {
    id: number;
    name: string;
    email: string;
  };
  statistics?: {
    total_expired: number;
    blocked: number;
    activated: number;
    deactivated: number;
    virtual: number;
    physical: number;
  };
}

export interface CardBalance {
  card_number: string;
  balance: number;
  currency: string;
  user_id?: number;
  card_status?: string;
}

// export interface BlockCardRequest {
//   block_type: 'administrative' | 'request' | 'lost' | 'stolen' | 'suspicious';
//   reason: string;
//   create_new?: boolean;
// }

// export interface RechargeRequest {
//   amount: number;
//   payment_mean_id: number;
// }

export interface BulkActionRequest {
  card_ids: number[];
  reason?: string;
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

  // ========== NORMALISATION ==========

  private normalizeCard = (c: any): Card => {
    if (!c) return c;

    return {
      ...c,
      type_card: c.type_card || 'virtual',
      status: c.status || 'activated',
      balance: typeof c.balance === 'number' ? c.balance : parseFloat(String(c.balance || 0)),
      expires_at: c.expires_at ? new Date(c.expires_at) : null,
      created_at: c.created_at ? new Date(c.created_at) : new Date(),
      updated_at: c.updated_at ? new Date(c.updated_at) : new Date(),
      transaction_count: typeof c.transaction_count === 'number' ? c.transaction_count : 0,
      last_transaction_at: c.last_transaction_at ? new Date(c.last_transaction_at) : null,
    };
  };

  private mapOne = (res: ApiResponse<Card>): Card => {
    if (!res.card) throw new Error('Carte non trouvée');
    return this.normalizeCard(res.card);
  };

  private mapMany = (res: ApiResponse<Card[]>): Card[] =>
    (res.cards ?? []).map(this.normalizeCard);

  private mapExpired = (res: ApiResponse<Card[]>): Card[] =>
    ((res as any).expired_cards ?? []).map(this.normalizeCard);

  // ========== MÉTHODES PRINCIPALES - RÉCUPÉRATION ==========

  getAllCards(): Observable<Card[]> {
    this.setLoading(true);

    return this.http.get<ApiResponse<Card[]>>(this.apiUrl)
      .pipe(
        map(this.mapMany),
        tap(cards => {
          this.cardsSubject.next(cards);
          this.updateStats(cards);
        }),
        catchError(this.handleError),
        finalize(() => this.setLoading(false))
      );
  }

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
        map(this.mapMany),
        tap(cards => {
          this.setCachedData(cacheKey, cards);
          this.cardsSubject.next(cards);
          this.updateStats(cards);
        }),
        catchError(this.handleError),
        finalize(() => this.setLoading(false))
      );
  }

  getCard(id: number): Observable<Card> {
    this.setLoading(true);

    return this.http.get<ApiResponse<Card>>(`${this.apiUrl}/${id}`)
      .pipe(
        map(this.mapOne),
        tap(card => this.selectedCardSubject.next(card)),
        catchError(this.handleError),
        finalize(() => this.setLoading(false))
      );
  }

  /**
   * ✅ MÉTHODE AJOUTÉE
   * Récupère les transactions pour une carte spécifique.
   */
  getCardTransactions(cardId: number): Observable<Transaction[]> {
    return this.http.get<ApiResponse<Transaction[]>>(`${this.apiUrl}/${cardId}/transactions`).pipe(
      map(response => response.transactions || []),
      catchError(this.handleError)
    );
  }


  getCardBalance(id: number): Observable<CardBalance> {
    return this.http.get<CardBalance>(`${this.apiUrl}/${id}/balance`)
      .pipe(catchError(this.handleError));
  }

  getUserCardBalance(): Observable<CardBalance> {
    return this.http.get<CardBalance>(`${this.apiUrl}/user/balance`)
      .pipe(catchError(this.handleError));
  }

  getExpiredCards(filters?: {
    status?: string;
    type_card?: string;
    include_archived?: boolean;
    sort_order?: 'asc' | 'desc';
  }): Observable<{ cards: Card[], statistics: any }> {
    this.setLoading(true);

    let params = new HttpParams();
    if (filters?.status) params = params.set('status', filters.status);
    if (filters?.type_card) params = params.set('type_card', filters.type_card);
    if (filters?.include_archived) params = params.set('include_archived', 'true');
    if (filters?.sort_order) params = params.set('sort_order', filters.sort_order);

    return this.http.get<ApiResponse<Card[]>>(`${this.apiUrl}/expired`, { params })
      .pipe(
        map(response => ({
          cards: this.mapExpired(response),
          statistics: response.statistics || {}
        })),
        catchError(this.handleError),
        finalize(() => this.setLoading(false))
      );
  }

   
  // ========== GESTION DES STATUTS (ADMIN) ==========

  activate(id: number, reason?: string): Observable<Card> {
    const payload = reason ? { reason } : {};

    return this.http.post<ApiResponse<Card>>(`${this.apiUrl}/${id}/activate`, payload)
      .pipe(
        map(this.mapOne),
        tap(() => this.invalidateCache()),
        catchError(this.handleError)
      );
  }

  deactivate(id: number, reason?: string): Observable<Card> {
    const payload = reason ? { reason } : {};

    return this.http.post<ApiResponse<Card>>(`${this.apiUrl}/${id}/deactivate`, payload)
      .pipe(
        map(this.mapOne),
        tap(() => this.invalidateCache()),
        catchError(this.handleError)
      );
  }

  blockCard(id: number, request: BlockCardRequest): Observable<any> {
    return this.http.post<ApiResponse<any>>(`${this.apiUrl}/${id}/block-administrative`, request)
      .pipe(
        tap(() => this.invalidateCache()),
        catchError(this.handleError)
      );
  }

  unblockCard(id: number, reason?: string): Observable<any> {
    const payload = reason ? { reason } : {};

    return this.http.post<ApiResponse<any>>(`${this.apiUrl}/${id}/unblock`, payload)
      .pipe(
        tap(() => this.invalidateCache()),
        catchError(this.handleError)
      );
  }

  // ========== CYCLE DE VIE DES CARTES ==========

  recharge(id: number, request: RechargeRequest): Observable<RechargeResponse> {
  return this.http.post<RechargeResponse>(`${this.apiUrl}/${id}/recharge`, request)
    .pipe(
      tap(() => this.invalidateCache()),
      catchError(this.handleError)
    );
}

  renew(id: number): Observable<Card> {
    return this.http.post<ApiResponse<Card>>(`${this.apiUrl}/${id}/renew`, {})
      .pipe(
        map(this.mapOne),
        tap(() => this.invalidateCache()),
        catchError(this.handleError)
      );
  }

  archiveCard(id: number): Observable<string> {
    return this.http.delete<ApiResponse<string>>(`${this.apiUrl}/${id}/archive`)
      .pipe(
        map(res => res.message || 'Carte archivée'),
        tap(() => this.invalidateCache()),
        catchError(this.handleError)
      );
  }

  restore(id: number): Observable<Card> {
    return this.http.post<ApiResponse<Card>>(`${this.apiUrl}/${id}/restore`, {})
      .pipe(
        map(this.mapOne),
        tap(() => this.invalidateCache()),
        catchError(this.handleError)
      );
  }

  getArchivedCards(): Observable<Card[]> {
    this.setLoading(true);

    return this.http.get<ApiResponse<Card[]>>(`${this.apiUrl}/archived`)
      .pipe(
        map(this.mapMany),
        catchError(this.handleError),
        finalize(() => this.setLoading(false))
      );
  }

  forceDelete(id: number): Observable<string> {
    return this.http.delete<ApiResponse<string>>(`${this.apiUrl}/${id}/force-delete`)
      .pipe(
        map(res => res.message || 'Carte supprimée définitivement'),
        tap(() => this.invalidateCache()),
        catchError(this.handleError)
      );
  }

  checkExpiredCards(id?: number): Observable<string> {
    const url = id ? `${this.apiUrl}/${id}/check-expired` : `${this.apiUrl}/check-expired`;

    return this.http.post<ApiResponse<string>>(url, {})
      .pipe(
        map(res => res.message || 'Vérification terminée'),
        tap(() => this.invalidateCache()),
        catchError(this.handleError)
      );
  }

  // ========== ACTIONS EN LOT ==========

  bulkActivate(request: BulkActionRequest): Observable<{ success: number, failed: number }> {
    return this.http.post<ApiResponse<any>>(`${this.apiUrl}/bulk/activate`, request)
      .pipe(
        map(res => ({ success: res.success || 0, failed: res.failed || 0 })),
        tap(() => this.invalidateCache()),
        catchError(this.handleError)
      );
  }

  bulkBlock(request: BulkActionRequest): Observable<{ success: number, failed: number }> {
    return this.http.post<ApiResponse<any>>(`${this.apiUrl}/bulk/block`, request)
      .pipe(
        map(res => ({ success: res.success || 0, failed: res.failed || 0 })),
        tap(() => this.invalidateCache()),
        catchError(this.handleError)
      );
  }

  bulkDelete(request: BulkActionRequest): Observable<{ success: number, failed: number }> {
    return this.http.post<ApiResponse<any>>(`${this.apiUrl}/bulk/delete`, request)
      .pipe(
        map(res => ({ success: res.success || 0, failed: res.failed || 0 })),
        tap(() => this.invalidateCache()),
        catchError(this.handleError)
      );
  }

  // ========== VÉRIFICATION ==========

  verifyCardAccess(request: VerifyCardRequest): Observable<any> {
    return this.http.post<ApiResponse<any>>(`${this.apiUrl}/verify`, request)
      .pipe(
        catchError(this.handleError),
        shareReplay(1)
      );
  }

  blockUserCardForSecurity(reason?: string): Observable<Card> {
    const payload = reason ? { reason } : {};

    return this.http.post<ApiResponse<Card>>(`${this.apiUrl}/user/block-security`, payload)
      .pipe(
        map(this.mapOne),
        tap(() => this.invalidateCache()),
        catchError(this.handleError),
        shareReplay(1)
      );
  }

  // ========== FILTRAGE ET TRI ==========

  filterCards(cards: Card[], filter: CardFilter): Card[] {
    return CardUtils.filterCards(cards, filter);
  }

  sortCards(cards: Card[], sortBy: string, direction: 'asc' | 'desc' = 'desc'): Card[] {
    return CardUtils.sortCards(cards, sortBy, direction);
  }

  applyFiltersAndSort(
    cards: Card[],
    filter: CardFilter,
    sortBy: string = 'created_at',
    direction: 'asc' | 'desc' = 'desc'
  ): Card[] {
    const filtered = this.filterCards(cards, filter);
    return this.sortCards(filtered, sortBy, direction);
  }

  // ========== RECHERCHE ==========

  searchCards(searchTerm: string): Observable<Card[]> {
    return this.cards$.pipe(
      map(cards => {
        if (!searchTerm.trim()) return cards;
        const filter: CardFilter = { searchTerm: searchTerm.trim() };
        return this.filterCards(cards, filter);
      })
    );
  }

  advancedSearch(filter: CardFilter): Observable<Card[]> {
    return this.cards$.pipe(
      map(cards => this.filterCards(cards, filter))
    );
  }

  // ========== UTILITAIRES ==========

  selectCard(card: Card | null): void {
    this.selectedCardSubject.next(card);
  }

  refreshData(): Observable<Card[]> {
    this.invalidateCache();
    return this.getAllCards();
  }

  private loadUserCards(): Observable<Card[]> {
    return this.getUserCards();
  }

  private updateStats(cards: Card[]): void {
    const stats = CardUtils.calculateStats(cards);
    this.statsSubject.next(stats);
  }

  private setLoading(loading: boolean): void {
    this.loadingSubject.next(loading);
  }

  // ========== GESTION DU CACHE ==========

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

  private setCachedData(key: string, data: Card[]): void {
    this.cardsCache.set(key, {
      data,
      timestamp: Date.now()
    });
  }

  private invalidateCache(): void {
    this.cardsCache.clear();
  }

  // ========== GESTION DES ERREURS ==========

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

  static maskCardNumber(cardNumber: string, showLast: number = 4): string {
    return CardUtils.maskCardNumber(cardNumber, showLast);
  }

  static formatCardNumber(cardNumber: string): string {
    return CardUtils.formatCardNumber(cardNumber);
  }

  static formatBalance(balance: number): string {
    return CardUtils.formatBalance(balance);
  }

  static formatDate(date: Date | null): string {
    return CardUtils.formatDate(date);
  }

  static getStatusText(card: Card): string {
    return CardUtils.getStatusText(card);
  }

  static getStatusColor(card: Card): string {
    return CardUtils.getStatusColor(card);
  }

  static isExpired(card: Card): boolean {
    return CardUtils.isExpired(card);
  }

  static isExpiringSoon(card: Card): boolean {
    return CardUtils.isExpiringSoon(card);
  }

  static getAvailableActions(card: Card): string[] {
    return CardUtils.getAvailableActions(card);
  }

  static generateQRData(card: Card): string {
    return CardUtils.generateQRData(card);
  }

  static isValidCardNumber(cardNumber: string): boolean {
    return CardUtils.isValidCardNumber(cardNumber);
  }

  // ========== NETTOYAGE ==========

  ngOnDestroy(): void {
    this.cardsSubject.complete();
    this.loadingSubject.complete();
    this.statsSubject.complete();
    this.selectedCardSubject.complete();
    this.invalidateCache();
  }
}