// src/app/core/interceptors/auth.interceptor.ts

import { Injectable } from '@angular/core';
import {
  HttpRequest, HttpHandler, HttpEvent, HttpInterceptor, HttpErrorResponse
} from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError, switchMap } from 'rxjs/operators';
import { AuthService } from '../services/auth.service';

@Injectable()
export class AuthInterceptor implements HttpInterceptor {

  constructor(private authService: AuthService) {}

  private isAuthRequest(req: HttpRequest<any>): boolean {
    const url = req.url.toLowerCase();
    return url.includes('/auth/login') || 
           url.includes('/auth/refresh') || 
           url.includes('/auth/register') ||
           url.includes('/login') ||
           url.includes('/register');
  }

  private withAuth(req: HttpRequest<any>): HttpRequest<any> {
    const token = this.authService.getCurrentToken(); // ← Enlevez le ?. ici
    
    if (!token) {
      console.warn('⚠️ Aucun token disponible pour la requête:', req.url);
      return req;
    }

    return req.clone({ 
      setHeaders: { 
        'Authorization': `Bearer ${token}`,
        'Accept': 'application/json',
        'Content-Type': 'application/json'
      } 
    });
  }

  intercept(req: HttpRequest<any>, next: HttpHandler): Observable<HttpEvent<any>> {
    // Ne pas ajouter le token aux requêtes d'authentification
    if (this.isAuthRequest(req)) {
      return next.handle(req);
    }

    // Ajouter le token aux autres requêtes
    const authReq = this.withAuth(req);

    return next.handle(authReq).pipe(
      catchError((error: HttpErrorResponse) => {
        // Si 401, essayer de rafraîchir le token
        if (error.status === 401 && !this.isAuthRequest(req)) {
          return this.authService.refreshToken().pipe(
            switchMap(() => {
              // Réessayer la requête avec le nouveau token
              const newAuthReq = this.withAuth(req);
              return next.handle(newAuthReq);
            }),
            catchError((refreshError) => {
              // Si le refresh échoue, déconnecter l'utilisateur
              console.error('❌ Échec du refresh token, déconnexion...');
              this.authService.logout();
              return throwError(() => refreshError);
            })
          );
        }
        
        return throwError(() => error);
      })
    );
  }
}