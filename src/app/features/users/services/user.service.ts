// src/app/core/services/user.service.ts

import { Injectable, Inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HttpClient, HttpHeaders, HttpParams, HttpErrorResponse } from '@angular/common/http';
import { Observable, BehaviorSubject, throwError } from 'rxjs';
import { map, tap, catchError, finalize } from 'rxjs/operators';
import { User, UserFilter, UserStats } from '../../../core/models/user';
import { environment } from '../../../../environments/environment';

// ========================
// INTERFACES DE RÉPONSE
// ========================

export interface PaginatedUsersResponse {
  users: {
    data: User[];
    total: number;
    current_page: number;
    per_page: number;
    last_page: number;
    from?: number;
    to?: number;
  };
  total: number;
  current_page: number;
  per_page: number;
  last_page: number;
}

export interface UserResponse {
  user: User;
  message?: string;
}

export interface UserUpdateResponse {
  message: string;
  user: User;
}

export interface PasswordResetResponse {
  message: string;
  verification_code?: string;
}

export interface UserHistoryResponse {
  user: User;
  is_archived: boolean;
  cards: any[];
  transactions: any[];
  payment_means: any[];
  logs: any[];
}

export interface ArchivedUsersResponse {
  archived_users: {
    data: User[];
    total: number;
    current_page: number;
    per_page: number;
    last_page: number;
  };
  total: number;
  current_page: number;
  per_page: number;
  last_page: number;
}

// ✅ NOUVELLES INTERFACES pour les utilisateurs anonymisés
export interface AnonymizedUser extends User {
  transactions_count?: number;
  cards_count?: number;
}

export interface AnonymizedUsersResponse {
  message: string;
  data: {
    data: AnonymizedUser[];
    total: number;
    current_page: number;
    per_page: number;
    last_page: number;
  };
}

export interface AnonymizedUserDetailsResponse {
  message: string;
  data: {
    user: AnonymizedUser;
    statistics: {
      total_transactions: number;
      total_amount: number;
      total_cards: number;
      first_transaction: string | null;
      last_transaction: string | null;
    };
    transactions: any[];
    cards: any[];
    logs: any[];
  };
}

export interface ForceDeleteResponse {
  message: string;
  action?: 'anonymized' | 'deleted';
  user_details?: any;
}

// ========================
// INTERFACES DE REQUÊTE
// ========================

export interface CreateUserRequest {
  first_name: string;
  last_name: string;
  email: string;
  contact_email?: string;
  phone?: string;
  password: string;
  password_confirmation: string;
  role: 'patient' | 'admin' | 'medecin' | 'prestataire';
  profile_photo?: File;
}

export interface UpdateUserRequest {
  first_name?: string;
  last_name?: string;
  contact_email?: string;
  phone?: string;
  role?: 'patient' | 'admin' | 'medecin' | 'prestataire';
  is_active?: boolean;
  profile_photo?: File;
  password?: string;
  password_confirmation?: string;
}

export interface UpdateProfileRequest {
  first_name?: string;
  last_name?: string;
  contact_email?: string;
  phone?: string;
  profile_photo?: File;
}

export interface ChangePasswordRequest {
  current_password: string;
  password: string;
  password_confirmation: string;
}

export interface ResetPasswordRequest {
  password: string;
  password_confirmation: string;
  current_password?: string;
}

export interface ChangeRoleRequest {
  role: 'patient' | 'admin' | 'medecin' | 'prestataire';
}

export interface UserListParams {
  page?: number;
  per_page?: number;
  role?: string;
  search?: string;
  is_active?: boolean;
}

// ========================
// SERVICE PRINCIPAL
// ========================

@Injectable({
  providedIn: 'root'
})
export class UserService {

  // ========================
  // CONSTANTES
  // ========================
  private readonly API_BASE_URL = `${environment.apiUrl}${environment.endpoints.users}`;
  private readonly isBrowser: boolean;

  // ========================
  // STATES OBSERVABLES
  // ========================
  private usersSubject = new BehaviorSubject<User[]>([]);
  private loadingSubject = new BehaviorSubject<boolean>(false);
  private selectedUserSubject = new BehaviorSubject<User | null>(null);
  private userStatsSubject = new BehaviorSubject<UserStats | null>(null);
  private archivedUsersSubject = new BehaviorSubject<User[]>([]);
  private anonymizedUsersSubject = new BehaviorSubject<AnonymizedUser[]>([]);

