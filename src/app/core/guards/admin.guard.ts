// src/app/core/guards/admin.guard.ts

import { Injectable } from '@angular/core';
import { CanActivate, ActivatedRouteSnapshot, RouterStateSnapshot, Router } from '@angular/router';
import { Observable, map, take } from 'rxjs';
import { AuthService } from '../services/auth.service';

@Injectable({
  providedIn: 'root'
})
export class AdminGuard implements CanActivate {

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
        // ⚠️ DOUBLE VÉRIFICATION: S'assurer que c'est un admin connecté
        if (!user || !this.authService.isAuthenticated() || user.role !== 'admin') {
          this.router.navigate(['/acces-refuse'], {
            queryParams: { 
              returnUrl: state.url,
              path: state.url,
              userRole: user?.role || 'none',
              reason: 'admin_required'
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