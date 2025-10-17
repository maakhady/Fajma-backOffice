// src/app/layout/main-layout/main-layout.component.ts
import { Component, ViewChild, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterOutlet, Router, NavigationEnd, RouterLink, RouterLinkActive } from '@angular/router';
import { MatSidenavModule, MatSidenav } from '@angular/material/sidenav';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatListModule } from '@angular/material/list';
import { MatMenuModule } from '@angular/material/menu';
import { MatBadgeModule } from '@angular/material/badge';
import { MatTooltipModule } from '@angular/material/tooltip';
import { BreakpointObserver } from '@angular/cdk/layout';
import { filter, takeUntil, Subject } from 'rxjs';

import { AuthService } from '../../core/services/auth.service';
import { User } from '../../core/models/user';
import Swal from 'sweetalert2';

// Types pour une meilleure sécurité de typage
type UserRole = 'admin' | 'medecin' | 'patient' | 'prestataire';

interface NavigationItem {
  icon: string;
  label: string;
  route?: string;
  badge?: number;
  roles?: UserRole[];
  children?: NavigationItem[];
  expanded?: boolean;
}

interface NotificationItem {
  id: string;
  icon: string;
  message: string;
  time: string;
  type: 'info' | 'warning' | 'success' | 'error';
  read: boolean;
}

@Component({
  selector: 'app-main-layout',
  standalone: true,
  imports: [
    CommonModule,
    RouterOutlet,
    // RouterLink,
    MatSidenavModule,
    MatToolbarModule,
    MatIconModule,
    MatButtonModule,
    MatListModule,
    MatMenuModule,
    MatBadgeModule,
    MatTooltipModule
  ],
  templateUrl: './main-layout.component.html',
  styleUrls: ['./main-layout.component.css']
})
export class MainLayoutComponent implements OnInit, OnDestroy {
  @ViewChild('sidenav') sidenav!: MatSidenav;

  private destroy$ = new Subject<void>();

  currentUser: User | null = null;
  isMobile = false;
  sidenavOpened = true;
  currentRoute = '/dashboard';
  isLoggingOut = false;

  // Navigation avec types améliorés et sous-menus
  private readonly allNavigationItems: NavigationItem[] = [
    { icon: 'dashboard', label: 'Tableau de Bord', route: '/dashboard' },
    { icon: 'people', label: 'Utilisateurs', route: '/users', roles: ['admin'] },
    { icon: 'credit_card', label: 'Cartes Santé', route: '/cards', roles: ['admin'] },
    { icon: 'local_hospital', label: 'Prestataires', route: '/providers', roles: ['admin'] },
    {
      icon: 'payments',
      label: 'Paiements',
      roles: ['admin'],
      expanded: false,
      children: [
        { icon: 'payment', label: 'Moyens de Paiement', route: '/payments', roles: ['admin'] },
        { icon: 'wallet', label: 'Types de Paiement', route: '/payment-type', roles: ['admin'] }
      ]
    },
    { icon: 'account_balance_wallet', label: 'Transactions', route: '/transactions', roles: ['admin'] },
    { icon: 'assessment', label: 'Rapports', route: '/reports', roles: ['admin'] }
  ];

  navigationItems: NavigationItem[] = [];

  constructor(
    private breakpointObserver: BreakpointObserver,
    private router: Router,
    private authService: AuthService
  ) {
    this.initializeResponsiveLayout();
    this.trackCurrentRoute();
  }

