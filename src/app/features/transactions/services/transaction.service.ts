// src/app/features/transactions/services/transaction.service.ts

import { Injectable } from '@angular/core';
import { HttpClient, HttpParams, HttpHeaders } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { environment } from '../../../../environments/environment';

import {
  Transaction,
  TransactionStats,
  DailyReport,
  MonthlyReport,
  TransactionFilter,
  CreateDepositRequest,
  CreatePaymentRequest,
  UpdateStatusRequest
} from '../../../core/models/transaction';

interface TransactionsResponse {
  transactions: any;
  pagination?: {
    total: number;
    current_page: number;
    per_page: number;
    last_page: number;
  };
}

interface TransactionResponse {
  transaction: any;
  message?: string;
  redirect_url?: string;
  qr_code_data?: any;
}

interface MessageResponse {
  message: string;
  count?: number;
}

interface StatsResponse {
  statistics: TransactionStats;
}

interface DailyReportResponse {
  daily_report: DailyReport;
}

interface MonthlyReportResponse {
  monthly_report: MonthlyReport;
}

@Injectable({ providedIn: 'root' })
export class TransactionService {
  private readonly api = (environment.apiUrl || '/api').replace(/\/+$/, '');
  private readonly base = `${this.api}/transactions`;
  private readonly adminBase = `${this.api}/admin/transactions`;

  constructor(private http: HttpClient) {}

  // ------------------ Normalisation ------------------
  private normalizeTransaction = (t: any): Transaction => {
    if (!t) return t;

    return {
      ...t,
      amount: typeof t?.amount === 'number' ? t.amount : parseFloat(String(t?.amount || 0)),
      previous_balance: typeof t?.previous_balance === 'number' 
        ? t.previous_balance 
        : parseFloat(String(t?.previous_balance || 0)),
      current_balance: typeof t?.current_balance === 'number' 
        ? t.current_balance 
        : parseFloat(String(t?.current_balance || 0)),
      transaction_date: t?.transaction_date ?? null,
      description: t?.description ?? null,
      metadata: t?.metadata ?? null,
      provider_id: t?.provider_id ?? null,
      created_at: t?.created_at ?? null,
      updated_at: t?.updated_at ?? null,
      deleted_at: t?.deleted_at ?? null,
    };
  };

  private mapOne = <T extends { transaction: any }>(res: T): Transaction =>
    this.normalizeTransaction(res.transaction);

  private mapMany = (res: any): { data: Transaction[], pagination?: any } => {
    const transactions = Array.isArray(res.transactions?.data) 
      ? res.transactions.data 
      : Array.isArray(res.transactions) 
        ? res.transactions 
        : [];

    return {
      data: transactions.map(this.normalizeTransaction),
      pagination: res.pagination || res.transactions?.pagination
    };
  };

  private handleError = (err: any) => {
    const msg =
      err?.error?.error ||
      err?.error?.message ||
      err?.message ||
      'Une erreur est survenue.';
    return throwError(() => new Error(msg));
  };

  private jsonHeaders(): HttpHeaders {
    let headers = new HttpHeaders()
      .set('Accept', 'application/json')
      .set('Content-Type', 'application/json')
      .set('X-Requested-With', 'XMLHttpRequest');

    const token = localStorage.getItem('token');
    if (token) {
      headers = headers.set('Authorization', `Bearer ${token}`);
    }

    return headers;
  }

