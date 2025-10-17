// src/app/app.routes.ts

import { Routes } from '@angular/router';
import { AuthGuard } from './core/guards/auth.guard';
import { AdminGuard } from './core/guards/admin.guard';

export const routes: Routes = [
  // ✅ Redirection vers login quand on arrive sur '/'
  {
    path: '',
    redirectTo: '/login',
    pathMatch: 'full'
  },

  // ========================================
  // ROUTES PUBLIQUES (sans authentification)
  // ========================================
  {
    path: 'login',
    loadComponent: () => import('./features/auth/login/login.component').then(m => m.LoginComponent)
  },
  {
    path: 'forgot-password',
    loadComponent: () => import('./features/auth/forgot-password/forgot-password.component').then(m => m.ForgotPasswordComponent)
  },
  {
    path: 'verify-otp',
    loadComponent: () => import('./features/auth/verify-otp/verify-otp.component').then(m => m.VerifyOtpComponent)
  },
  {
    path: 'reset-password',
    loadComponent: () => import('./features/auth/reset-password/reset-password.component').then(m => m.ResetPasswordComponent)
  },

  // ========================================
  // 🆕 ROUTES DE CALLBACK PAIEMENT WAVE
  // ========================================
  {
    path: 'payment/success',
    loadComponent: () => import('./features/payment/pages/success/success.component').then(m => m.PaymentSuccessComponent)
  },
  {
    path: 'payment/error',
    loadComponent: () => import('./features/payment/pages/error/error.component').then(m => m.PaymentErrorComponent)
  },


  {
    path: 'scan-card/:id',
    loadComponent: () => import('./features/scan-card-page/scan-card-page.component').then(m => m.ScanCardPageComponent)
  },


  // ========================================
  // ROUTES PROTÉGÉES (nécessitent authentification)
  // ========================================
  {
    path: '',
    loadComponent: () => import('./layout/main-layout/main-layout.component').then(m => m.MainLayoutComponent),
    canActivate: [AuthGuard], // ⚠️ PROTECTION: utilisateur connecté requis
    children: [
      {
        path: 'dashboard',
        loadComponent: () => import('./features/dashboard/dashboard.component').then(m => m.DashboardComponent)
      },

      // ========================================
      // ROUTES ADMIN SEULEMENT
      // ========================================
      {
        path: 'users',
        canActivate: [AdminGuard], // Protection admin
        children: [
          {
            path: '',
            loadComponent: () => import('./features/users/users.component').then(m => m.UsersComponent),
            data: { mode: 'active' } // Mode par défaut
          },
          {
            path: 'inactive',
            loadComponent: () => import('./features/users/users.component').then(m => m.UsersComponent),
            data: { mode: 'inactive' }
          },
          {
            path: 'archived',
            loadComponent: () => import('./features/users/users.component').then(m => m.UsersComponent),
            data: { mode: 'archived' }
          },
          {
            path: 'deleted',
            loadComponent: () => import('./features/users/users.component').then(m => m.UsersComponent),
            data: { mode: 'deleted' }
          }
        ]
      },
      {
        path: 'cards',
        children: [
          {
            path: '',
            loadComponent: () => import('./features/cards/cards.component').then(m => m.CardsComponent),
            canActivate: [AdminGuard],
            data: { mode: 'active' }
          },
          {
            path: 'blocked',
            loadComponent: () => import('./features/cards/cards.component').then(m => m.CardsComponent),
            canActivate: [AdminGuard],
            data: { mode: 'blocked' }
          },
          {
            path: 'deactivated',
            loadComponent: () => import('./features/cards/cards.component').then(m => m.CardsComponent),
            canActivate: [AdminGuard],
            data: { mode: 'deactivated' }
          },
          {
            path: 'expired',
            loadComponent: () => import('./features/cards/cards.component').then(m => m.CardsComponent),
            canActivate: [AdminGuard],
            data: { mode: 'expired' }
          },
          {
            path: 'archived',
            loadComponent: () => import('./features/cards/cards.component').then(m => m.CardsComponent),
            canActivate: [AdminGuard], // Garde supplémentaire
            data: { mode: 'archived' }
          }
        ]
      },
      {
        path: 'transactions',
        loadComponent: () => import('./features/transactions/transactions.component').then(m => m.TransactionsComponent),
        canActivate: [AdminGuard] // PROTECTION: admin requis
      },
      {
        path: 'providers',
        canActivate:[AdminGuard],// Protection: Admin requis
        children: [
          {
            path: '',
            loadComponent: () => import('./features/providers-fajma/providers-fajma.component').then(m => m.ProvidersFajmaComponent),
            data: { mode: 'active' }
          },
          {
            path: 'inactive',
            loadComponent: () => import('./features/providers-fajma/providers-fajma.component').then(m => m.ProvidersFajmaComponent),
            data: { mode: 'inactive' }
          },
          {
            path: 'archived',
            loadComponent: () => import('./features/providers-fajma/providers-fajma.component').then(m => m.ProvidersFajmaComponent),
            data: { mode: 'archived' }
          }
        ]
      },
      {
        path:'payment-type',
        canActivate: [AdminGuard], //  PROTECTION: admin requis
        children: [
          {
            path: '',
            loadComponent: () => import('./features/payment/payment-type/payment-type.component').then(m => m.PaymentTypeComponent),
            data: { mode: 'active' } // Mode par défaut
          },
          {
            path: 'inactive',
            loadComponent: () => import('./features/payment/payment-type/payment-type.component').then(m => m.PaymentTypeComponent),
            data: { mode: 'inactive' }
          },
          {
            path: 'archived',
            loadComponent: () => import('./features/payment/payment-type/payment-type.component').then(m => m.PaymentTypeComponent),
            data: { mode: 'archived' }
          },
        ]
      },
      {
        path:'payments',
        canActivate: [AdminGuard], //  PROTECTION: admin requis
        children: [
          {
              path: '',
              loadComponent: () => import('./features/payment/payment-mean/payment-mean.component').then(m => m.PaymentMeanComponent),
              data: { mode: 'active' } // Mode par défaut
            },
            {
              path: 'inactive',
              loadComponent: () => import('./features/payment/payment-mean/payment-mean.component').then(m => m.PaymentMeanComponent),
              data: { mode: 'inactive' }
            },
            {
              path: 'archived',
              loadComponent: () => import('./features/payment/payment-mean/payment-mean.component').then(m => m.PaymentMeanComponent),
              data: { mode: 'archived' }
            },
        ]
      },
      {
        path: 'reports',
        loadComponent: () => import('./features/reports/reports.component').then(m => m.ReportsComponent),
        canActivate: [AdminGuard] //  PROTECTION: admin requis
      },
      {
        path: 'settings',
        loadComponent: () => import('./features/settings/settings.component').then(m => m.SettingsComponent)
        // Pas de guard spécifique - tous les utilisateurs connectés peuvent accéder aux paramètres
      },

      // ========================================
      // ROUTES SPÉCIFIQUES PAR RÔLE (optionnel)
      // ========================================

      // Route par défaut après connexion
      {
        path: '',
        redirectTo: 'dashboard',
        pathMatch: 'full'
      }
    ]
  },

  // ========================================
  // GESTION DES ERREURS
  // ========================================

  // Page d'accès refusé (optionnel)
  {
    path: 'acces-refuse',
    loadComponent: () => import('./shared/components/access-denied/access-denied.component').then(m => m.AccessDeniedComponent)
  },

  // Catch-all pour routes inconnues
  {
    path: '**',
    redirectTo: '/login'
  }
];
