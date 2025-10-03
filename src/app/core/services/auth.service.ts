// src/app/core/services/auth.service.ts

import { Injectable, Inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { BehaviorSubject, Observable, throwError, of } from 'rxjs';
import { Router } from '@angular/router';
import { catchError, map, tap } from 'rxjs/operators';
import { User } from '../models/user';
import { environment } from '../../../environments/environment';

export interface LoginCredentials {
  email: string;
  password: string;
  rememberMe?: boolean;
}

export interface RegisterData {
  first_name: string;
  last_name: string;
  email: string;
  phone?: string;
  password: string;
  password_confirmation: string;
  role?: string;
  profile_photo?: File;
}

export interface AuthResponse {
  message: string;
  user: User;
  token: string;
  token_type: string;
  expires_in: number;
}

export interface AuthState {
  isAuthenticated: boolean;
  user: User | null;
  token: string | null;
  loading: boolean;
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {

  // ========================
  // CONSTANTES
  // ========================
  private readonly API_BASE_URL = `${environment.apiUrl}${environment.endpoints.auth}`;
  private readonly STORAGE_KEYS = {
    AUTH_TOKEN: environment.auth.tokenKey,
    USER_DATA: 'fajma_user_data',
    REMEMBER_ME: 'fajma_remember_me',
    ADMIN_EMAIL: 'fajma_admin_email',
    USER_ROLE: 'fajma_user_role',
    USER_EMAIL: 'fajma_user_email',
    LOGIN_TIME: 'fajma_login_time',
    REFRESH_TOKEN: environment.auth.refreshTokenKey,
    TOKEN_EXPIRY: environment.auth.tokenExpiryKey
  };

  private readonly isBrowser: boolean;

  // ========================
  // STATES OBSERVABLES
  // ========================
  private authStateSubject = new BehaviorSubject<AuthState>({
    isAuthenticated: false,
    user: null,
    token: null,
    loading: false
  });

  public authState$ = this.authStateSubject.asObservable();
  public isAuthenticated$ = this.authState$.pipe(map(state => state.isAuthenticated));
  public currentUser$ = this.authState$.pipe(map(state => state.user));
  public isLoading$ = this.authState$.pipe(map(state => state.loading));

  // ========================
  // CONSTRUCTEUR
  // ========================
  constructor(
    private http: HttpClient,
    private router: Router,
    @Inject(PLATFORM_ID) private platformId: Object
  ) {
    this.isBrowser = isPlatformBrowser(this.platformId);
    this.initializeAuthState();
    
    if (environment.debug) {
      console.log('🔧 AuthService initialisé avec:', {
        apiUrl: this.API_BASE_URL,
        environment: environment.production ? 'production' : 'development'
      });
    }
  }

  // ========================
  // MÉTHODES D'INITIALISATION
  // ========================

  /**
   * Initialise l'état d'authentification au démarrage
   */
  private initializeAuthState(): void {
    if (!this.isBrowser) return;

    const token = this.getStorageItem(this.STORAGE_KEYS.AUTH_TOKEN);
    const userData = this.getStorageItem(this.STORAGE_KEYS.USER_DATA);

    if (token && userData) {
      try {
        const user = JSON.parse(userData);
        this.updateAuthState({
          isAuthenticated: true,
          user,
          token,
          loading: false
        });

        // Vérifier la validité du token avec le serveur
        // this.verifyToken().subscribe({
        //   error: () => this.logout()
        // });

        if (environment.debug) {
          console.log('🔄 État d\'authentification restauré pour:', user.email);
        }
      } catch (error) {
        if (environment.debug) {
          console.error('❌ Erreur lors de la restauration de l\'état:', error);
        }
        this.logout();
      }
    }
  }

  // ========================
  // MÉTHODES DE STOCKAGE SÉCURISÉES
  // ========================

  private getStorageItem(key: string): string | null {
    if (!this.isBrowser || typeof Storage === 'undefined') return null;
    return localStorage.getItem(key);
  }

  private setStorageItem(key: string, value: string): void {
    if (!this.isBrowser || typeof Storage === 'undefined') return;
    localStorage.setItem(key, value);
  }

  private removeStorageItem(key: string): void {
    if (!this.isBrowser || typeof Storage === 'undefined') return;
    localStorage.removeItem(key);
  }

  private clearAllStorage(): void {
    if (!this.isBrowser || typeof Storage === 'undefined') return;
    Object.values(this.STORAGE_KEYS).forEach(key => {
      localStorage.removeItem(key);
    });
  }

  // ========================
  // MÉTHODES D'AUTHENTIFICATION
  // ========================

  /**
   * Connexion avec email et mot de passe
   */
  login(credentials: LoginCredentials): Observable<AuthResponse> {
    this.setLoading(true);

    if (environment.debug) {
      console.log('🔐 Tentative de connexion pour:', credentials.email);
    }

    return this.http.post<AuthResponse>(`${this.API_BASE_URL}${environment.auth.loginUrl}`, {
      email: credentials.email,
      password: credentials.password
    }, {
      headers: this.getHeaders()
    }).pipe(
      tap(response => {
        this.handleAuthSuccess(response, credentials.rememberMe);
      }),
      catchError(error => {
        this.setLoading(false);
        return throwError(() => this.handleAuthError(error));
      })
    );
  }

  /**
   * Inscription d'un nouvel utilisateur
   */
  register(userData: RegisterData): Observable<AuthResponse> {
    this.setLoading(true);

    if (environment.debug) {
      console.log('📝 Tentative d\'inscription pour:', userData.email);
    }

    const formData = new FormData();
    Object.keys(userData).forEach(key => {
      const value = (userData as any)[key];
      if (value !== null && value !== undefined) {
        if (key === 'profile_photo' && value instanceof File) {
          formData.append(key, value);
        } else {
          formData.append(key, value.toString());
        }
      }
    });

    return this.http.post<AuthResponse>(`${this.API_BASE_URL}/register`, formData)
      .pipe(
        tap(response => {
          this.handleAuthSuccess(response);
        }),
        catchError(error => {
          this.setLoading(false);
          return throwError(() => this.handleAuthError(error));
        })
      );
  }

  /**
   * Déconnexion
   */
  logout(): Observable<any> {
    const token = this.getCurrentToken();

    if (token) {
      return this.http.post(`${this.API_BASE_URL}${environment.auth.logoutUrl}`, {}, {
        headers: this.getAuthHeaders()
      }).pipe(
        tap(() => this.handleLogout()),
        catchError(() => {
          this.handleLogout();
          return of(null);
        })
      );
    } else {
      this.handleLogout();
      return of(null);
    }
  }

  /**
   * Rafraîchissement du token
   */
  refreshToken(): Observable<any> {
    const token = this.getCurrentToken();
    if (!token) {
      return throwError(() => new Error('Aucun token à rafraîchir'));
    }

    if (environment.debug) {
      console.log('🔄 Rafraîchissement du token...');
    }

    return this.http.post(`${this.API_BASE_URL}${environment.auth.refreshUrl}`, {}, {
      headers: this.getAuthHeaders()
    }).pipe(
      tap((response: any) => {
        if (response.token) {
          this.setStorageItem(this.STORAGE_KEYS.AUTH_TOKEN, response.token);
          
          // Mettre à jour l'expiration si fournie
          if (response.expires_in) {
            const expiryTime = new Date(Date.now() + response.expires_in * 1000);
            this.setStorageItem(this.STORAGE_KEYS.TOKEN_EXPIRY, expiryTime.toISOString());
          }

          this.updateAuthState({
            ...this.authStateSubject.value,
            token: response.token
          });

          if (environment.debug) {
            console.log('✅ Token rafraîchi avec succès');
          }
        }
      }),
      catchError(error => {
        if (environment.debug) {
          console.error('❌ Erreur lors du rafraîchissement:', error);
        }
        this.logout();
        return throwError(() => error);
      })
    );
  }

  /**
   * Récupérer les informations de l'utilisateur actuel
   */
  getCurrentUser(): Observable<User> {
    return this.http.get<{user: User}>(`${this.API_BASE_URL}/me`, {
      headers: this.getAuthHeaders()
    }).pipe(
      map(response => response.user),
      tap(user => {
        this.setStorageItem(this.STORAGE_KEYS.USER_DATA, JSON.stringify(user));
        this.updateAuthState({
          ...this.authStateSubject.value,
          user
        });

        if (environment.debug) {
          console.log('👤 Données utilisateur mises à jour:', user.email);
        }
      }),
      catchError(error => {
        if (error.status === 401) {
          this.logout();
        }
        return throwError(() => error);
      })
    );
  }

  /**
   * Vérifier la validité du token
   */
  verifyToken(): Observable<boolean> {
    const token = this.getCurrentToken();
    if (!token) {
      return of(false);
    }

    return this.http.get(`${this.API_BASE_URL}/me`, {
      headers: this.getAuthHeaders()
    }).pipe(
      map(() => true),
      catchError(() => of(false))
    );
  }

  // ========================
  // MÉTHODES UTILITAIRES
  // ========================

  /**
   * Obtenir le token actuel
   */
  getCurrentToken(): string | null {
    return this.authStateSubject.value.token || this.getStorageItem(this.STORAGE_KEYS.AUTH_TOKEN);
  }

  /**
   * Obtenir l'utilisateur actuel
   */
  getCurrentUserSync(): User | null {
    return this.authStateSubject.value.user;
  }

  /**
   * Vérifier si l'utilisateur est authentifié
   */
  isAuthenticated(): boolean {
    return this.authStateSubject.value.isAuthenticated;
  }

  /**
   * Vérifier si l'utilisateur a un rôle spécifique
   */
  hasRole(role: string): boolean {
    const user = this.getCurrentUserSync();
    return user?.role === role;
  }

  /**
   * Vérifier si l'utilisateur est admin
   */
  isAdmin(): boolean {
    return this.hasRole('admin');
  }

  /**
   * Vérifier si le token va expirer bientôt
   */
  isTokenExpiringSoon(): boolean {
    const expiryTime = this.getStorageItem(this.STORAGE_KEYS.TOKEN_EXPIRY);
    if (!expiryTime) return false;

    const expiry = new Date(expiryTime);
    const now = new Date();
    const timeDiff = expiry.getTime() - now.getTime();
    const minutesLeft = timeDiff / (1000 * 60);

    return minutesLeft < 10; // Expire dans moins de 10 minutes
  }

  /**
   * Obtenir des informations sur la session
   */
  getSessionInfo() {
    return {
      loginTime: this.getStorageItem(this.STORAGE_KEYS.LOGIN_TIME),
      tokenExpiry: this.getStorageItem(this.STORAGE_KEYS.TOKEN_EXPIRY),
      isExpiringSoon: this.isTokenExpiringSoon(),
      environment: environment.production ? 'production' : 'development',
      apiUrl: this.API_BASE_URL
    };
  }

  // ========================
  // MÉTHODES PRIVÉES
  // ========================

  /**
   * Gérer une authentification réussie
   */
  private handleAuthSuccess(response: AuthResponse, rememberMe?: boolean): void {
    // Stocker le token et les données utilisateur
    this.setStorageItem(this.STORAGE_KEYS.AUTH_TOKEN, response.token);
    this.setStorageItem(this.STORAGE_KEYS.USER_DATA, JSON.stringify(response.user));
    this.setStorageItem(this.STORAGE_KEYS.USER_ROLE, response.user.role);
    this.setStorageItem(this.STORAGE_KEYS.USER_EMAIL, response.user.email);
    this.setStorageItem(this.STORAGE_KEYS.LOGIN_TIME, new Date().toISOString());

    // Calculer et stocker l'expiration du token
    if (response.expires_in) {
      const expiryTime = new Date(Date.now() + response.expires_in * 1000);
      this.setStorageItem(this.STORAGE_KEYS.TOKEN_EXPIRY, expiryTime.toISOString());
    }

    // Gérer "Se souvenir de moi"
    if (rememberMe) {
      this.setStorageItem(this.STORAGE_KEYS.REMEMBER_ME, 'true');
      this.setStorageItem(this.STORAGE_KEYS.ADMIN_EMAIL, response.user.email);
    } else {
      this.removeStorageItem(this.STORAGE_KEYS.REMEMBER_ME);
      this.removeStorageItem(this.STORAGE_KEYS.ADMIN_EMAIL);
    }

    // Mettre à jour l'état
    this.updateAuthState({
      isAuthenticated: true,
      user: response.user,
      token: response.token,
      loading: false
    });

    // Log en mode debug
    if (environment.debug) {
      console.log('🔐 Authentification réussie pour:', response.user.email);
      console.log('🎭 Rôle utilisateur:', response.user.role);
      console.log('⏰ Token expire le:', new Date(Date.now() + response.expires_in * 1000));
    }
  }

  /**
   * Gérer les erreurs d'authentification
   */
  private handleAuthError(error: any): string {
    let errorMessage = 'Une erreur est survenue lors de l\'authentification.';

    if (environment.debug) {
      console.error('🚨 Erreur d\'authentification:', error);
    }

    if (error.error) {
      if (typeof error.error === 'string') {
        errorMessage = error.error;
      } else if (error.error.error) {
        errorMessage = error.error.error;
      } else if (error.error.message) {
        errorMessage = error.error.message;
      } else if (error.error.errors) {
        // Gestion des erreurs de validation Laravel
        const validationErrors = error.error.errors;
        const firstError = Object.values(validationErrors)[0] as string[];
        errorMessage = firstError[0];
      }
    }

    return errorMessage;
  }

  /**
   * Gérer la déconnexion
   */
  private handleLogout(): void {
    if (environment.debug) {
      console.log('🚪 Déconnexion utilisateur');
    }
    
    this.clearAllStorage();
    this.updateAuthState({
      isAuthenticated: false,
      user: null,
      token: null,
      loading: false
    });
    this.router.navigate(['/login']);
  }

  /**
   * Mettre à jour l'état d'authentification
   */
  private updateAuthState(newState: Partial<AuthState>): void {
    const currentState = this.authStateSubject.value;
    this.authStateSubject.next({ ...currentState, ...newState });
  }

  /**
   * Définir l'état de chargement
   */
  private setLoading(loading: boolean): void {
    this.updateAuthState({ loading });
  }

  /**
   * Obtenir les headers HTTP de base
   */
  private getHeaders(): HttpHeaders {
    return new HttpHeaders({
      ...environment.api.headers
    });
  }

  /**
   * Obtenir les headers HTTP avec authentification
   */
  private getAuthHeaders(): HttpHeaders {
    const token = this.getCurrentToken();
    let headers = this.getHeaders();

    if (token) {
      headers = headers.set('Authorization', `Bearer ${token}`);
    }

    return headers;
  }

  // ========================
  // MÉTHODES UTILITAIRES POUR COMPOSANT
  // ========================

  /**
   * Charger les préférences "Se souvenir de moi"
   */
  loadRememberMePreferences(): { rememberMe: boolean; savedEmail: string | null } {
    const rememberMe = this.getStorageItem(this.STORAGE_KEYS.REMEMBER_ME) === 'true';
    const savedEmail = this.getStorageItem(this.STORAGE_KEYS.ADMIN_EMAIL);

    return { rememberMe, savedEmail };
  }

  /**
   * Sauvegarder les préférences "Se souvenir de moi"
   */
  saveRememberMePreferences(rememberMe: boolean, email: string): void {
    if (rememberMe) {
      this.setStorageItem(this.STORAGE_KEYS.REMEMBER_ME, 'true');
      this.setStorageItem(this.STORAGE_KEYS.ADMIN_EMAIL, email);
    } else {
      this.removeStorageItem(this.STORAGE_KEYS.REMEMBER_ME);
      this.removeStorageItem(this.STORAGE_KEYS.ADMIN_EMAIL);
    }
  }
}