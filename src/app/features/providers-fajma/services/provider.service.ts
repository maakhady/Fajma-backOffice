// src/app/features/providers-fajma/services/provider.service.ts
import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { environment } from '../../../../environments/environment';
import { HttpHeaders } from '@angular/common/http';


// ✅ Types du core (après export explicite dans provider.ts)
import {
  Provider,
  ProviderType,
  ProviderStatus
} from '../../../core/models/provider';

export interface LogEntry {
  id: number;
  user_id: number;
  action: string;
  entity_type: 'provider';
  entity_id: number;
  description: string | null;
  created_at: string;
  updated_at: string;
}

interface ProvidersResponse { providers: any[] }
interface ProviderResponse { provider: any }
interface MessageResponse { message: string }
interface TrashedResponse { trashed_providers: any[] }
interface HealthProvidersResponse { health_providers: any[] }
interface FinancialServicesResponse { financial_services: any[] }
interface HistoryResponse { history: LogEntry[] }

@Injectable({ providedIn: 'root' })
export class ProviderService {
  // 🔒 Base URL propre (sans double /)
  private readonly api = (environment.apiUrl || '/api').replace(/\/+$/, '');
  private readonly base = `${this.api}/providers`;

  constructor(private http: HttpClient) {}

  // ------------------ Normalisation ------------------
  private normalizeProvider = (p: any): Provider => {
    if (!p) return p;

    const pt = p?.provider_type;
    const safeType: Provider['provider_type'] =
      pt === 'prestataire_sante' || pt === 'service_finance'
        ? pt
        : 'prestataire_sante';

    return {
      ...p,
      provider_type: safeType,
      address: p?.address ?? null,
      phone: p?.phone ?? null,
      email: p?.email ?? null,
      logo: p?.logo ?? null,
      description: p?.description ?? null,
      commission_rate:
        p?.commission_rate == null
          ? null
          : typeof p.commission_rate === 'number'
            ? p.commission_rate
            : parseFloat(String(p.commission_rate)),
      transaction_count:
        typeof p?.transaction_count === 'number'
          ? p.transaction_count
          : p?.transaction_count
            ? Number(p.transaction_count)
            : 0,
      transactions_count:
        typeof p?.transactions_count === 'number'
          ? p.transactions_count
          : p?.transactions_count
            ? Number(p.transactions_count)
            : (typeof p?.transaction_count === 'number' ? p.transaction_count : 0),
      created_at: p?.created_at ?? null,
      updated_at: p?.updated_at ?? null,
      deleted_at: p?.deleted_at ?? null,
    };
  };

  private mapOne = <T extends { provider: any }>(res: T): Provider =>
    this.normalizeProvider(res.provider);

  private mapMany = <T extends { providers: any[] }>(res: T): Provider[] =>
    (res.providers ?? []).map(this.normalizeProvider);

  private mapHealth = <T extends { health_providers: any[] }>(res: T): Provider[] =>
    (res.health_providers ?? []).map(this.normalizeProvider);

  private mapFinancial = <T extends { financial_services: any[] }>(res: T): Provider[] =>
    (res.financial_services ?? []).map(this.normalizeProvider);

  private handleError = (err: any) => {
    // Laisse l’intercepteur gérer le refresh; ici on uniformise juste le message
    const msg =
      err?.error?.error ||
      err?.error?.message ||
      err?.message ||
      'Une erreur est survenue.';
    return throwError(() => new Error(msg));
  };

  // ------------------ Endpoints publics ------------------
  getProviders(type?: ProviderType): Observable<Provider[]> {
    let params = new HttpParams();
    if (type) params = params.set('type', type);
    return this.http.get<ProvidersResponse>(`${this.base}`, { params }).pipe(
      map(this.mapMany),
      catchError(this.handleError),
    );
  }

  getInactifsProviders(type?: ProviderType): Observable<Provider[]> {
    let params = new HttpParams();
    if (type) params = params.set('type', type);
    return this.http.get<ProvidersResponse>(`${this.base}/inactifs`, { params }).pipe(
      map(this.mapMany),
      catchError(this.handleError),
    );
  }

  getHealthProviders(): Observable<Provider[]> {
    return this.http.get<HealthProvidersResponse>(`${this.base}/health`).pipe(
      map(this.mapHealth),
      catchError(this.handleError),
    );
  }

  getFinancialServices(): Observable<Provider[]> {
    return this.http.get<FinancialServicesResponse>(`${this.base}/financial`).pipe(
      map(this.mapFinancial),
      catchError(this.handleError),
    );
  }

