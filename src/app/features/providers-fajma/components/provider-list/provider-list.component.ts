// src/app/features/providers-fajma/components/provider-list/provider-list.component.ts
import { Component, Input, Output, EventEmitter, ViewChild, AfterViewInit, OnChanges, SimpleChanges, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatTableModule, MatTableDataSource } from '@angular/material/table';
import { MatPaginatorModule, MatPaginator } from '@angular/material/paginator';
import { MatSortModule, MatSort } from '@angular/material/sort';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatChipsModule } from '@angular/material/chips';
import { MatMenuModule } from '@angular/material/menu';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatDividerModule } from '@angular/material/divider';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatBadgeModule } from '@angular/material/badge';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';

import { Provider, ProviderUtils } from '../../../../core/models/provider';
import { ProviderDetailComponent, ProviderDetailDialogData, Transaction, ActivityLog } from '../provider-detail/provider-detail.component';

export type ViewMode = 'table' | 'cards';

export interface ProviderAction {
  type: 'view' | 'edit' | 'approve' | 'reject' | 'activate' | 'deactivate' | 'delete';
  provider: Provider;
}

@Component({
  selector: 'app-provider-list',
  standalone: true,
  imports: [
    CommonModule,
    MatTableModule,
    MatPaginatorModule,
    MatSortModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatChipsModule,
    MatMenuModule,
    MatCheckboxModule,
    MatDividerModule,
    MatTooltipModule,
    MatBadgeModule,
    MatDialogModule
  ],
  templateUrl: './provider-list.component.html',
  styleUrls: ['./provider-list.component.css']
})
export class ProviderListComponent implements AfterViewInit, OnChanges {
  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  // Inputs
  @Input() providers: Provider[] = [];
  @Input() selectedProviders: Provider[] = [];
  @Input() viewMode: ViewMode = 'cards';
  @Input() isLoading = false;
  @Input() userRole = 'admin';

  // Outputs
  @Output() providerAction = new EventEmitter<ProviderAction>();
  @Output() selectionChange = new EventEmitter<Provider[]>();
  @Output() selectAll = new EventEmitter<void>();

  // Configuration du tableau
  displayedColumns: string[] = [
    'select',
    'logo',
    'structure_name',
    'contact',
    'type',
    'status',
    'commission',
    'created_at',
    'actions'
  ];

  // Source de données
  dataSource = new MatTableDataSource<Provider>();

  constructor(
    private cdr: ChangeDetectorRef,
    private dialog: MatDialog
  ) {}