  // Observables publics
  public users$ = this.usersSubject.asObservable();
  public loading$ = this.loadingSubject.asObservable();
  public selectedUser$ = this.selectedUserSubject.asObservable();
  public userStats$ = this.userStatsSubject.asObservable();
  public archivedUsers$ = this.archivedUsersSubject.asObservable();
  public anonymizedUsers$ = this.anonymizedUsersSubject.asObservable();

  // ========================
  // CONSTRUCTEUR
  // ========================
  constructor(
    private http: HttpClient,
    @Inject(PLATFORM_ID) private platformId: Object
  ) {
    this.isBrowser = isPlatformBrowser(this.platformId);
    
    if (environment.debug) {
      console.log('🔧 UserService initialisé avec:', {
        apiUrl: this.API_BASE_URL,
        environment: environment.production ? 'production' : 'development'
      });
    }
  }

  // ========================
  // MÉTHODES CRUD PRINCIPALES
  // ========================

  getUsers(params: UserListParams = {}): Observable<PaginatedUsersResponse> {
    this.setLoading(true);

    let httpParams = new HttpParams();
    
    if (params.page) httpParams = httpParams.set('page', params.page.toString());
    if (params.per_page) httpParams = httpParams.set('per_page', params.per_page.toString());
    if (params.role) httpParams = httpParams.set('role', params.role);
    if (params.search) httpParams = httpParams.set('search', params.search);
    if (params.is_active !== undefined) httpParams = httpParams.set('is_active', params.is_active.toString());

    if (environment.debug) {
      console.log('📋 Récupération des utilisateurs avec params:', params);
    }

    return this.http.get<PaginatedUsersResponse>(this.API_BASE_URL, {
      headers: this.getAuthHeaders(),
      params: httpParams
    }).pipe(
      tap(response => {
        this.usersSubject.next(response.users.data);
        if (environment.debug) {
          console.log(`📋 ${response.users.data.length} utilisateurs récupérés`);
        }
      }),
      catchError(error => this.handleError('getUsers', error)),
      finalize(() => this.setLoading(false))
    );
  }

  getUserById(id: number): Observable<User> {
    this.setLoading(true);

    if (environment.debug) {
      console.log('👤 Récupération de l\'utilisateur ID:', id);
    }

    return this.http.get<UserResponse>(`${this.API_BASE_URL}/${id}`, {
      headers: this.getAuthHeaders()
    }).pipe(
      map(response => response.user),
      tap(user => {
        this.selectedUserSubject.next(user);
        if (environment.debug) {
          console.log('👤 Utilisateur récupéré:', user.email);
        }
      }),
      catchError(error => this.handleError('getUserById', error)),
      finalize(() => this.setLoading(false))
    );
  }

  updateUser(id: number, userData: UpdateUserRequest): Observable<User> {
    this.setLoading(true);

    const formData = this.prepareFormData(userData);

    if (environment.debug) {
      console.log('✏️ Mise à jour utilisateur ID:', id);
    }

    return this.http.put<UserUpdateResponse>(`${this.API_BASE_URL}/${id}`, formData, {
      headers: this.getMultipartHeaders()
    }).pipe(
      map(response => response.user),
      tap(user => {
        this.updateUserInList(user);
        this.selectedUserSubject.next(user);
        if (environment.debug) {
          console.log('✏️ Utilisateur mis à jour:', user.email);
        }
      }),
      catchError(error => this.handleError('updateUser', error)),
      finalize(() => this.setLoading(false))
    );
  }

  toggleUserStatus(id: number): Observable<User> {
    this.setLoading(true);

    if (environment.debug) {
      console.log('🔄 Changement statut utilisateur ID:', id);
    }

    return this.http.patch<UserUpdateResponse>(`${this.API_BASE_URL}/${id}/toggle-active`, {}, {
      headers: this.getAuthHeaders()
    }).pipe(
      map(response => response.user),
      tap(user => {
        this.updateUserInList(user);
        this.selectedUserSubject.next(user);
        if (environment.debug) {
          console.log('🔄 Statut utilisateur modifié:', user.email, user.is_active ? 'Actif' : 'Inactif');
        }
      }),
      catchError(error => this.handleError('toggleUserStatus', error)),
      finalize(() => this.setLoading(false))
    );
  }

