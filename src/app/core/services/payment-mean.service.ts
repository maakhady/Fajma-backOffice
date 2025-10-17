// src/app/core/services/payment-mean.service.ts
import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, BehaviorSubject, throwError } from 'rxjs';
import { map, catchError, tap, shareReplay } from 'rxjs/operators';
import { environment } from '../../../environments/environment';

// ========== INTERFACES ==========

export interface PaymentType {
  id: number;
  name: string; // 'wave', 'orange_money'
  display_name: string; // 'Wave', 'Orange Money'
  icon?: string;
  description?: string;
  is_active: boolean;
  config?: any;
  created_at?: Date;
  updated_at?: Date;
}

export interface PaymentMean {
  id: number;
  payment_type_id: number;
  account_identifier: string; // Chiffré côté serveur
  status: 'active' | 'inactive';
  user_id: number;
  linked_date?: string;
  is_default: boolean;
  metadata?: any;
  payment_type?: PaymentType;
  user?: {
    id: number;
    first_name: string;
    last_name: string;
    email: string;
  };
  created_at?: string;
  updated_at?: string;
}

export interface CreatePaymentMeanRequest {
  payment_type_id: number;
  account_identifier: string; // Format : 771234567 (9 chiffres)
  status?: 'active' | 'inactive';
  is_default?: boolean;
}

export interface UpdatePaymentMeanRequest {
  payment_type_id?: number;
  account_identifier?: string;
  status?: 'active' | 'inactive';
  is_default?: boolean;
}

export interface ValidateIdentifierRequest {
  account_identifier: string;
  payment_type_id: number;
}

interface ApiResponse<T> {
  payment_means?: T;
  payment_mean?: PaymentMean;
  default_payment_mean?: PaymentMean;
  trashed_payment_means?: PaymentMean[];
  message?: string;
  error?: string;
  is_valid?: boolean;
}

interface TrashedResponse {
  trashed_payment_means: PaymentMean[];
}
interface DecryptResponse {
  account_identifier: string;
}

@Injectable({
  providedIn: 'root'
})
export class PaymentMeanService {
  private readonly apiUrl = `${environment.apiUrl}/payment-means`;

  // États réactifs
  private paymentMeansSubject = new BehaviorSubject<PaymentMean[]>([]);
  private defaultPaymentMeanSubject = new BehaviorSubject<PaymentMean | null>(null);
  private loadingSubject = new BehaviorSubject<boolean>(false);

  // Observables publics
  public paymentMeans$ = this.paymentMeansSubject.asObservable();
  public defaultPaymentMean$ = this.defaultPaymentMeanSubject.asObservable();
  public loading$ = this.loadingSubject.asObservable();

  constructor(private http: HttpClient) {}

  // ========== RÉCUPÉRATION ==========

  /**
   * Récupère tous les moyens de paiement (admin)
   */
  getAllPaymentMeans(): Observable<PaymentMean[]> {
    this.setLoading(true);

    return this.http.get<ApiResponse<PaymentMean[]>>(this.apiUrl)
      .pipe(
        map(response => response.payment_means || []),
        tap(means => this.paymentMeansSubject.next(means)),
        catchError(this.handleError),
        shareReplay(1)
      );
  }

  /**
   * Récupère les moyens de paiement de l'utilisateur connecté
   */
  getUserPaymentMeans(onlyActive: boolean = false): Observable<PaymentMean[]> {
    this.setLoading(true);

    let params = new HttpParams();
    if (onlyActive) {
      params = params.set('active_only', 'true');
    }

    return this.http.get<ApiResponse<PaymentMean[]>>(`${this.apiUrl}/user`, { params })
      .pipe(
        map(response => response.payment_means || []),
        tap(means => {
          this.paymentMeansSubject.next(means);
          this.setLoading(false);
        }),
        catchError(error => {
          this.setLoading(false);
          return this.handleError(error);
        }),
        shareReplay(1)
      );
  }

  /**
   * Récupère le moyen de paiement par défaut
   */
  getDefaultPaymentMean(): Observable<PaymentMean | null> {
    return this.http.get<ApiResponse<PaymentMean>>(`${this.apiUrl}/user/default`)
      .pipe(
        map(response => response.default_payment_mean || null),
        tap(mean => this.defaultPaymentMeanSubject.next(mean)),
        catchError(error => {
          // Si pas de moyen par défaut, retourner null
          if (error.status === 404) {
            this.defaultPaymentMeanSubject.next(null);
            return [null];
          }
          return this.handleError(error);
        }),
        shareReplay(1)
      );
  }

