// src/app/features/dashboard/dashboard.component.ts
import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatTableModule } from '@angular/material/table';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatChipsModule } from '@angular/material/chips';
import { Router } from '@angular/router';

interface StatCard {
  title: string;
  value: string;
  icon: string;
  color: string;
  change: string;
  changeType: 'positive' | 'negative';
  description: string;
}

interface TransactionData {
  user: string;
  amount: string;
  type: 'Wave' | 'Orange Money' | 'Carte';
  status: 'Réussi' | 'En cours' | 'Échec';
  time: string;
}

interface PaymentTypeData {
  label: string;
  count: number;
  percentage: number;
  color: string;
}

interface ActivityItem {
  id: string;
  icon: string;
  message: string;
  time: string;
  type: 'info' | 'warning' | 'success' | 'error';
}

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    MatCardModule,
    MatIconModule,
    MatButtonModule,
    MatTableModule,
    MatProgressBarModule,
    MatChipsModule
  ],
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.css']
})
export class DashboardComponent implements OnInit {

  // Colonnes pour le tableau des transactions
  transactionColumns: string[] = ['user', 'amount', 'type', 'status', 'time'];

  // Données des cartes statistiques
  statCards: StatCard[] = [
    {
      title: 'Utilisateurs Actifs',
      value: '2,847',
      icon: 'people',
      color: 'primary',
      change: '+12%',
      changeType: 'positive',
      description: 'ce mois'
    },
    {
      title: 'Revenus Aujourd\'hui',
      value: '156,892 FCFA',
      icon: 'account_balance_wallet',
      color: 'success',
      change: '+8%',
      changeType: 'positive',
      description: 'vs hier'
    },
    {
      title: 'Transactions',
      value: '1,247',
      icon: 'swap_horiz',
      color: 'warning',
      change: '+15%',
      changeType: 'positive',
      description: 'aujourd\'hui'
    },
    {
      title: 'Cartes Actives',
      value: '847',
      icon: 'credit_card',
      color: 'info',
      change: '+5%',
      changeType: 'positive',
      description: 'ce mois'
    }
  ];

  // Données des transactions récentes
  recentTransactions: TransactionData[] = [
    {
      user: 'Amadou Diallo',
      amount: '15,000',
      type: 'Wave',
      status: 'Réussi',
      time: '10:30'
    },
    {
      user: 'Fatou Sall',
      amount: '8,500',
      type: 'Orange Money',
      status: 'En cours',
      time: '10:25'
    },
    {
      user: 'Moussa Ba',
      amount: '25,000',
      type: 'Carte',
      status: 'Réussi',
      time: '10:20'
    },
    {
      user: 'Aïcha Ndiaye',
      amount: '12,000',
      type: 'Wave',
      status: 'Échec',
      time: '10:15'
    },
    {
      user: 'Omar Sylla',
      amount: '30,000',
      type: 'Orange Money',
      status: 'Réussi',
      time: '10:10'
    }
  ];

  // Données des types de paiement
  paymentTypes: PaymentTypeData[] = [
    {
      label: 'Wave Money',
      count: 524,
      percentage: 60,
      color: 'primary'
    },
    {
      label: 'Orange Money',
      count: 328,
      percentage: 35,
      color: 'accent'
    },
    {
      label: 'Carte Bancaire',
      count: 98,
      percentage: 15,
      color: 'warn'
    }
  ];

  // Flux d'activité
  activityFeed: ActivityItem[] = [
    {
      id: '1',
      icon: 'check_circle',
      message: 'Nouveau prestataire validé',
      time: 'Il y a 5 minutes',
      type: 'success'
    },
    {
      id: '2',
      icon: 'warning',
      message: 'Échec transaction Wave Money',
      time: 'Il y a 12 minutes',
      type: 'warning'
    },
    {
      id: '3',
      icon: 'info',
      message: 'Nouvelle carte santé émise',
      time: 'Il y a 25 minutes',
      type: 'info'
    },
    {
      id: '4',
      icon: 'person_add',
      message: 'Nouvel utilisateur inscrit',
      time: 'Il y a 1 heure',
      type: 'success'
    }
  ];

  // Données pour le graphique (simulation)
  chartData = [
    { day: 'Lun', height: '60%' },
    { day: 'Mar', height: '80%' },
    { day: 'Mer', height: '45%' },
    { day: 'Jeu', height: '90%' },
    { day: 'Ven', height: '70%' },
    { day: 'Sam', height: '85%' },
    { day: 'Dim', height: '95%' }
  ];

  constructor(private router: Router) {}

  ngOnInit(): void {
    // Initialisation des données
    console.log('Dashboard Fajma initialisé');
  }

  // Méthodes utilitaires
  getTransactionTypeColor(type: string): string {
    switch (type) {
      case 'Wave': return 'primary';
      case 'Orange Money': return 'accent';
      case 'Carte': return 'warn';
      default: return 'primary';
    }
  }

  getStatusColor(status: string): string {
    switch (status) {
      case 'Réussi': return 'primary';
      case 'En cours': return 'accent';
      case 'Échec': return 'warn';
      default: return 'primary';
    }
  }

  getStatCardClass(color: string): string {
    return `stat-card stat-${color}`;
  }

  // Méthodes de navigation
  navigateToUsers(): void {
    this.router.navigate(['/users']);
  }

  navigateToCards(): void {
    this.router.navigate(['/cards']);
  }

  navigateToTransactions(): void {
    this.router.navigate(['/transactions']);
  }

  navigateToProviders(): void {
    this.router.navigate(['/providers']);
  }

  navigateToReports(): void {
    this.router.navigate(['/reports']);
  }

  // Méthodes utilitaires pour les actions
  refreshDashboard(): void {
    // Logique de rafraîchissement
    console.log('Actualisation du dashboard...');
    // Ici vous appellerez vos services pour recharger les données
  }

  exportChart(): void {
    // Logique d'export du graphique
    console.log('Export du graphique...');
  }
}