  private buildParams(filter: TransactionFilter): HttpParams {
    let params = new HttpParams();

    Object.entries(filter).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        params = params.set(key, String(value));
      }
    });

    return params;
  }

  // ------------------ Endpoints utilisateur ------------------
  
  /**
   * Liste des transactions de l'utilisateur connecté
   * GET /api/transactions
   */
  getUserTransactions(filter: TransactionFilter = {}): Observable<{ data: Transaction[], pagination?: any }> {
    const params = this.buildParams(filter);
    return this.http.get<TransactionsResponse>(`${this.base}`, { params }).pipe(
      map(this.mapMany),
      catchError(this.handleError)
    );
  }

  /**
   * Détails d'une transaction par UID
   * GET /api/transactions/{transactionUid}
   */
  getTransaction(transactionUid: string): Observable<Transaction> {
    return this.http.get<TransactionResponse>(`${this.base}/${transactionUid}`).pipe(
      map(this.mapOne),
      catchError(this.handleError)
    );
  }

  /**
   * Créer un dépôt
   * POST /api/transactions/deposit
   */
  createDeposit(payload: CreateDepositRequest): Observable<any> {
    return this.http.post<TransactionResponse>(
      `${this.base}/deposit`,
      payload,
      { headers: this.jsonHeaders() }
    ).pipe(
      map(res => ({
        transaction: this.normalizeTransaction(res.transaction),
        message: res.message,
        redirect_url: res.redirect_url
      })),
      catchError(this.handleError)
    );
  }

  /**
   * Créer un paiement
   * POST /api/transactions/payment
   */
  createPayment(payload: CreatePaymentRequest): Observable<any> {
    return this.http.post<TransactionResponse>(
      `${this.base}/payment`,
      payload,
      { headers: this.jsonHeaders() }
    ).pipe(
      map(res => ({
        transaction: this.normalizeTransaction(res.transaction),
        message: res.message,
        redirect_url: res.redirect_url,
        qr_code_data: res.qr_code_data
      })),
      catchError(this.handleError)
    );
  }

  /**
   * Annuler une transaction
   * PUT /api/transactions/{transactionUid}/cancel
   */
  cancelTransaction(transactionUid: string): Observable<Transaction> {
    return this.http.put<TransactionResponse>(
      `${this.base}/${transactionUid}/cancel`,
      {},
      { headers: this.jsonHeaders() }
    ).pipe(
      map(this.mapOne),
      catchError(this.handleError)
    );
  }

  /**
   * Statistiques de l'utilisateur
   * GET /api/transactions/statistics
   */
  getMyStatistics(period: string = 'month'): Observable<TransactionStats> {
    const params = new HttpParams().set('period', period);
    return this.http.get<StatsResponse>(`${this.base}/statistics`, { params }).pipe(
      map(res => res.statistics),
      catchError(this.handleError)
    );
  }

  /**
   * Générer un reçu
   * GET /api/transactions/{transactionUid}/receipt
   */
  getReceipt(transactionUid: string): Observable<Blob> {
    return this.http.get(`${this.base}/${transactionUid}/receipt`, {
      responseType: 'blob'
    }).pipe(
      catchError(this.handleError)
    );
  }

  /**
   * Supprimer logiquement une transaction
   * DELETE /api/transactions/{transactionUid}
   */
  softDelete(transactionUid: string): Observable<string> {
    return this.http.delete<MessageResponse>(`${this.base}/${transactionUid}`).pipe(
      map(res => res.message),
      catchError(this.handleError)
    );
  }

  /**
   * Liste des transactions supprimées
   * GET /api/transactions/trashedsimp
   */
  getTrashed(filter: TransactionFilter = {}): Observable<{ data: Transaction[], pagination?: any }> {
    const params = this.buildParams(filter);
    return this.http.get<any>(`${this.base}/trashedsimp`, { params }).pipe(
      map(res => ({
        data: (res.data || []).map(this.normalizeTransaction),
        pagination: res.pagination
      })),
      catchError(this.handleError)
    );
  }

  /**
   * Restaurer une transaction
   * PUT /api/transactions/{transactionUid}/restore
   */
  restore(transactionUid: string): Observable<Transaction> {
    return this.http.put<TransactionResponse>(
      `${this.base}/${transactionUid}/restore`,
      {},
      { headers: this.jsonHeaders() }
    ).pipe(
      map(this.mapOne),
      catchError(this.handleError)
    );
  }

  // ------------------ Endpoints Admin ------------------
  
  /**
   * Liste de toutes les transactions (Admin)
   * GET /api/admin/transactions
   */
  getAllTransactions(filter: TransactionFilter = {}): Observable<{ data: Transaction[], pagination?: any }> {
    const params = this.buildParams(filter);
    return this.http.get<TransactionsResponse>(`${this.adminBase}`, { params }).pipe(
      map(this.mapMany),
      catchError(this.handleError)
    );
  }

  /**
   * Détails d'une transaction par ID (Admin)
   * GET /api/admin/transactions/{id}
   */
  getTransactionById(id: number): Observable<Transaction> {
    return this.http.get<TransactionResponse>(`${this.adminBase}/${id}`).pipe(
      map(this.mapOne),
      catchError(this.handleError)
    );
  }

  /**
   * Mettre à jour le statut (Admin)
   * PUT /api/admin/transactions/{id}/status
   */
  updateStatus(id: number, payload: UpdateStatusRequest): Observable<Transaction> {
    return this.http.put<TransactionResponse>(
      `${this.adminBase}/${id}/status`,
      payload,
      { headers: this.jsonHeaders() }
    ).pipe(
      map(this.mapOne),
      catchError(this.handleError)
    );
  }

  /**
   * Statistiques globales (Admin)
   * GET /api/admin/transactions/statistics
   */
  getStatistics(period: string = 'month', userId?: number): Observable<TransactionStats> {
    let params = new HttpParams().set('period', period);
    if (userId) {
      params = params.set('user_id', userId.toString());
    }
    return this.http.get<StatsResponse>(`${this.adminBase}/statistics`, { params }).pipe(
      map(res => res.statistics),
      catchError(this.handleError)
    );
  }

  /**
   * Rapport quotidien (Admin)
   * GET /api/admin/transactions/daily-report/{date?}
   */
  getDailyReport(date?: string): Observable<DailyReport> {
    const endpoint = date 
      ? `${this.adminBase}/daily-report/${date}` 
      : `${this.adminBase}/daily-report`;
    
    return this.http.get<DailyReportResponse>(endpoint).pipe(
      map(res => res.daily_report),
      catchError(this.handleError)
    );
  }

  /**
   * Rapport mensuel (Admin)
   * GET /api/admin/transactions/monthly-report/{month?}
   */
  getMonthlyReport(month?: string): Observable<MonthlyReport> {
    const endpoint = month 
      ? `${this.adminBase}/monthly-report/${month}` 
      : `${this.adminBase}/monthly-report`;
    
    return this.http.get<MonthlyReportResponse>(endpoint).pipe(
      map(res => res.monthly_report),
      catchError(this.handleError)
    );
  }

  /**
   * Exporter les transactions (Admin)
   * GET /api/admin/transactions/export
   */
  exportTransactions(format: 'csv' | 'excel' | 'pdf' = 'csv', filter: TransactionFilter = {}): Observable<Blob> {
    let params = this.buildParams(filter);
    params = params.set('format', format);

    return this.http.get(`${this.adminBase}/export`, {
      params,
      responseType: 'blob'
    }).pipe(
      catchError(this.handleError)
    );
  }

  /**
   * Suppression définitive (Admin)
   * DELETE /api/admin/transactions/{transactionUid}/force
   */
  forceDelete(transactionUid: string): Observable<string> {
    return this.http.delete<MessageResponse>(`${this.adminBase}/${transactionUid}/force`).pipe(
      map(res => res.message),
      catchError(this.handleError)
    );
  }

  /**
   * Liste des transactions supprimées (Admin)
   * GET /api/admin/transactions/trashed
   */
  getTrashedAdmin(filter: TransactionFilter = {}): Observable<{ data: Transaction[], pagination?: any }> {
    const params = this.buildParams(filter);
    return this.http.get<any>(`${this.adminBase}/trashed`, { params }).pipe(
      map(res => ({
        data: (res.data || []).map(this.normalizeTransaction),
        pagination: res.pagination
      })),
      catchError(this.handleError)
    );
  }
}