import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { PaymentType } from '../../../../core/models/payment-type';
import { environment } from '../../../../../environments/environment';
@Injectable({
  providedIn: 'root'
})
export class PaymentTypeService {
  private apiUrl = `${environment.apiUrl}/payment-types`;

  constructor(private http: HttpClient) {}

  // GET /payment-types (public)
  getActivePaymentTypes(): Observable<PaymentType[]> {
    return this.http.get<PaymentType[]>(this.apiUrl);
  }

  // GET /payment-types/admin/all (admin)
  getAllPaymentTypes(): Observable<PaymentType[]> {
    return this.http.get<PaymentType[]>(`${this.apiUrl}/admin/all`);
  }

  // GET /payment-types/{id}
  getPaymentType(id: number): Observable<PaymentType> {
    return this.http.get<PaymentType>(`${this.apiUrl}/${id}`);
  }

  // POST /payment-types (admin)
  createPaymentType(data: Partial<PaymentType>): Observable<PaymentType> {
    return this.http.post<PaymentType>(this.apiUrl, data);
  }

  // PUT /payment-types/{id} (admin)
  updatePaymentType(id: number, data: Partial<PaymentType>): Observable<PaymentType> {
    return this.http.put<PaymentType>(`${this.apiUrl}/${id}`, data);
  }

  // DELETE /payment-types/{id} (soft delete)
  deletePaymentType(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }

  // GET /payment-types/trashed (admin)
  getTrashed(): Observable<PaymentType[]> {
    return this.http.get<PaymentType[]>(`${this.apiUrl}/trashed`);
  }

  // POST /payment-types/{id}/restore (admin)
  restore(id: number): Observable<void> {
    return this.http.post<void>(`${this.apiUrl}/${id}/restore`, {});
  }

  // DELETE /payment-types/{id}/forcedelete (admin)
  forceDelete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}/forcedelete`);
  }

  // POST /payment-types/{id}/activate (admin)
  activate(id: number): Observable<PaymentType> {
    return this.http.post<PaymentType>(`${this.apiUrl}/${id}/activate`, {});
  }

  // POST /payment-types/{id}/deactivate (admin)
  deactivate(id: number): Observable<PaymentType> {
    return this.http.post<PaymentType>(`${this.apiUrl}/${id}/deactivate`, {});
  }

  // POST /payment-types/{id}/toggle-status (admin)
  toggleStatus(id: number): Observable<PaymentType> {
    return this.http.post<PaymentType>(`${this.apiUrl}/${id}/toggle-status`, {});
  }

  // PUT /payment-types/{id}/config (admin)
  updateConfig(id: number, config: any): Observable<PaymentType> {
    return this.http.put<PaymentType>(`${this.apiUrl}/${id}/config`, { config });
  }

  // POST /payment-types/configure-wave (admin)
  configureWave(config: any): Observable<PaymentType> {
    return this.http.post<PaymentType>(`${this.apiUrl}/configure-wave`, config);
  }

  // POST /payment-types/configure-orange-money (admin)
  configureOrangeMoney(config: any): Observable<PaymentType> {
    return this.http.post<PaymentType>(`${this.apiUrl}/configure-orange-money`, config);
  }
}