  changeUserRole(id: number, roleData: ChangeRoleRequest): Observable<User> {
    this.setLoading(true);

    if (environment.debug) {
      console.log('👑 Changement rôle utilisateur ID:', id, 'vers:', roleData.role);
    }

    return this.http.patch<UserUpdateResponse>(`${this.API_BASE_URL}/${id}/change-role`, roleData, {
      headers: this.getAuthHeaders()
    }).pipe(
      map(response => response.user),
      tap(user => {
        this.updateUserInList(user);
        this.selectedUserSubject.next(user);
        if (environment.debug) {
          console.log('👑 Rôle utilisateur modifié:', user.email, 'nouveau rôle:', user.role);
        }
      }),
      catchError(error => this.handleError('changeUserRole', error)),
      finalize(() => this.setLoading(false))
    );
  }

  resetUserPassword(id: number, passwordData: ResetPasswordRequest): Observable<PasswordResetResponse> {
    this.setLoading(true);

    if (environment.debug) {
      console.log('🔑 Réinitialisation mot de passe utilisateur ID:', id);
    }

    return this.http.post<PasswordResetResponse>(`${this.API_BASE_URL}/${id}/reset-password`, passwordData, {
      headers: this.getAuthHeaders()
    }).pipe(
      tap(response => {
        if (environment.debug) {
          console.log('🔑 Mot de passe réinitialisé pour utilisateur ID:', id);
        }
      }),
      catchError(error => this.handleError('resetUserPassword', error)),
      finalize(() => this.setLoading(false))
    );
  }
//Archiver un utilisateur
  deleteUser(id: number): Observable<any> {
    this.setLoading(true);

    if (environment.debug) {
      console.log('🗑️ Archivage utilisateur ID:', id);
    }

    return this.http.delete(`${this.API_BASE_URL}/${id}`, {
      headers: this.getAuthHeaders()
    }).pipe(
      tap(response => {
        this.removeUserFromList(id);
        if (environment.debug) {
          console.log('🗑️ Utilisateur archivé ID:', id);
        }
      }),
      catchError(error => this.handleError('deleteUser', error)),
      finalize(() => this.setLoading(false))
    );
  }

  // ✅ NOUVELLE MÉTHODE: Suppression définitive avec raison optionnelle
  forceDeleteUser(id: number, reason?: string): Observable<ForceDeleteResponse> {
    this.setLoading(true);

    if (environment.debug) {
      console.log('🔥 SUPPRESSION DÉFINITIVE utilisateur ID:', id, reason ? `Raison: ${reason}` : '');
    }

    const requestBody = reason ? { reason } : {};

    return this.http.request<ForceDeleteResponse>('delete', `${this.API_BASE_URL}/${id}/force`, {
      headers: this.getAuthHeaders(),
      body: requestBody
    }).pipe(
      tap(response => {
        this.removeUserFromList(id);
        this.removeArchivedUserFromList(id);
        
        const currentSelected = this.selectedUserSubject.value;
        if (currentSelected && currentSelected.id === id) {
          this.selectedUserSubject.next(null);
        }

        if (environment.debug) {
          console.log('🔥 Utilisateur ID', id, response.action === 'anonymized' ? 'anonymisé' : 'supprimé DÉFINITIVEMENT');
        }
      }),
      catchError(error => this.handleError('forceDeleteUser', error)),
      finalize(() => this.setLoading(false))
    );
  }

  // ========================
  // MÉTHODES PROFIL UTILISATEUR
  // ========================

  updateProfile(profileData: UpdateProfileRequest): Observable<User> {
    this.setLoading(true);

    const formData = this.prepareFormData(profileData);

    if (environment.debug) {
      console.log('👤 Mise à jour profil personnel');
    }

    return this.http.put<UserUpdateResponse>(`${this.API_BASE_URL}/profile`, formData, {
      headers: this.getMultipartHeaders()
    }).pipe(
      map(response => response.user),
      tap(user => {
        if (environment.debug) {
          console.log('👤 Profil personnel mis à jour:', user.email);
        }
      }),
      catchError(error => this.handleError('updateProfile', error)),
      finalize(() => this.setLoading(false))
    );
  }

  changePassword(passwordData: ChangePasswordRequest): Observable<any> {
    this.setLoading(true);

    if (environment.debug) {
      console.log('🔐 Changement de mot de passe personnel');
    }

    return this.http.post(`${this.API_BASE_URL}/change-password`, passwordData, {
      headers: this.getAuthHeaders()
    }).pipe(
      tap(response => {
        if (environment.debug) {
          console.log('🔐 Mot de passe personnel modifié');
        }
      }),
      catchError(error => this.handleError('changePassword', error)),
      finalize(() => this.setLoading(false))
    );
  }

  // ========================
  // MÉTHODES UTILISATEURS ARCHIVÉS
  // ========================

