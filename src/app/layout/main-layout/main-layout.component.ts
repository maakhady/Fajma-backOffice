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
  route: string;
  badge?: number;
  roles?: UserRole[];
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
    RouterLink,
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

  // Navigation avec types améliorés
  private readonly allNavigationItems: NavigationItem[] = [
    { icon: 'dashboard', label: 'Tableau de Bord', route: '/dashboard' },
    { icon: 'people', label: 'Utilisateurs', route: '/users', roles: ['admin'] },
    { icon: 'credit_card', label: 'Cartes Santé', route: '/cards', roles: ['admin'] },
    { icon: 'local_hospital', label: 'Prestataires', route: '/providers', roles: ['admin'] },
    { icon: 'account_balance_wallet', label: 'Transactions', route: '/transactions', roles: ['admin'] },
    // { icon: 'local_hospital', label: 'Prestataires', route: '/providers', roles: ['admin'] },
    { icon: 'assessment', label: 'Rapports', route: '/reports', roles: ['admin'] },
    // { icon: 'settings', label: 'Paramètres', route: '/settings' }
  ];

  navigationItems: NavigationItem[] = [];

  notifications: NotificationItem[] = [
    {
      id: '1',
      icon: 'person_add',
      message: 'Nouveau prestataire en attente de validation',
      time: 'Il y a 5 min',
      type: 'info',
      read: false
    },
    {
      id: '2',
      icon: 'warning',
      message: 'Échec de transaction Wave Money - 25,000 FCFA',
      time: 'Il y a 12 min',
      type: 'warning',
      read: false
    },
    {
      id: '3',
      icon: 'check_circle',
      message: 'Recharge Orange Money réussie - 15,000 FCFA',
      time: 'Il y a 20 min',
      type: 'success',
      read: true
    }
  ];

  constructor(
    private breakpointObserver: BreakpointObserver,
    private router: Router,
    private authService: AuthService
  ) {
    this.initializeResponsiveLayout();
    this.trackCurrentRoute();
  }

  ngOnInit(): void {
    // Vérification immédiate avec redirection si nécessaire
    if (!this.authService.isAuthenticated() || !this.authService.isAdmin()) {
      this.redirectToLogin();
      return;
    }

    // Écouter les changements d'utilisateur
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

  /**
   * Initialise la layout responsive
   */
  private initializeResponsiveLayout(): void {
    this.breakpointObserver.observe(['(max-width: 768px)'])
      .pipe(takeUntil(this.destroy$))
      .subscribe(result => {
        this.isMobile = result.matches;
        this.sidenavOpened = !this.isMobile;
      });
  }

  /**
   * Suit la route actuelle pour la navigation
   */
  private trackCurrentRoute(): void {
    this.router.events.pipe(
      filter(event => event instanceof NavigationEnd),
      takeUntil(this.destroy$)
    ).subscribe((event: NavigationEnd) => {
      this.currentRoute = event.url;
    });
  }

  /**
   * Gère les changements d'utilisateur
   */
  private handleUserChange(user: User | null): void {
    this.currentUser = user;

    // Redirection si l'utilisateur n'est plus admin
    if (user && user.role !== 'admin') {
      console.warn('Utilisateur non-admin détecté:', user.role);
      this.redirectToAccessDenied(user.role, 'role_changed');
      return;
    }

    this.updateNavigationItems();
  }

  /**
   * Redirige vers la page de connexion
   */
  private redirectToLogin(): void {
    this.router.navigate(['/login']);
  }

  /**
   * Redirige vers la page d'accès refusé
   */
  private redirectToAccessDenied(userRole: string, reason: string): void {
    this.router.navigate(['/acces-refuse'], {
      queryParams: { userRole, reason }
    });
  }

  /**
   * Met à jour les éléments de navigation selon le rôle
   */
  private updateNavigationItems(): void {
    if (!this.currentUser) {
      this.navigationItems = [];
      return;
    }

    this.navigationItems = this.allNavigationItems.filter(item => {
      if (!item.roles || item.roles.length === 0) {
        return true; // Accessible à tous
      }
      return item.roles.includes(this.currentUser!.role as UserRole);
    });
  }

  /**
   * Bascule l'état du sidenav
   */
  toggleSidenav(): void {
    if (this.isMobile) {
      this.sidenav.toggle();
    } else {
      this.sidenavOpened = !this.sidenavOpened;
    }
  }

  /**
   * Vérifie si une route est active
   */
  isActiveRoute(route: string): boolean {
    return this.currentRoute === route;
  }

  /**
   * Compte les notifications non lues
   */
  get unreadNotificationCount(): number {
    return this.notifications.filter(n => !n.read).length;
  }

  /**
   * Marque une notification comme lue
   */
  markNotificationAsRead(notificationId: string): void {
    const notification = this.notifications.find(n => n.id === notificationId);
    if (notification) {
      notification.read = true;
    }
  }

  /**
   * Demande confirmation et effectue la déconnexion
   */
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

  /**
   * Effectue la déconnexion
   */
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

  /**
   * Affiche le progrès de déconnexion
   */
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

  /**
   * Affiche le succès de la déconnexion
   */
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

  /**
   * Gère les erreurs de déconnexion
   */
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

  /**
   * Navigue vers le profil utilisateur
   */
  navigateToProfile(): void {
    if (this.currentUser) {
      this.router.navigate(['/profile']);
    }
  }

  /**
   * Retourne le nom d'affichage de l'utilisateur
   */
  get displayName(): string {
    if (!this.currentUser) return 'Utilisateur';

    return this.currentUser.first_name && this.currentUser.last_name
      ? `${this.currentUser.first_name} ${this.currentUser.last_name}`
      : this.currentUser.email;
  }

  /**
   * Retourne le rôle d'affichage de l'utilisateur
   */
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

  /**
   * Vérifie si l'utilisateur a un rôle spécifique
   */
  hasRole(role: UserRole): boolean {
    return this.authService.hasRole(role);
  }

  /**
   * Vérifie si l'utilisateur est admin
   */
  isAdmin(): boolean {
    return this.authService.isAdmin();
  }
}