  ngAfterViewInit(): void {
    this.dataSource.paginator = this.paginator;
    this.dataSource.sort = this.sort;
    this.cdr.detectChanges();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['providers']) {
      this.dataSource.data = this.providers;
    }
  }

  // ========================
  // GESTION DE LA SÉLECTION
  // ========================

  toggleSelection(provider: Provider): void {
    const updatedSelection = [...this.selectedProviders];
    const index = updatedSelection.findIndex(p => p.id === provider.id);

    if (index > -1) {
      updatedSelection.splice(index, 1);
    } else {
      updatedSelection.push(provider);
    }

    this.selectionChange.emit(updatedSelection);
  }

  isSelected(provider: Provider): boolean {
    return this.selectedProviders.some(p => p.id === provider.id);
  }

  onSelectAll(): void {
    this.selectAll.emit();
  }

  // ========================
  // ACTIONS SUR LES PRESTATAIRES
  // ========================

  onProviderAction(type: ProviderAction['type'], provider: Provider): void {
    if (type === 'view') {
      this.viewProviderDetails(provider);
    } else {
      this.providerAction.emit({ type, provider });
    }
  }

  // Actions rapides pour les cartes
  quickApprove(provider: Provider): void {
    this.onProviderAction('approve', provider);
  }

  quickReject(provider: Provider): void {
    this.onProviderAction('reject', provider);
  }

  quickActivate(provider: Provider): void {
    this.onProviderAction('activate', provider);
  }

  quickDeactivate(provider: Provider): void {
    this.onProviderAction('deactivate', provider);
  }

  // ========================
  // DÉTAILS DU PRESTATAIRE
  // ========================

  viewProviderDetails(provider: Provider): void {
    const dialogData: ProviderDetailDialogData = {
      provider: provider,
      transactions: this.generateMockTransactions(provider),
      activityLogs: this.generateMockActivityLogs(provider),
      userRole: this.userRole
    };

    const dialogRef = this.dialog.open(ProviderDetailComponent, {
      width: '95vw',
      maxWidth: '1200px',
      height: '90vh',
      data: dialogData,
      panelClass: ['fajma-dialog', 'provider-detail-dialog'],
      autoFocus: false,
      restoreFocus: true
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result?.action) {
        switch (result.action) {
          case 'edit':
            this.providerAction.emit({ type: 'edit', provider: result.provider });
            break;
          case 'approve':
            this.providerAction.emit({ type: 'approve', provider: result.provider });
            break;
          case 'reject':
            this.providerAction.emit({ type: 'reject', provider: result.provider });
            break;
          case 'delete':
            this.providerAction.emit({ type: 'delete', provider: result.provider });
            break;
          case 'duplicate':
            this.handleProviderDuplication(result.provider);
            break;
          default:
            console.log('Action non gérée:', result.action);
        }
      }
    });
  }

  private handleProviderDuplication(providerData: Provider): void {
    // Émettre l'action de duplication vers le composant parent
    this.providerAction.emit({ type: 'edit', provider: providerData });
    console.log('Duplication du prestataire:', providerData.structure_name);
  }

  // ========================
  // GÉNÉRATION DE DONNÉES SIMULÉES
  // ========================

  private generateMockTransactions(provider: Provider): Transaction[] {
    if (provider.status === 'pending') return [];

    const transactions: Transaction[] = [];
    const now = new Date();
    const transactionCount = provider.transaction_count || Math.floor(Math.random() * 20) + 5;

    for (let i = 0; i < Math.min(transactionCount, 20); i++) {
      const date = new Date(now.getTime() - (i * 24 * 60 * 60 * 1000 * Math.random() * 60));
      const isCredit = Math.random() > 0.3;
      const baseAmount = Math.floor(Math.random() * 200000) + 15000;

      transactions.push({
        id: i + 1,
        description: this.generateTransactionDescription(provider, isCredit, i),
        amount: isCredit ? baseAmount : baseAmount * (provider.commission_rate / 100),
        type: isCredit ? 'credit' : 'debit',
        status: this.generateTransactionStatus(),
        reference: `${provider.provider_type.toUpperCase()}-${Date.now()}-${i}`,
        created_at: date
      });
    }

    return transactions.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }

  private generateTransactionDescription(provider: Provider, isCredit: boolean, index: number): string {
    if (isCredit) {
      if (provider.provider_type === 'prestataire_sante') {
        const descriptions = [
          'Consultation médicale générale',
          'Examen spécialisé cardiologie',
          'Analyses de laboratoire',
          'Radiographie thoracique',
          'Échographie abdominale',
          'Consultation pédiatrique',
          'Soins dentaires',
          'Consultation ophtalmologique'
        ];
        return descriptions[index % descriptions.length];
      } else {
        const descriptions = [
          'Transaction bancaire mobile',
          'Transfert d\'argent international',
          'Paiement de facture électricité',
          'Recharge crédit téléphonique',
          'Virement vers compte épargne',
          'Paiement marchand en ligne',
          'Retrait espèces distributeur',
          'Dépôt sur compte courant'
        ];
        return descriptions[index % descriptions.length];
      }
    } else {
      return `Commission FAJMA - Transaction ${index + 1}`;
    }
  }

  private generateTransactionStatus(): 'completed' | 'pending' | 'failed' {
    const rand = Math.random();
    if (rand > 0.9) return 'failed';
    if (rand > 0.85) return 'pending';
    return 'completed';
  }

  private generateMockActivityLogs(provider: Provider): ActivityLog[] {
    const logs: ActivityLog[] = [];
    const now = new Date();
    
    // Log de création
    logs.push({
      id: 1,
      action: 'Prestataire créé',
      description: `Le prestataire ${provider.structure_name} a été ajouté au système FAJMA`,
      timestamp: provider.created_at,
      user_name: provider.user?.first_name + ' ' + provider.user?.last_name || 'Système'
    });

    // Logs selon le statut
    if (provider.status === 'active') {
      logs.push({
        id: 2,
        action: 'Prestataire approuvé',
        description: 'Le prestataire a été validé et activé dans le système',
        timestamp: new Date(provider.created_at.getTime() + (2 * 24 * 60 * 60 * 1000)),
        user_name: 'Administrateur FAJMA'
      });

      if (provider.last_transaction_at) {
        logs.push({
          id: 3,
          action: 'Première transaction',
          description: 'Le prestataire a effectué sa première transaction',
          timestamp: new Date(provider.created_at.getTime() + (5 * 24 * 60 * 60 * 1000)),
          user_name: provider.user?.first_name + ' ' + provider.user?.last_name || 'Prestataire'
        });
      }
    }

    if (provider.status === 'inactive') {
      logs.push({
        id: 4,
        action: 'Prestataire désactivé',
        description: 'Le prestataire a été temporairement désactivé',
        timestamp: new Date(now.getTime() - (7 * 24 * 60 * 60 * 1000)),
        user_name: 'Administrateur FAJMA'
      });
    }

    // Logs de mise à jour
    if (provider.updated_at.getTime() !== provider.created_at.getTime()) {
      logs.push({
        id: logs.length + 1,
        action: 'Informations mises à jour',
        description: 'Les informations du prestataire ont été modifiées',
        timestamp: provider.updated_at,
        user_name: provider.user?.first_name + ' ' + provider.user?.last_name || 'Administrateur'
      });
    }

    return logs.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }

  // ========================
  // MÉTHODES UTILITAIRES DU MODÈLE
  // ========================

  getTypeLabel(type: string): string {
    return ProviderUtils.getTypeLabel(type);
  }

  getTypeColor(type: string): string {
    return ProviderUtils.getTypeColor(type);
  }

  getTypeIcon(type: string): string {
    return ProviderUtils.getTypeIcon(type);
  }

  getStatusText(status: string): string {
    return ProviderUtils.getStatusText(status);
  }

  getStatusColor(status: string): string {
    return ProviderUtils.getStatusColor(status);
  }

  getStatusIcon(status: string): string {
    return ProviderUtils.getStatusIcon(status);
  }

  formatCommissionRate(rate: number): string {
    return ProviderUtils.formatCommissionRate(rate);
  }

  formatDate(date: Date | null): string {
    return ProviderUtils.formatDate(date);
  }

  formatShortDate(date: Date): string {
    return new Intl.DateTimeFormat('fr-FR', {
      day: '2-digit',
      month: '2-digit',
      year: '2-digit'
    }).format(new Date(date));
  }

  formatCurrency(amount: number): string {
    return new Intl.NumberFormat('fr-FR', {
      style: 'currency',
      currency: 'XOF',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
      notation: 'compact',
      compactDisplay: 'short'
    }).format(amount);
  }

  // ========================
  // MÉTHODES POUR L'AFFICHAGE
  // ========================

  getProviderInitials(provider: Provider): string {
    return ProviderUtils.getInitials(provider);
  }

  getProviderAvatarClass(provider: Provider): string {
    const baseClass = 'provider-avatar';
    const typeClass = provider.provider_type === 'prestataire_sante' ? 'health' : 'financial';
    const statusClass = provider.status;
    return `${baseClass} ${typeClass} ${statusClass}`;
  }

  getProviderCardClass(provider: Provider): string {
    const baseClass = 'fajma-provider-card';
    const typeClass = provider.provider_type === 'prestataire_sante' ? 'health-provider' : 'financial-provider';
    const statusClass = provider.status;
    return `${baseClass} ${typeClass} ${statusClass}`;
  }

  truncateDescription(description: string, maxLength: number = 120): string {
    if (!description) return '';
    if (description.length <= maxLength) return description;
    return description.substring(0, maxLength).trim() + '...';
  }

  // ========================
  // VÉRIFICATION DES ÉTATS
  // ========================

  get isAllSelected(): boolean {
    return this.selectedProviders.length === this.dataSource.data.length && this.dataSource.data.length > 0;
  }

  get isIndeterminate(): boolean {
    return this.selectedProviders.length > 0 && this.selectedProviders.length < this.dataSource.data.length;
  }

  get hasProviders(): boolean {
    return this.dataSource.data.length > 0;
  }

  // ========================
  // PERMISSIONS SELON LE RÔLE
  // ========================

  canEditProvider(provider: Provider): boolean {
    if (this.userRole === 'admin') return true;
    // Un prestataire peut modifier ses propres informations
    return provider.user_id === this.getCurrentUserId();
  }

  canDeleteProvider(provider: Provider): boolean {
    return this.userRole === 'admin';
  }

  canApproveProvider(provider: Provider): boolean {
    return this.userRole === 'admin' && provider.status === 'pending';
  }

  canRejectProvider(provider: Provider): boolean {
    return this.userRole === 'admin' && provider.status === 'pending';
  }

  canActivateProvider(provider: Provider): boolean {
    return this.userRole === 'admin' && provider.status === 'inactive';
  }

  canDeactivateProvider(provider: Provider): boolean {
    return this.userRole === 'admin' && provider.status === 'active';
  }

  // ========================
  // MÉTHODES DE STATUT ET ACTIONS
  // ========================

  isHealthProvider(provider: Provider): boolean {
    return ProviderUtils.isHealthProvider(provider);
  }

  isFinancialService(provider: Provider): boolean {
    return ProviderUtils.isFinancialService(provider);
  }

  isActive(provider: Provider): boolean {
    return ProviderUtils.isActive(provider);
  }

  isPending(provider: Provider): boolean {
    return provider.status === 'pending';
  }

  isInactive(provider: Provider): boolean {
    return provider.status === 'inactive';
  }

  getAvailableActions(provider: Provider): string[] {
    return ProviderUtils.getAvailableActions(provider);
  }

  // ========================
  // MÉTHODES UTILITAIRES PRIVÉES
  // ========================

  private getCurrentUserId(): number {
    // À remplacer par votre service d'authentification
    return 1; // Simulé
  }

  // ========================
  // MÉTHODES POUR LE TABLEAU
  // ========================

  sortProviders(sortBy: string, sortDirection: 'asc' | 'desc' = 'desc'): Provider[] {
    return [...this.providers].sort((a, b) => {
      let valueA: any, valueB: any;

      switch (sortBy) {
        case 'structure_name':
          valueA = a.structure_name.toLowerCase();
          valueB = b.structure_name.toLowerCase();
          break;
        case 'provider_type':
          valueA = a.provider_type;
          valueB = b.provider_type;
          break;
        case 'status':
          valueA = a.status;
          valueB = b.status;
          break;
        case 'commission_rate':
          valueA = a.commission_rate;
          valueB = b.commission_rate;
          break;
        case 'created_at':
        default:
          valueA = new Date(a.created_at).getTime();
          valueB = new Date(b.created_at).getTime();
          break;
      }

      if (valueA < valueB) {
        return sortDirection === 'asc' ? -1 : 1;
      }
      if (valueA > valueB) {
        return sortDirection === 'asc' ? 1 : -1;
      }
      return 0;
    });
  }

  // ========================
  // MÉTHODES POUR LES STATISTIQUES
  // ========================

  getTotalCommission(): number {
    return this.providers.reduce((sum, provider) => sum + provider.commission_rate, 0);
  }

  getAverageCommission(): number {
    if (this.providers.length === 0) return 0;
    return this.getTotalCommission() / this.providers.length;
  }

  getProvidersByStatus(status: string): Provider[] {
    return this.providers.filter(provider => provider.status === status);
  }

  getProvidersByType(type: string): Provider[] {
    return this.providers.filter(provider => provider.provider_type === type);
  }

  // ========================
  // MÉTHODES DE FILTRAGE LOCAL
  // ========================

  filterProvidersBySearch(searchTerm: string): Provider[] {
    if (!searchTerm.trim()) return this.providers;

    const term = searchTerm.toLowerCase();
    return this.providers.filter(provider =>
      provider.structure_name.toLowerCase().includes(term) ||
      (provider.email && provider.email.toLowerCase().includes(term)) ||
      (provider.phone && provider.phone.toLowerCase().includes(term)) ||
      provider.address.toLowerCase().includes(term)
    );
  }

  // ========================
  // MÉTHODES D'EXPORT ET UTILITAIRES
  // ========================

  getSelectedProvidersData(): any[] {
    return this.selectedProviders.map(provider => ({
      id: provider.id,
      structure_name: provider.structure_name,
      provider_type: this.getTypeLabel(provider.provider_type),
      status: this.getStatusText(provider.status),
      email: provider.email,
      phone: provider.phone,
      address: provider.address,
      commission_rate: this.formatCommissionRate(provider.commission_rate),
      created_at: this.formatDate(provider.created_at)
    }));
  }

  exportSelectedProviders(): string {
    const data = this.getSelectedProvidersData();
    return JSON.stringify(data, null, 2);
  }

  // ========================
  // MÉTHODES DE VALIDATION
  // ========================

  validateProviderData(provider: Provider): { isValid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (!provider.structure_name?.trim()) {
      errors.push('Le nom de la structure est requis');
    }

    if (!provider.address?.trim()) {
      errors.push('L\'adresse est requise');
    }

    if (!provider.provider_type) {
      errors.push('Le type de prestataire est requis');
    }

    if (provider.commission_rate < 0 || provider.commission_rate > 100) {
      errors.push('Le taux de commission doit être entre 0 et 100%');
    }

    if (provider.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(provider.email)) {
      errors.push('L\'email n\'est pas valide');
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  // ========================
  // MÉTHODES DE RECHERCHE ET TRI AVANCÉS
  // ========================

  searchProviders(query: string, filters?: {
    type?: string;
    status?: string;
    minCommission?: number;
    maxCommission?: number;
  }): Provider[] {
    let filtered = [...this.providers];

    // Recherche textuelle
    if (query.trim()) {
      filtered = this.filterProvidersBySearch(query);
    }

    // Filtres avancés
    if (filters) {
      if (filters.type && filters.type !== 'all') {
        filtered = filtered.filter(p => p.provider_type === filters.type);
      }

      if (filters.status && filters.status !== 'all') {
        filtered = filtered.filter(p => p.status === filters.status);
      }

      if (filters.minCommission !== undefined) {
        filtered = filtered.filter(p => p.commission_rate >= filters.minCommission!);
      }

      if (filters.maxCommission !== undefined) {
        filtered = filtered.filter(p => p.commission_rate <= filters.maxCommission!);
      }
    }

    return filtered;
  }

  // ========================
  // MÉTHODES DE PERFORMANCE
  // ========================

  trackByProviderId(index: number, provider: Provider): number {
    return provider.id;
  }

  // ========================
  // MÉTHODES DE DEBUGGING (développement)
  // ========================

  logProviderInfo(provider: Provider): void {
    console.log('Provider Info:', {
      id: provider.id,
      name: provider.structure_name,
      type: provider.provider_type,
      status: provider.status,
      commission: provider.commission_rate,
      created: provider.created_at
    });
  }

  logSelectedProviders(): void {
    console.log('Selected Providers:', this.selectedProviders.map(p => ({
      id: p.id,
      name: p.structure_name,
      status: p.status
    })));
  }
}