  /**
   * Récupère un moyen de paiement par son ID
   */
  getPaymentMeanById(id: number): Observable<PaymentMean> {
    return this.http.get<ApiResponse<PaymentMean>>(`${this.apiUrl}/${id}`)
      .pipe(
        map(response => {
          if (!response.payment_mean) throw new Error('Moyen de paiement introuvable');
          return response.payment_mean;
        }),
        catchError(this.handleError)
      );
  }

  // ========== CRÉATION ET MODIFICATION ==========

  /**
   * Crée un nouveau moyen de paiement
   */
  createPaymentMean(data: CreatePaymentMeanRequest): Observable<PaymentMean> {
    return this.http.post<ApiResponse<PaymentMean>>(this.apiUrl, data)
      .pipe(
        map(response => {
          if (!response.payment_mean) throw new Error('Erreur création');
          return response.payment_mean;
        }),
        tap(() => this.refreshUserPaymentMeans()),
        catchError(this.handleError)
      );
  }

  /**
   * Met à jour un moyen de paiement
   */
  updatePaymentMean(id: number, data: UpdatePaymentMeanRequest): Observable<PaymentMean> {
    return this.http.put<ApiResponse<PaymentMean>>(`${this.apiUrl}/${id}`, data)
      .pipe(
        map(response => {
          if (!response.payment_mean) throw new Error('Erreur mise à jour');
          return response.payment_mean;
        }),
        tap(() => this.refreshUserPaymentMeans()),
        catchError(this.handleError)
      );
  }

  /**
   * Supprime un moyen de paiement (soft delete)
   */
  deletePaymentMean(id: number): Observable<string> {
    return this.http.delete<ApiResponse<string>>(`${this.apiUrl}/${id}`)
      .pipe(
        map(response => response.message || 'Supprimé avec succès'),
        tap(() => this.refreshUserPaymentMeans()),
        catchError(this.handleError)
      );
  }

  // ========== ARCHIVAGE (TRASHED) ==========

  /**
   * ✅ NOUVEAU: Récupère les moyens de paiement archivés (admin)
   */
  getTrashedPaymentMeans(): Observable<PaymentMean[]> {
    this.setLoading(true);
    return this.http.get<TrashedResponse>(`${this.apiUrl}/trashed`).pipe(
      map(response => response.trashed_payment_means || []),
      tap(() => this.setLoading(false)),
      catchError(error => {
        this.setLoading(false);
        return this.handleError(error);
      })
    );
  }

  /**
   * ✅ NOUVEAU: Restaure un moyen de paiement archivé
   */
  restorePaymentMean(id: number): Observable<PaymentMean> {
    // La route Laravel est /trashed/{id}/restore, mais le préfixe est déjà dans apiUrl
    return this.http.patch<ApiResponse<PaymentMean>>(`${this.apiUrl}/trashed/${id}/restore`, {}).pipe(
      map(response => {
        if (!response.payment_mean) throw new Error('Erreur de restauration');
        return response.payment_mean;
      }),
      catchError(this.handleError)
    );
  }

  /**
   * ✅ NOUVEAU: Supprime définitivement un moyen de paiement archivé
   */
  forceDeletePaymentMean(id: number): Observable<string> {
    return this.http.delete<ApiResponse<string>>(`${this.apiUrl}/trashed/${id}`).pipe(
      map(response => response.message || 'Supprimé définitivement avec succès'),
      catchError(this.handleError)
    );
  }



  // ========== ACTIONS ==========

  /**
   * Active un moyen de paiement
   */
  activatePaymentMean(id: number): Observable<PaymentMean> {
    return this.http.patch<ApiResponse<PaymentMean>>(`${this.apiUrl}/${id}/activate`, {})
      .pipe(
        map(response => {
          if (!response.payment_mean) throw new Error('Erreur activation');
          return response.payment_mean;
        }),
        tap(() => this.refreshUserPaymentMeans()),
        catchError(this.handleError)
      );
  }

  /**
   * Désactive un moyen de paiement
   */
  deactivatePaymentMean(id: number): Observable<PaymentMean> {
    return this.http.patch<ApiResponse<PaymentMean>>(`${this.apiUrl}/${id}/deactivate`, {})
      .pipe(
        map(response => {
          if (!response.payment_mean) throw new Error('Erreur désactivation');
          return response.payment_mean;
        }),
        tap(() => this.refreshUserPaymentMeans()),
        catchError(this.handleError)
      );
  }

  /**
   * Définit un moyen comme par défaut
   */
  setAsDefault(id: number): Observable<PaymentMean> {
    return this.http.patch<ApiResponse<PaymentMean>>(`${this.apiUrl}/${id}/set-default`, {})
      .pipe(
        map(response => {
          if (!response.payment_mean) throw new Error('Erreur définition par défaut');
          return response.payment_mean;
        }),
        tap(mean => {
          this.defaultPaymentMeanSubject.next(mean);
          this.refreshUserPaymentMeans();
        }),
        catchError(this.handleError)
      );
  }

