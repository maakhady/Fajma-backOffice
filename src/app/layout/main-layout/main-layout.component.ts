// src/app/layout/main-layout/main-layout.component.ts
import { Component, ViewChild } from '@angular/core';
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
import { filter } from 'rxjs/operators';

interface NavigationItem {
  icon: string;
  label: string;
  route: string;
  badge?: number;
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
    // RouterLinkActive,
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
export class MainLayoutComponent {
  @ViewChild('sidenav') sidenav!: MatSidenav;

  currentUser = {
    name: 'Admin Fajma',
    email: 'admin@fajma.com',
    avatar: 'assets/images/avatar-default.png'
  };

  isMobile = false;
  sidenavOpened = true;
  currentRoute = '/dashboard';

  navigationItems: NavigationItem[] = [
    { icon: 'dashboard', label: 'Tableau de Bord', route: '/dashboard' },
    { icon: 'people', label: 'Utilisateurs', route: '/users', badge: 5 },
    { icon: 'credit_card', label: 'Cartes Santé', route: '/cards' },
    { icon: 'account_balance_wallet', label: 'Transactions', route: '/transactions', badge: 12 },
    { icon: 'local_hospital', label: 'Prestataires', route: '/providers', badge: 3 },
    { icon: 'assessment', label: 'Rapports', route: '/reports' },
    { icon: 'settings', label: 'Paramètres', route: '/settings' }
  ];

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
    private router: Router
  ) {
    // Détecter mobile
    this.breakpointObserver.observe(['(max-width: 768px)'])
      .subscribe(result => {
        this.isMobile = result.matches;
        this.sidenavOpened = !this.isMobile;
      });

    // Suivre la route actuelle
    this.router.events.pipe(
      filter(event => event instanceof NavigationEnd)
    ).subscribe((event: NavigationEnd) => {
      this.currentRoute = event.url;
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

  logout(): void {
    // Logique de déconnexion
    this.router.navigate(['/login']);
  }

  navigateToProfile(): void {
    // Navigation vers profil
    console.log('Naviguer vers profil');
  }
}