  ngOnInit(): void {
    if (!this.authService.isAuthenticated() || !this.authService.isAdmin()) {
      this.redirectToLogin();
      return;
    }

    this.authService.currentUser$
      .pipe(takeUntil(this.destroy$))
      .subscribe(user => {
        this.handleUserChange(user);
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private initializeResponsiveLayout(): void {
    this.breakpointObserver.observe(['(max-width: 768px)'])
      .pipe(takeUntil(this.destroy$))
      .subscribe(result => {
        this.isMobile = result.matches;
        this.sidenavOpened = !this.isMobile;
      });
  }

  private trackCurrentRoute(): void {
    this.router.events.pipe(
      filter(event => event instanceof NavigationEnd),
      takeUntil(this.destroy$)
    ).subscribe((event: NavigationEnd) => {
      this.currentRoute = event.url;
      this.updateExpandedState();
    });
  }

  private handleUserChange(user: User | null): void {
    this.currentUser = user;

    if (user && user.role !== 'admin') {
      console.warn('Utilisateur non-admin détecté:', user.role);
      this.redirectToAccessDenied(user.role, 'role_changed');
      return;
    }

    this.updateNavigationItems();
  }

  private redirectToLogin(): void {
    this.router.navigate(['/login']);
  }

  private redirectToAccessDenied(userRole: string, reason: string): void {
    this.router.navigate(['/acces-refuse'], {
      queryParams: { userRole, reason }
    });
  }

  private updateNavigationItems(): void {
    if (!this.currentUser) {
      this.navigationItems = [];
      return;
    }

    this.navigationItems = this.allNavigationItems.filter(item => {
      if (!item.roles || item.roles.length === 0) {
        return true;
      }
      return item.roles.includes(this.currentUser!.role as UserRole);
    });

    this.updateExpandedState();
  }

  /**
   * Met à jour l'état d'expansion basé sur la route actuelle
   */
  private updateExpandedState(): void {
    this.navigationItems.forEach(item => {
      if (item.children) {
        item.expanded = item.children.some(child => 
          child.route && this.currentRoute.startsWith(child.route)
        );
      }
    });
  }

  /**
   * Bascule l'expansion d'un élément parent
   */
  toggleNavItem(item: NavigationItem): void {
    if (item.children && item.children.length > 0) {
      item.expanded = !item.expanded;
    } else if (item.route) {
      this.router.navigate([item.route]);
      if (this.isMobile) {
        this.sidenav.close();
      }
    }
  }

  /**
   * Navigue vers une route enfant
   */
  navigateToChild(child: NavigationItem): void {
    if (child.route) {
      this.router.navigate([child.route]);
      if (this.isMobile) {
        this.sidenav.close();
      }
    }
  }

  toggleSidenav(): void {
    if (this.isMobile) {
      this.sidenav.toggle();
    } else {
      this.sidenavOpened = !this.sidenavOpened;
    }
  }

  isActiveRoute(route: string): boolean {
    return this.currentRoute === route;
  }

  /**
   * Vérifie si un élément parent contient la route active
   */
  isParentActive(item: NavigationItem): boolean {
    if (item.children) {
      return item.children.some(child => 
        child.route && this.currentRoute.startsWith(child.route)
      );
    }
    return false;
  }

  logout(): void {
    if (this.isLoggingOut) return;

    Swal.fire({
      title: 'Déconnexion',
      text: 'Êtes-vous sûr de vouloir vous déconnecter ?',
      icon: 'question',
      showCancelButton: true,
      confirmButtonColor: '#4CAF50',
      cancelButtonColor: '#f44336',
      confirmButtonText: 'Oui, déconnecter',
      cancelButtonText: 'Annuler',
      backdrop: true,
      allowOutsideClick: false
    }).then((result) => {
      if (result.isConfirmed) {
        this.performLogout();
      }
    });
  }

  private performLogout(): void {
    this.isLoggingOut = true;
    this.showLogoutProgress();

    this.authService.logout()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: () => this.showLogoutSuccess(),
        error: (error) => this.handleLogoutError(error),
        complete: () => {
          this.isLoggingOut = false;
        }
      });
  }

  private showLogoutProgress(): void {
    Swal.fire({
      title: 'Déconnexion en cours...',
      text: 'Veuillez patienter',
      icon: 'info',
      allowOutsideClick: false,
      allowEscapeKey: false,
      showConfirmButton: false,
      didOpen: () => {
        Swal.showLoading();
      }
    });
  }

  private showLogoutSuccess(): void {
    Swal.fire({
      title: 'Déconnexion réussie !',
      text: 'À bientôt sur FAJMA Wallet',
      icon: 'success',
      timer: 1500,
      timerProgressBar: true,
      showConfirmButton: false,
      allowOutsideClick: false,
      willClose: () => {
        console.log('Déconnexion réussie - Redirection automatique');
      }
    });
  }

  private handleLogoutError(error: any): void {
    const errorMessage = error?.message || 'Erreur inconnue';
    console.error('Erreur lors de la déconnexion:', errorMessage, error);

    Swal.fire({
      title: 'Erreur de déconnexion',
      text: 'Déconnexion locale effectuée',
      icon: 'warning',
      timer: 1500,
      timerProgressBar: true,
      showConfirmButton: false,
      allowOutsideClick: false,
      willClose: () => {
        this.router.navigate(['/login']);
      }
    });
  }

  navigateToProfile(): void {
    if (this.currentUser) {
      this.router.navigate(['/profile']);
    }
  }

  get displayName(): string {
    if (!this.currentUser) return 'Utilisateur';

    return this.currentUser.first_name && this.currentUser.last_name
      ? `${this.currentUser.first_name} ${this.currentUser.last_name}`
      : this.currentUser.email;
  }

  get displayRole(): string {
    if (!this.currentUser) return '';

    const roleLabels: Record<UserRole, string> = {
      'admin': 'Administrateur',
      'medecin': 'Médecin',
      'patient': 'Patient',
      'prestataire': 'Prestataire'
    };

    return roleLabels[this.currentUser.role as UserRole] || this.currentUser.role;
  }

  hasRole(role: UserRole): boolean {
    return this.authService.hasRole(role);
  }

  isAdmin(): boolean {
    return this.authService.isAdmin();
  }
}