  // ========== VALIDATION ==========

  /**
   * Valide un identifiant de compte
   */
  validateIdentifier(data: ValidateIdentifierRequest): Observable<boolean> {
    return this.http.post<ApiResponse<boolean>>(`${this.apiUrl}/validate-identifier`, data)
      .pipe(
        map(response => response.is_valid || false),
        catchError(this.handleError)
      );
  }

  // ========== VALIDATION ET DÉCHIFFREMENT ==========

  /**
   * ✅ NOUVEAU: Décrypte un identifiant de compte
   */
  decryptIdentifier(id: number): Observable<string> {
    return this.http.get<DecryptResponse>(`${this.apiUrl}/${id}/decrypt`).pipe(
      map(response => response.account_identifier),
      catchError(this.handleError)
    );
  }


  // ========== FILTRAGE ET UTILITAIRES ==========

  /**
   * Filtre les moyens Wave uniquement
   */
  getWavePaymentMeans(paymentMeans: PaymentMean[]): PaymentMean[] {
    return paymentMeans.filter(pm =>
      pm.payment_type?.name?.toLowerCase() === 'wave' &&
      pm.status === 'active'
    );
  }

  /**
   * Filtre les moyens Orange Money uniquement
   */
  getOrangeMoneyPaymentMeans(paymentMeans: PaymentMean[]): PaymentMean[] {
    return paymentMeans.filter(pm =>
      pm.payment_type?.name?.toLowerCase() === 'orange_money' &&
      pm.status === 'active'
    );
  }

  /**
   * Masque l'identifiant (affiche uniquement les 4 derniers chiffres)
   */
  maskAccountIdentifier(identifier: string): string {
    if (!identifier || identifier.length <= 4) return '****';
    return '****' + identifier.slice(-4);
  }

  /**
   * Formatte un numéro de téléphone sénégalais
   * Ex: 771234567 → +221 77 123 45 67
   */
  formatPhoneNumber(phone: string): string {
    if (!phone) return '';

    // Nettoyer le numéro
    const cleaned = phone.replace(/\D/g, '');

    // Si format 9 chiffres (77 123 45 67)
    if (cleaned.length === 9) {
      return `+221 ${cleaned.slice(0, 2)} ${cleaned.slice(2, 5)} ${cleaned.slice(5, 7)} ${cleaned.slice(7)}`;
    }

    // Si format 12 chiffres (221 77 123 45 67)
    if (cleaned.length === 12 && cleaned.startsWith('221')) {
      const local = cleaned.slice(3);
      return `+221 ${local.slice(0, 2)} ${local.slice(2, 5)} ${local.slice(5, 7)} ${local.slice(7)}`;
    }

    return phone;
  }

  /**
   * Valide un numéro Wave (70, 75, 76, 77, 78)
   */
  isValidWaveNumber(phone: string): boolean {
    const cleaned = phone.replace(/\D/g, '');
    return /^(70|75|76|77|78)\d{7}$/.test(cleaned);
  }

  /**
   * Valide un numéro Orange Money (77, 78)
   */
  isValidOrangeMoneyNumber(phone: string): boolean {
    const cleaned = phone.replace(/\D/g, '');
    return /^(77|78)\d{7}$/.test(cleaned);
  }

  // ========== GESTION CACHE ET RAFRAÎCHISSEMENT ==========

  /**
   * Rafraîchit les moyens de paiement de l'utilisateur
   */
  private refreshUserPaymentMeans(): void {
    this.getUserPaymentMeans(false).subscribe();
  }

  /**
   * Rafraîchit le moyen de paiement par défaut
   */
  refreshDefaultPaymentMean(): Observable<PaymentMean | null> {
    return this.getDefaultPaymentMean();
  }

  /**
   * Nettoie les états
   */
  clearCache(): void {
    this.paymentMeansSubject.next([]);
    this.defaultPaymentMeanSubject.next(null);
  }

  // ========== GESTION DES ÉTATS ==========

  private setLoading(loading: boolean): void {
    this.loadingSubject.next(loading);
  }

  // ========== GESTION DES ERREURS ==========

  private handleError = (error: any): Observable<never> => {
    console.error('Erreur PaymentMeanService:', error);

    let errorMessage = 'Une erreur est survenue';

    if (error.error?.error) {
      errorMessage = error.error.error;
    } else if (error.error?.message) {
      errorMessage = error.error.message;
    } else if (error.message) {
      errorMessage = error.message;
    }

    return throwError(() => new Error(errorMessage));
  };
}