  getArchivedUsers(page: number = 1, perPage: number = 15): Observable<ArchivedUsersResponse> {
    this.setLoading(true);

    let httpParams = new HttpParams()
      .set('page', page.toString())
      .set('per_page', perPage.toString());

    if (environment.debug) {
      console.log('📂 Récupération des utilisateurs archivés');
    }

    return this.http.get<ArchivedUsersResponse>(`${this.API_BASE_URL}/archived`, {
      headers: this.getAuthHeaders(),
      params: httpParams
    }).pipe(
      tap(response => {
        this.archivedUsersSubject.next(response.archived_users.data);
        if (environment.debug) {
          console.log(`📂 ${response.archived_users.data.length} utilisateurs archivés récupérés`);
        }
      }),
      catchError(error => this.handleError('getArchivedUsers', error)),
      finalize(() => this.setLoading(false))
    );
  }

  restoreUser(id: number): Observable<User> {
    this.setLoading(true);

    if (environment.debug) {
      console.log('♻️ Restauration utilisateur ID:', id);
    }

    return this.http.post<UserUpdateResponse>(`${this.API_BASE_URL}/${id}/restore`, {}, {
      headers: this.getAuthHeaders()
    }).pipe(
      map(response => response.user),
      tap(user => {
        this.removeArchivedUserFromList(id);
        if (environment.debug) {
          console.log('♻️ Utilisateur restauré:', user.email);
        }
      }),
      catchError(error => this.handleError('restoreUser', error)),
      finalize(() => this.setLoading(false))
    );
  }

  getUserHistory(id: number): Observable<UserHistoryResponse> {
    this.setLoading(true);

    if (environment.debug) {
      console.log('📚 Récupération historique utilisateur ID:', id);
    }

    return this.http.get<UserHistoryResponse>(`${this.API_BASE_URL}/${id}/history`, {
      headers: this.getAuthHeaders()
    }).pipe(
      tap(response => {
        if (environment.debug) {
          console.log('📚 Historique récupéré pour:', response.user.email);
        }
      }),
      catchError(error => this.handleError('getUserHistory', error)),
      finalize(() => this.setLoading(false))
    );
  }

  // ========================
  // ✅ NOUVELLES MÉTHODES: Utilisateurs anonymisés
  // ========================

  /**
   * Récupérer la liste des utilisateurs anonymisés
   */
  getAnonymizedUsers(page: number = 1, perPage: number = 15): Observable<AnonymizedUsersResponse> {
    this.setLoading(true);

    let httpParams = new HttpParams()
      .set('page', page.toString())
      .set('per_page', perPage.toString());

    if (environment.debug) {
      console.log('👻 Récupération des utilisateurs anonymisés');
    }

    return this.http.get<AnonymizedUsersResponse>(`${this.API_BASE_URL}/anonymized`, {
      headers: this.getAuthHeaders(),
      params: httpParams
    }).pipe(
      tap(response => {
        this.anonymizedUsersSubject.next(response.data.data);
        if (environment.debug) {
          console.log(`👻 ${response.data.data.length} utilisateurs anonymisés récupérés`);
        }
      }),
      catchError(error => this.handleError('getAnonymizedUsers', error)),
      finalize(() => this.setLoading(false))
    );
  }

  /**
   * Récupérer les détails d'un utilisateur anonymisé
   */
  getAnonymizedUserDetails(id: number): Observable<AnonymizedUserDetailsResponse> {
    this.setLoading(true);

    if (environment.debug) {
      console.log('👻 Récupération détails utilisateur anonymisé ID:', id);
    }

    return this.http.get<AnonymizedUserDetailsResponse>(`${this.API_BASE_URL}/anonymized/${id}`, {
      headers: this.getAuthHeaders()
    }).pipe(
      tap(response => {
        if (environment.debug) {
          console.log('👻 Détails utilisateur anonymisé récupérés:', response.data.user.id);
        }
      }),
      catchError(error => this.handleError('getAnonymizedUserDetails', error)),
      finalize(() => this.setLoading(false))
    );
  }

  // ========================
  // MÉTHODES UTILITAIRES
  // ========================

  filterUsers(users: User[], filter: UserFilter): User[] {
    return users.filter(user => {
      if (filter.searchTerm) {
        const searchTerm = filter.searchTerm.toLowerCase();
        const fullName = `${user.first_name} ${user.last_name}`.toLowerCase();
        const email = user.email.toLowerCase();
        const phone = user.phone?.toLowerCase() || '';

        if (!fullName.includes(searchTerm) &&
            !email.includes(searchTerm) &&
            !phone.includes(searchTerm)) {
          return false;
        }
      }

      if (filter.status && filter.status !== 'Tous') {
        if (filter.status === 'Actif' && !user.is_active) return false;
        if (filter.status === 'Inactif' && user.is_active) return false;
      }

      if (filter.role && filter.role !== 'Tous' && user.role !== filter.role) {
        return false;
      }

      return true;
    });
  }

