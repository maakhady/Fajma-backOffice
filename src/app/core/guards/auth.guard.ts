// src/app/core/guards/auth.guard.ts

import { Injectable } from '@angular/core';
import { CanActivate, ActivatedRouteSnapshot, RouterStateSnapshot, Router } from '@angular/router';
import { Observable, map, take } from 'rxjs';
import { AuthService } from '../services/auth.service';

@Injectable({
  providedIn: 'root'
})
export class AuthGuard implements CanActivate {

  constructor(
    private authService: AuthService,
    private router: Router
  ) {}

  canActivate(
    route: ActivatedRouteSnapshot,
    state: RouterStateSnapshot
  ): Observable<boolean> | Promise<boolean> | boolean {
    
    return this.authService.currentUser$.pipe(
      take(1),
      map(user => {
        // ⚠️ RESTRICTION: Vérifier si l'utilisateur est connecté
        if (!user || !this.authService.isAuthenticated()) {
          this.router.navigate(['/login'], {
            queryParams: { returnUrl: state.url }
          });
          return false;
        }

        // ⚠️ RESTRICTION ADMIN: Seuls les admins peuvent accéder aux routes protégées
        if (user.role !== 'admin') {
          this.router.navigate(['/acces-refuse'], {
            queryParams: { 
              returnUrl: state.url,
              path: state.url,
              userRole: user.role 
            }
          });
          return false;
        }

        // ✅ Accès autorisé pour les admins
        return true;
      })
    );
  }
}