import { Injectable } from '@angular/core';
import {
  HttpRequest, HttpHandler, HttpEvent, HttpInterceptor, HttpErrorResponse
} from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError, switchMap } from 'rxjs/operators';
import { AuthService } from '../services/auth.service'; // <-- chemin unique & cohérent

@Injectable()
export class AuthInterceptor implements HttpInterceptor {

  constructor(private auth: AuthService) {} // ✅ injection correcte par type

  private isAuthRequest(req: HttpRequest<any>): boolean {
    const url = req.url;
    return url.includes('/auth/login') || url.includes('/auth/refresh') || url.includes('/auth/register');
  }

  private withAuth(req: HttpRequest<any>): HttpRequest<any> {
    const token = this.auth.getCurrentToken?.();
    return token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;
  }

  intercept(req: HttpRequest<any>, next: HttpHandler): Observable<HttpEvent<any>> {
    if (this.isAuthRequest(req)) {
      return next.handle(req);
    }

    const authReq = this.withAuth(req);

    return next.handle(authReq).pipe(
      catchError((error: HttpErrorResponse) => {
        if (error?.status === 401) {
          return this.auth.refreshToken().pipe(
            switchMap(() => next.handle(this.withAuth(req))),
            catchError((e) => throwError(() => e))
          );
        }
        return throwError(() => error);
      })
    );
  }
}
