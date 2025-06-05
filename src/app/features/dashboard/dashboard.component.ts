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

interface ChartDataPoint {
  day: string;
  value: number;
  x: number;
  y: number;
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

  // Données pour le graphique des revenus (7 derniers jours)
  revenueData: ChartDataPoint[] = [];

  // Dimensions du graphique SVG
  chartWidth = 600;
  chartHeight = 200;
  chartPadding = 40;

  constructor(private router: Router) {}

  ngOnInit(): void {
    this.initializeChartData();
    console.log('Dashboard Fajma initialisé');
  }

  // Initialisation des données du graphique
  initializeChartData(): void {
    const rawData = [
      { day: 'Lun', value: 45000 },
      { day: 'Mar', value: 62000 },
      { day: 'Mer', value: 38000 },
      { day: 'Jeu', value: 78000 },
      { day: 'Ven', value: 55000 },
      { day: 'Sam', value: 71000 },
      { day: 'Dim', value: 89000 }
    ];

    // Calcul des positions pour le graphique
    const maxValue = Math.max(...rawData.map(d => d.value));
    const minValue = Math.min(...rawData.map(d => d.value));
    const valueRange = maxValue - minValue || 1; // Éviter division par zéro

    this.revenueData = rawData.map((data, index) => {
      // Position X : répartition équitable sur la largeur
      const x = this.chartPadding + (index * (this.chartWidth - 2 * this.chartPadding)) / Math.max(rawData.length - 1, 1);

      // Position Y : inverser pour SVG (0 en haut) avec une marge de sécurité
      const normalizedValue = (data.value - minValue) / valueRange;
      const y = this.chartHeight - this.chartPadding - (normalizedValue * (this.chartHeight - 2 * this.chartPadding));

      return {
        day: data.day,
        value: data.value,
        x: Math.round(x),
        y: Math.round(y)
      };
    });

    console.log('Données du graphique initialisées:', this.revenueData);
    console.log('Dimensions du graphique:', {
      width: this.chartWidth,
      height: this.chartHeight,
      padding: this.chartPadding
    });
  }

  // Génération du path SVG pour la courbe
  generateCurvePath(): string {
    if (this.revenueData.length === 0) {
      console.warn('Aucune donnée pour générer la courbe');
      return '';
    }

    if (this.revenueData.length === 1) {
      // Si un seul point, dessiner une ligne horizontale courte
      const point = this.revenueData[0];
      return `M ${point.x - 10},${point.y} L ${point.x + 10},${point.y}`;
    }

    let path = `M ${this.revenueData[0].x},${this.revenueData[0].y}`;

    // Utilisation de courbes de Bézier quadratiques pour plus de fluidité
    for (let i = 1; i < this.revenueData.length; i++) {
      const prevPoint = this.revenueData[i - 1];
      const currentPoint = this.revenueData[i];

      // Création d'une courbe lisse avec des points de contrôle
      const controlPointDistance = (currentPoint.x - prevPoint.x) * 0.4;
      const controlPoint1X = prevPoint.x + controlPointDistance;
      const controlPoint1Y = prevPoint.y;
      const controlPoint2X = currentPoint.x - controlPointDistance;
      const controlPoint2Y = currentPoint.y;

      // Utilisation de courbe de Bézier cubique pour plus de fluidité
      path += ` C ${controlPoint1X},${controlPoint1Y} ${controlPoint2X},${controlPoint2Y} ${currentPoint.x},${currentPoint.y}`;
    }

    console.log('Path de la courbe généré:', path);
    return path;
  }

  // Génération du path pour l'aire sous la courbe
  generateAreaPath(): string {
    if (this.revenueData.length === 0) return '';

    // Commencer par le path de la courbe
    let path = this.generateCurvePath();

    if (!path) return '';

    // Fermer l'aire en allant vers le bas
    const lastPoint = this.revenueData[this.revenueData.length - 1];
    const firstPoint = this.revenueData[0];

    // Ligne verticale vers le bas depuis le dernier point
    path += ` L ${lastPoint.x},${this.chartHeight - this.chartPadding}`;
    // Ligne horizontale vers le premier point
    path += ` L ${firstPoint.x},${this.chartHeight - this.chartPadding}`;
    // Fermer le path
    path += ' Z';

    console.log('Path de l\'aire généré');
    return path;
  }

  // Génération des lignes de grille horizontales
  generateGridLines(): Array<{y: number, value: string}> {
    const gridLines = [];
    const gridCount = 4;

    if (this.revenueData.length === 0) {
      return [];
    }

    // Calculer les valeurs min et max pour les labels
    const values = this.revenueData.map(d => d.value);
    const maxValue = Math.max(...values);
    const minValue = Math.min(...values);
    const valueRange = maxValue - minValue;

    for (let i = 0; i <= gridCount; i++) {
      const ratio = i / gridCount;
      const y = this.chartPadding + (ratio * (this.chartHeight - 2 * this.chartPadding));
      const value = maxValue - (ratio * valueRange);

      gridLines.push({
        y: Math.round(y),
        value: this.formatCurrency(value)
      });
    }

    return gridLines;
  }

  // Formatage des valeurs pour l'affichage
  formatCurrency(value: number): string {
    if (value >= 1000000) {
      return (value / 1000000).toFixed(1) + 'M FCFA';
    } else if (value >= 1000) {
      return (value / 1000).toFixed(0) + 'K FCFA';
    }
    return new Intl.NumberFormat('fr-FR').format(Math.round(value)) + ' FCFA';
  }

  // NOUVELLE MÉTHODE : TrackBy pour optimisation Angular
  trackByDay(index: number, item: ChartDataPoint): string {
    return item.day;
  }

  // NOUVELLE MÉTHODE : Obtenir les coordonnées d'un point spécifique
  getPointCoordinates(index: number): {x: number, y: number} | null {
    if (index >= 0 && index < this.revenueData.length) {
      return {
        x: this.revenueData[index].x,
        y: this.revenueData[index].y
      };
    }
    return null;
  }

  // NOUVELLE MÉTHODE : Recalculer les dimensions si nécessaire
  recalculateChart(width?: number, height?: number): void {
    if (width && width > 0) this.chartWidth = width;
    if (height && height > 0) this.chartHeight = height;
    this.initializeChartData();
  }

  // NOUVELLE MÉTHODE : Validation des données du graphique
  validateChartData(): boolean {
    return this.revenueData && this.revenueData.length > 0 &&
           this.chartWidth > 0 && this.chartHeight > 0;
  }

  // Méthodes utilitaires existantes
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
    console.log('Actualisation du dashboard...');

    // Simulation de nouvelles données
    this.generateNewData();
    this.initializeChartData();

    console.log('Dashboard actualisé avec succès');
  }

  exportChart(): void {
    console.log('Export du graphique...');

    if (!this.validateChartData()) {
      console.error('Impossible d\'exporter : données du graphique invalides');
      return;
    }

    // Ici vous pouvez implémenter l'export réel (SVG, PNG, etc.)
    console.log('Graphique exporté avec succès');
  }

 // Générer de nouvelles données pour la démo
  private generateNewData(): void {
    const days = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
    const baseValues = [45000, 62000, 38000, 78000, 55000, 71000, 89000];

    // Ajouter une variation aléatoire de ±20%
    baseValues.forEach((value, index) => {
      const variation = (Math.random() - 0.5) * 0.4; // ±20%
      const newValue = Math.round(value * (1 + variation));
      baseValues[index] = Math.max(newValue, 10000); // Minimum 10K
    });

    console.log('Nouvelles données générées:', baseValues);
  }
}