  getProvider(id: number): Observable<Provider> {
    return this.http.get<ProviderResponse>(`${this.base}/${id}`).pipe(
      map(this.mapOne),
      catchError(this.handleError),
    );
  }

  // ------------------ Admin (JWT requis) ------------------
  getAllProviders(): Observable<Provider[]> {
    return this.http.get<ProvidersResponse>(`${this.base}/admin/all`).pipe(
      map(this.mapMany),
      catchError(this.handleError),
    );
  }

  getTrashed(): Observable<Provider[]> {
    return this.http.get<TrashedResponse>(`${this.base}/trashed`).pipe(
      map(res => (res.trashed_providers ?? []).map(this.normalizeProvider)),
      catchError(this.handleError),
    );
  }

  createProvider(payload: Partial<Provider>): Observable<Provider> {
  return this.http.post<ProviderResponse>(
    `${this.base}`,
    payload,
    { headers: this.jsonHeaders() }
  ).pipe(
    map(this.mapOne),
    catchError(this.handleError),
  );
}



//json version
updateProvider(id: number, payload: Partial<Provider>): Observable<Provider> {
  return this.http.put<ProviderResponse>(
    `${this.base}/${id}`,
    payload,
    { headers: this.jsonHeaders() }
  ).pipe(
    map(this.mapOne),
    catchError(this.handleError),
  );
}

  deleteProvider(id: number): Observable<string> {
    return this.http.delete<MessageResponse>(`${this.base}/${id}`).pipe(
      map(res => res.message),
      catchError(this.handleError),
    );
  }

  activate(id: number): Observable<Provider> {
    return this.http.post<ProviderResponse>(`${this.base}/${id}/activate`, {}).pipe(
      map(this.mapOne),
      catchError(this.handleError),
    );
  }

  // ⚠️ si ton backend expose bien '/desactivate' (typo habituelle Laravel)
  deactivate(id: number): Observable<Provider> {
    return this.http.post<ProviderResponse>(`${this.base}/${id}/desactivate`, {}).pipe(
      map(this.mapOne),
      catchError(this.handleError),
    );
  }

  pending(id: number): Observable<Provider> {
    return this.http.post<ProviderResponse>(`${this.base}/${id}/pending`, {}).pipe(
      map(this.mapOne),
      catchError(this.handleError),
    );
  }

  updateCommission(id: number, commission_rate: number): Observable<Provider> {
    return this.http.put<ProviderResponse>(`${this.base}/${id}/commission`, { commission_rate }).pipe(
      map(this.mapOne),
      catchError(this.handleError),
    );
  }

  restore(id: number): Observable<string> {
    return this.http.post<MessageResponse>(`${this.base}/${id}/restore`, {}).pipe(
      map(res => res.message),
      catchError(this.handleError),
    );
  }

  forceDelete(id: number): Observable<string> {
    return this.http.delete<MessageResponse>(`${this.base}/${id}/forcedelete`).pipe(
      map(res => res.message),
      catchError(this.handleError),
    );
  }

  getHistory(id: number): Observable<LogEntry[]> {
    return this.http.get<HistoryResponse>(`${this.base}/${id}/history`).pipe(
      map(res => res.history),
      catchError(this.handleError),
    );
  }

  // Helper centralisé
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

private formDataHeaders(): HttpHeaders {
  // ⚠️ ne pas définir Content-Type pour FormData
  let h = new HttpHeaders()
    .set('Accept', 'application/json')
    .set('X-Requested-With', 'XMLHttpRequest');
  const token = localStorage.getItem('token');
  if (token) h = h.set('Authorization', `Bearer ${token}`);
  return h;
}

// ——— VERSIONS FORM-DATA (upload de logo) ———
createProviderFormData(fd: FormData): Observable<Provider> {
  return this.http.post<ProviderResponse>(
    `${this.base}`,
    fd,
    { headers: this.formDataHeaders() }
  ).pipe(map(this.mapOne), catchError(this.handleError));
}

updateProviderFormData(id: number, fd: FormData): Observable<Provider> {
  // Ajouter _method=PUT pour Laravel
  fd.append('_method', 'PUT');
  return this.http.post<ProviderResponse>(
    `${this.base}/${id}`,
    fd,
    { headers: this.formDataHeaders() }
  ).pipe(map(this.mapOne), catchError(this.handleError));
}

}