  calculateUserStats(users: User[]): UserStats {
    const total = users.length;
    const active = users.filter(u => u.is_active).length;
    const inactive = total - active;
    const suspended = users.filter(u => u.deleted_at).length;
    
    const currentMonth = new Date().getMonth();
    const currentYear = new Date().getFullYear();
    const newThisMonth = users.filter(u => {
      const createdDate = new Date(u.created_at);
      return createdDate.getMonth() === currentMonth && 
             createdDate.getFullYear() === currentYear;
    }).length;

    const stats: UserStats = {
      total,
      active,
      inactive,
      suspended,
      newThisMonth
    };

    this.userStatsSubject.next(stats);
    return stats;
  }

  searchUsers(searchTerm: string, page: number = 1, perPage: number = 20): Observable<PaginatedUsersResponse> {
    return this.getUsers({
      search: searchTerm,
      page,
      per_page: perPage
    });
  }

  getUsersByRole(role: string, page: number = 1, perPage: number = 20): Observable<PaginatedUsersResponse> {
    return this.getUsers({
      role,
      page,
      per_page: perPage
    });
  }

  clearSelectedUser(): void {
    this.selectedUserSubject.next(null);
  }

  refreshUsers(params: UserListParams = {}): Observable<PaginatedUsersResponse> {
    return this.getUsers(params);
  }

  // ========================
  // MÉTHODES PRIVÉES
  // ========================

  private prepareFormData(data: any): FormData {
    const formData = new FormData();
    
    Object.keys(data).forEach(key => {
      const value = data[key];
      if (value !== null && value !== undefined) {
        if (key === 'profile_photo' && value instanceof File) {
          formData.append(key, value);
        } else {
          formData.append(key, value.toString());
        }
      }
    });

    return formData;
  }

  private updateUserInList(updatedUser: User): void {
    const currentUsers = this.usersSubject.value;
    const userIndex = currentUsers.findIndex(u => u.id === updatedUser.id);
    
    if (userIndex !== -1) {
      const newUsers = [...currentUsers];
      newUsers[userIndex] = updatedUser;
      this.usersSubject.next(newUsers);
    }
  }

  private removeUserFromList(userId: number): void {
    const currentUsers = this.usersSubject.value;
    const filteredUsers = currentUsers.filter(u => u.id !== userId);
    this.usersSubject.next(filteredUsers);
  }

  private removeArchivedUserFromList(userId: number): void {
    const currentArchivedUsers = this.archivedUsersSubject.value;
    const filteredUsers = currentArchivedUsers.filter(u => u.id !== userId);
    this.archivedUsersSubject.next(filteredUsers);
  }

  private setLoading(loading: boolean): void {
    this.loadingSubject.next(loading);
  }

  private getAuthHeaders(): HttpHeaders {
    const token = this.getAuthToken();
    let headers = new HttpHeaders({
      'Content-Type': 'application/json',
      'Accept': 'application/json'
    });

    if (token) {
      headers = headers.set('Authorization', `Bearer ${token}`);
    }

    return headers;
  }

  private getMultipartHeaders(): HttpHeaders {
    const token = this.getAuthToken();
    let headers = new HttpHeaders({
      'Accept': 'application/json'
    });

    if (token) {
      headers = headers.set('Authorization', `Bearer ${token}`);
    }

    return headers;
  }

  private getAuthToken(): string | null {
    if (!this.isBrowser || typeof Storage === 'undefined') return null;
    return localStorage.getItem(environment.auth.tokenKey);
  }

  private handleError(operation: string, error: HttpErrorResponse): Observable<never> {
    let errorMessage = 'Une erreur est survenue';

    if (environment.debug) {
      console.error(`🚨 Erreur ${operation}:`, error);
    }

    if (error.error) {
      if (typeof error.error === 'string') {
        errorMessage = error.error;
      } else if (error.error.error) {
        errorMessage = error.error.error;
      } else if (error.error.message) {
        errorMessage = error.error.message;
      } else if (error.error.errors) {
        const validationErrors = error.error.errors;
        const firstError = Object.values(validationErrors)[0] as string[];
        errorMessage = firstError[0];
      }
    }

    return throwError(() => new Error(errorMessage));
  }
}