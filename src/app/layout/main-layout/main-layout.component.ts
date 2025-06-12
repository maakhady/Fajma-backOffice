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

// ⚠️ AJOUT: Importation du service d'authentification
import { AuthService } from '../../core/services/auth.service';
import { User } from '../../core/models/user';

// ⚠️ AJOUT: SweetAlert2
import Swal from 'sweetalert2';

interface NavigationItem {
  icon: string;
  label: string;
  route: string;
  badge?: number;
  roles?: string[]; // ⚠️ AJOUT: Restriction par rôle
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

  // ⚠️ CHANGEMENT: Gestion du cycle de vie
  private destroy$ = new Subject<void>();

  // ⚠️ CHANGEMENT: Utilisateur réel depuis AuthService
  currentUser: User | null = null;

  isMobile = false;
  sidenavOpened = true;
  currentRoute = '/dashboard';
  isLoggingOut = false; // ⚠️ AJOUT: État de déconnexion

  // ⚠️ AJOUT: Navigation avec restriction par rôle
  allNavigationItems: NavigationItem[] = [
    { icon: 'dashboard', label: 'Tableau de Bord', route: '/dashboard' },
    { icon: 'people', label: 'Utilisateurs', route: '/users', badge: 5, roles: ['admin'] },
    { icon: 'credit_card', label: 'Cartes Santé', route: '/cards', roles: ['admin'] },
    { icon: 'account_balance_wallet', label: 'Transactions', route: '/transactions', badge: 12, roles: ['admin'] },
    { icon: 'local_hospital', label: 'Prestataires', route: '/providers', badge: 3, roles: ['admin'] },
    { icon: 'assessment', label: 'Rapports', route: '/reports', roles: ['admin'] },
    { icon: 'settings', label: 'Paramètres', route: '/settings' }
  ];

  // ⚠️ AJOUT: Navigation filtrée selon le rôle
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
    private authService: AuthService // ⚠️ AJOUT: Injection du service
  ) {
    // Détecter mobile
    this.breakpointObserver.observe(['(max-width: 768px)'])
      .pipe(takeUntil(this.destroy$))
      .subscribe(result => {
        this.isMobile = result.matches;
        this.sidenavOpened = !this.isMobile;
      });

    // Suivre la route actuelle
    this.router.events.pipe(
      filter(event => event instanceof NavigationEnd),
      takeUntil(this.destroy$)
    ).subscribe((event: NavigationEnd) => {
      this.currentRoute = event.url;
    });
  }

  ngOnInit(): void {
    // ⚠️ VÉRIFICATION STRICTE: Double contrôle admin au chargement
    this.authService.currentUser$
      .pipe(takeUntil(this.destroy$))
      .subscribe(user => {
        this.currentUser = user;
        
        // ⚠️ Si l'utilisateur n'est pas admin, rediriger immédiatement
        if (user && user.role !== 'admin') {
          console.warn('Utilisateur non-admin détecté dans MainLayout:', user.role);
          this.router.navigate(['/acces-refuse'], {
            queryParams: { 
              userRole: user.role,
              reason: 'admin_only_platform'
            }
          });
          return;
        }
        
        this.updateNavigationItems();
      });

    // ⚠️ SÉCURITÉ: Vérifier l'authentification et le rôle
    if (!this.authService.isAuthenticated()) {
      this.router.navigate(['/login']);
      return;
    }

    // Vérification supplémentaire du rôle admin
    const currentUser = this.authService.getCurrentUserSync();
    if (currentUser && currentUser.role !== 'admin') {
      this.router.navigate(['/acces-refuse'], {
        queryParams: { 
          userRole: currentUser.role,
          reason: 'admin_required_sync'
        }
      });
    }
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  // ⚠️ AJOUT: Filtrer la navigation selon le rôle
  private updateNavigationItems(): void {
    if (!this.currentUser) return;

    this.navigationItems = this.allNavigationItems.filter(item => {
      if (!item.roles || item.roles.length === 0) {
        return true; // Accessible à tous
      }
      return item.roles.includes(this.currentUser!.role);
    });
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

  get unreadNotificationCount(): number {
    return this.notifications.filter(n => !n.read).length;
  }

  markNotificationAsRead(notificationId: string): void {
    const notification = this.notifications.find(n => n.id === notificationId);
    if (notification) {
      notification.read = true;
    }
  }

  // ⚠️ CHANGEMENT MAJEUR: Logout avec AuthService et SweetAlert
  logout(): void {
    if (this.isLoggingOut) return; // Empêcher les clics multiples

    // Afficher SweetAlert de confirmation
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

  // ⚠️ AJOUT: Méthode pour effectuer la déconnexion
  private performLogout(): void {
    this.isLoggingOut = true;

    // Afficher notification de déconnexion en cours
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

    this.authService.logout()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: () => {
          // Afficher notification de succès qui disparaît après 3 secondes
          Swal.fire({
            title: 'Déconnexion réussie !',
            text: 'À bientôt sur FAJMA Wallet',
            icon: 'success',
            timer: 1500,
            timerProgressBar: true,
            showConfirmButton: false,
            allowOutsideClick: false,
            willClose: () => {
              // La redirection est gérée automatiquement par le service
              console.log('Déconnexion réussie - Redirection automatique');
            }
          });
        },
        error: (error) => {
          console.error('Erreur lors de la déconnexion:', error);
          
          // Afficher erreur mais déconnecter quand même côté client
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
        },
        complete: () => {
          this.isLoggingOut = false;
        }
      });
  }

  // ⚠️ SUPPRESSION: Méthode confirmLogout() plus nécessaire
  // confirmLogout(): void {
  //   if (confirm('Êtes-vous sûr de vouloir vous déconnecter ?')) {
  //     this.logout();
  //   }
  // }

  navigateToProfile(): void {
    // ⚠️ AMÉLIORATION: Navigation vers profil avec vérification
    if (this.currentUser) {
      this.router.navigate(['/profile']);
    }
  }

  // ⚠️ AJOUT: Getter pour le nom d'affichage
  get displayName(): string {
    if (!this.currentUser) return 'Utilisateur';
    
    return this.currentUser.first_name && this.currentUser.last_name 
      ? `${this.currentUser.first_name} ${this.currentUser.last_name}`
      : this.currentUser.email;
  }

  // ⚠️ AJOUT: Getter pour le rôle d'affichage
  get displayRole(): string {
    if (!this.currentUser) return '';
    
    const roleLabels: { [key: string]: string } = {
      'admin': 'Administrateur',
      'medecin': 'Médecin',
      'patient': 'Patient',
      'prestataire': 'Prestataire'
    };
    
    return roleLabels[this.currentUser.role] || this.currentUser.role;
  }

  // ⚠️ AJOUT: Vérifier si l'utilisateur a un rôle spécifique
  hasRole(role: string): boolean {
    return this.authService.hasRole(role);
  }

  // ⚠️ AJOUT: Vérifier si l'utilisateur est admin
  isAdmin(): boolean {
    return this.authService.isAdmin();
  }
}