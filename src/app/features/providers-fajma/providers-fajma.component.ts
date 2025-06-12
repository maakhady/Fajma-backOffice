// src/app/features/providers-fajma/providers-fajma.component.ts
import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, FormGroup } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatDialogModule, MatDialog } from '@angular/material/dialog';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { Router } from '@angular/router';
import { Subject, takeUntil, debounceTime, distinctUntilChanged } from 'rxjs';

// Importations des modèles et composants
import { Provider, ProviderStats, ProviderUtils } from '../../core/models/provider';
import { ProviderListComponent, ViewMode, ProviderAction } from './components/provider-list/provider-list.component';
// import { ProviderFormComponent } from './components/provider-form/provider-form.component';

@Component({
  selector: 'app-providers-fajma',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatInputModule,
    MatFormFieldModule,
    MatSelectModule,
    MatDialogModule,
    MatTooltipModule,
    MatDatepickerModule,
    MatNativeDateModule,
    MatSnackBarModule,
    ProviderListComponent
    // ProviderDetailComponent sera utilisé via le dialog dans ProviderListComponent
  ],
  templateUrl: './providers-fajma.component.html',
  styleUrls: ['./providers-fajma.component.css']
})
export class ProvidersFajmaComponent implements OnInit, OnDestroy {

  // ========================
  // VARIABLES & FORMULAIRES
  // ========================

  private destroy$ = new Subject<void>();

  searchForm: FormGroup;
  filterForm: FormGroup;

  // ========================
  // ÉTATS UI
  // ========================

  isLoading = false;
  showFilters = false;
  viewMode: ViewMode = 'cards';
  currentUserRole = 'admin';

  // ========================
  // DONNÉES & STATISTIQUES
  // ========================

  selectedProviders: Provider[] = [];
  filteredProviders: Provider[] = [];
  allProviders: Provider[] = [];

  providerStats: ProviderStats = {
    total: 0,
    active: 0,
    inactive: 0,
    pending: 0,
    health_providers: 0,
    financial_services: 0,
    total_commission: 0,
    monthly_providers: 0
  };

  // ========================
  // DONNÉES SIMULÉES (Mock data)
  // ========================
  providers: Provider[] = [
    {
      id: 1,
      structure_name: 'Hôpital Principal de Dakar',
      address: 'Avenue Cheikh Anta Diop, Dakar',
      phone: '+221 33 889 12 34',
      email: 'contact@hopital-dakar.sn',
      provider_type: 'prestataire_sante',
      status: 'active',
      logo: null,
      description: 'Hôpital de référence pour les soins spécialisés à Dakar. Nous offrons une gamme complète de services médicaux avec des équipements de pointe.',
      commission_rate: 5.50,
      user_id: 1,
      created_at: new Date('2024-01-15'),
      updated_at: new Date('2024-06-01'),
      deleted_at: null,
      user: {
        id: 1,
        first_name: 'Dr. Amadou',
        last_name: 'Diallo',
        email: 'a.diallo@hopital-dakar.sn'
      },
      transaction_count: 245,
      monthly_revenue: 1250000,
      last_transaction_at: new Date('2025-01-25')
    },
    {
      id: 2,
      structure_name: 'Clinique Les Almadies',
      address: 'Route des Almadies, Dakar',
      phone: '+221 33 820 45 67',
      email: 'info@clinique-almadies.sn',
      provider_type: 'prestataire_sante',
      status: 'pending',
      logo: null,
      description: 'Clinique privée spécialisée en chirurgie et soins d\'urgence. Équipe médicale qualifiée disponible 24h/24.',
      commission_rate: 7.00,
      user_id: 2,
      created_at: new Date('2024-12-20'),
      updated_at: new Date('2024-12-20'),
      deleted_at: null,
      user: {
        id: 2,
        first_name: 'Dr. Fatou',
        last_name: 'Sow',
        email: 'f.sow@clinique-almadies.sn'
      },
      transaction_count: 0,
      monthly_revenue: 0,
      last_transaction_at: null
    },
    {
      id: 3,
      structure_name: 'Orange Money Santé',
      address: 'Plateau, Dakar',
      phone: '+221 33 859 33 33',
      email: 'sante@orangemoney.sn',
      provider_type: 'service_finance',
      status: 'active',
      logo: null,
      description: 'Service de paiement mobile spécialisé dans les transactions de santé. Partenaire de confiance des professionnels de santé.',
      commission_rate: 2.50,
      user_id: 3,
      created_at: new Date('2024-03-10'),
      updated_at: new Date('2024-06-15'),
      deleted_at: null,
      user: {
        id: 3,
        first_name: 'Moussa',
        last_name: 'Ba',
        email: 'm.ba@orangemoney.sn'
      },
      transaction_count: 1850,
      monthly_revenue: 850000,
      last_transaction_at: new Date('2025-01-26')
    },
    {
      id: 4,
      structure_name: 'Pharmacie Centrale',
      address: 'Avenue Bourguiba, Dakar',
      phone: '+221 33 821 78 90',
      email: 'contact@pharmacie-centrale.sn',
      provider_type: 'prestataire_sante',
      status: 'active',
      logo: null,
      description: 'Pharmacie de référence avec large gamme de médicaments et produits pharmaceutiques. Service de livraison disponible.',
      commission_rate: 4.25,
      user_id: 4,
      created_at: new Date('2024-02-28'),
      updated_at: new Date('2024-05-20'),
      deleted_at: null,
      user: {
        id: 4,
        first_name: 'Aïcha',
        last_name: 'Ndoye',
        email: 'a.ndoye@pharmacie-centrale.sn'
      },
      transaction_count: 320,
      monthly_revenue: 450000,
      last_transaction_at: new Date('2025-01-24')
    },
    {
      id: 5,
      structure_name: 'Wave Health Pay',
      address: 'Mermoz, Dakar',
      phone: '+221 33 867 45 23',
      email: 'health@wave.sn',
      provider_type: 'service_finance',
      status: 'pending',
      logo: null,
      description: 'Solution de paiement innovante dédiée au secteur de la santé. Interface simple et sécurisée pour tous les acteurs.',
      commission_rate: 3.00,
      user_id: 5,
      created_at: new Date('2025-01-10'),
      updated_at: new Date('2025-01-10'),
      deleted_at: null,
      user: {
        id: 5,
        first_name: 'Omar',
        last_name: 'Sylla',
        email: 'o.sylla@wave.sn'
      },
      transaction_count: 0,
      monthly_revenue: 0,
      last_transaction_at: null
    },
    {
      id: 6,
      structure_name: 'Laboratoire Biolab',
      address: 'Plateau, Dakar',
      phone: '+221 33 842 15 67',
      email: 'info@biolab.sn',
      provider_type: 'prestataire_sante',
      status: 'inactive',
      logo: null,
      description: 'Laboratoire d\'analyses médicales moderne équipé des dernières technologies pour des résultats fiables et rapides.',
      commission_rate: 6.00,
      user_id: 6,
      created_at: new Date('2024-05-15'),
      updated_at: new Date('2024-11-30'),
      deleted_at: null,
      user: {
        id: 6,
        first_name: 'Khadija',
        last_name: 'Fall',
        email: 'k.fall@biolab.sn'
      },
      transaction_count: 156,
      monthly_revenue: 200000,
      last_transaction_at: new Date('2024-11-28')
    }
  ];

  constructor(
    private fb: FormBuilder,
    private dialog: MatDialog,
    private snackBar: MatSnackBar,
    private router: Router
  ) {
    this.searchForm = this.fb.group({
      searchTerm: ['']
    });

    this.filterForm = this.fb.group({
      provider_type: ['all'],
      status: ['all'],
      commissionMin: [''],
      commissionMax: [''],
      dateFrom: [''],
      dateTo: ['']
    });
  }

  // ========================
  // CYCLE DE VIE
  // ========================

  ngOnInit(): void {
    this.initializeData();
    this.setupSearch();
    this.setupFilters();
    this.calculateStats();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  // ========================
  // INITIALISATION DES DONNÉES
  // ========================

  initializeData(): void {
    this.allProviders = [...this.providers];
    this.filteredProviders = [...this.providers];
  }

  setupSearch(): void {
    this.searchForm.get('searchTerm')?.valueChanges
      .pipe(
        debounceTime(300),
        distinctUntilChanged(),
        takeUntil(this.destroy$)
      )
      .subscribe(() => {
        this.applyFilters();
      });
  }

  setupFilters(): void {
    this.filterForm.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => {
        this.applyFilters();
      });
  }

  calculateStats(): void {
    this.providerStats = ProviderUtils.calculateStats(this.filteredProviders);
  }

  // ========================
  // FILTRAGE & RECHERCHE
  // ========================

  applyFilters(): void {
    const searchTerm = this.searchForm.get('searchTerm')?.value || '';
    const filters = this.filterForm.value;

    let filtered = [...this.allProviders];

    // Appliquer le terme de recherche
    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(provider =>
        provider.structure_name.toLowerCase().includes(term) ||
        (provider.email && provider.email.toLowerCase().includes(term)) ||
        (provider.phone && provider.phone.toLowerCase().includes(term))
      );
    }

    // Appliquer les filtres
    filtered = ProviderUtils.filterProviders(filtered, {
      provider_type: filters.provider_type,
      status: filters.status,
      dateFrom: filters.dateFrom,
      dateTo: filters.dateTo
    });

    // Filtres de commission
    if (filters.commissionMin !== '' && filters.commissionMin !== null) {
      filtered = filtered.filter(p => p.commission_rate >= parseFloat(filters.commissionMin));
    }

    if (filters.commissionMax !== '' && filters.commissionMax !== null) {
      filtered = filtered.filter(p => p.commission_rate <= parseFloat(filters.commissionMax));
    }

    this.filteredProviders = filtered;
    this.calculateStats();
  }

  // ========================
  // ACTIONS PRINCIPALES
  // ========================

  addProvider(): void {
    console.log('Ouvrir le formulaire d\'ajout de prestataire');
    // const dialogRef = this.dialog.open(ProviderFormComponent, {
    //   width: '800px',
    //   data: { mode: 'create' }
    // });

    // dialogRef.afterClosed().subscribe(result => {
    //   if (result?.success) {
    //     this.showNotification('Prestataire ajouté avec succès', 'success');
    //     this.refreshData();
    //   }
    // });
  }

  refreshData(): void {
    this.isLoading = true;

    // Simulation du rechargement
    setTimeout(() => {
      this.initializeData();
      this.applyFilters();
      this.isLoading = false;
      this.showNotification('Données actualisées', 'success');
    }, 1500);
  }

  exportProviders(): void {
    this.isLoading = true;

    // Simulation de l'export
    setTimeout(() => {
      const dataStr = JSON.stringify(this.filteredProviders, null, 2);
      const dataUri = 'data:application/json;charset=utf-8,'+ encodeURIComponent(dataStr);

      const exportFileDefaultName = `prestataires_fajma_${new Date().toISOString().split('T')[0]}.json`;

      const linkElement = document.createElement('a');
      linkElement.setAttribute('href', dataUri);
      linkElement.setAttribute('download', exportFileDefaultName);
      linkElement.click();

      this.isLoading = false;
      this.showNotification('Export terminé avec succès', 'success');
    }, 2000);
  }

  // ========================
  // GESTION DES VUES ET FILTRES
  // ========================

  toggleFilters(): void {
    this.showFilters = !this.showFilters;
  }

  toggleViewMode(): void {
    this.viewMode = this.viewMode === 'cards' ? 'table' : 'cards';
  }

  clearFilters(): void {
    this.filterForm.reset({
      provider_type: 'all',
      status: 'all',
      commissionMin: '',
      commissionMax: '',
      dateFrom: '',
      dateTo: ''
    });
    this.searchForm.reset({ searchTerm: '' });
    this.applyFilters();
    this.showNotification('Filtres effacés', 'info');
  }

  // ========================
  // ACTIONS EN LOT
  // ========================

  bulkApprove(): void {
    if (this.selectedProviders.length === 0) {
      this.showNotification('Aucun prestataire sélectionné', 'warning');
      return;
    }

    const confirmed = confirm(
      `Approuver ${this.selectedProviders.length} prestataire(s) sélectionné(s) ?`
    );

    if (confirmed) {
      this.selectedProviders.forEach(provider => {
        if (provider.status === 'pending') {
          provider.status = 'active';
          provider.updated_at = new Date();
        }
      });

      this.selectedProviders = [];
      this.applyFilters();
      this.showNotification('Prestataires approuvés avec succès', 'success');
    }
  }

  bulkReject(): void {
    if (this.selectedProviders.length === 0) {
      this.showNotification('Aucun prestataire sélectionné', 'warning');
      return;
    }

    const confirmed = confirm(
      `Rejeter ${this.selectedProviders.length} prestataire(s) sélectionné(s) ?\n\n` +
      `Cette action supprimera définitivement ces demandes.`
    );

    if (confirmed) {
      const idsToDelete = this.selectedProviders.map(provider => provider.id);
      this.allProviders = this.allProviders.filter(provider => !idsToDelete.includes(provider.id));
      this.providers = this.providers.filter(provider => !idsToDelete.includes(provider.id));

      this.selectedProviders = [];
      this.applyFilters();
      this.showNotification('Demandes rejetées', 'warning');
    }
  }

  bulkDeactivate(): void {
    if (this.selectedProviders.length === 0) {
      this.showNotification('Aucun prestataire sélectionné', 'warning');
      return;
    }

    const confirmed = confirm(
      `Désactiver ${this.selectedProviders.length} prestataire(s) sélectionné(s) ?`
    );

    if (confirmed) {
      this.selectedProviders.forEach(provider => {
        if (provider.status === 'active') {
          provider.status = 'inactive';
          provider.updated_at = new Date();
        }
      });

      this.selectedProviders = [];
      this.applyFilters();
      this.showNotification('Prestataires désactivés', 'info');
    }
  }

  // ========================
  // GESTION DES ÉVÉNEMENTS
  // ========================

  onProviderAction(event: ProviderAction): void {
    const { type, provider } = event;

    switch (type) {
      case 'view':
        this.viewProviderDetails(provider);
        break;
      case 'edit':
        this.editProvider(provider);
        break;
      case 'approve':
        this.approveProvider(provider);
        break;
      case 'reject':
        this.rejectProvider(provider);
        break;
      case 'activate':
        this.activateProvider(provider);
        break;
      case 'deactivate':
        this.deactivateProvider(provider);
        break;
      case 'delete':
        this.deleteProvider(provider);
        break;
      default:
        console.warn('Action non reconnue:', type);
    }
  }

  onSelectionChange(selectedProviders: Provider[]): void {
    this.selectedProviders = selectedProviders;
  }

  onSelectAll(): void {
    if (this.selectedProviders.length === this.filteredProviders.length) {
      // Tout désélectionner
      this.selectedProviders = [];
    } else {
      // Tout sélectionner
      this.selectedProviders = [...this.filteredProviders];
    }
  }

  // ========================
  // ACTIONS INDIVIDUELLES
  // ========================

  private viewProviderDetails(provider: Provider): void {
    console.log('Voir détails du prestataire:', provider.structure_name);
    // Cette méthode sera gérée par le ProviderListComponent
  }

  private editProvider(provider: Provider): void {
    console.log('Éditer le prestataire:', provider.structure_name);
    // const dialogRef = this.dialog.open(ProviderFormComponent, {
    //   width: '800px',
    //   data: { mode: 'edit', provider: provider }
    // });

    // dialogRef.afterClosed().subscribe(result => {
    //   if (result?.success) {
    //     this.showNotification('Prestataire modifié avec succès', 'success');
    //     this.refreshData();
    //   }
    // });
  }

  private approveProvider(provider: Provider): void {
    const confirmed = confirm(
      `Approuver le prestataire "${provider.structure_name}" ?`
    );

    if (confirmed) {
      provider.status = 'active';
      provider.updated_at = new Date();
      this.applyFilters();
      this.showNotification('Prestataire approuvé avec succès', 'success');
    }
  }

  private rejectProvider(provider: Provider): void {
    const confirmed = confirm(
      `Rejeter le prestataire "${provider.structure_name}" ?\n\n` +
      `Cette action supprimera définitivement cette demande.`
    );

    if (confirmed) {
      this.allProviders = this.allProviders.filter(p => p.id !== provider.id);
      this.providers = this.providers.filter(p => p.id !== provider.id);
      this.applyFilters();
      this.showNotification('Demande rejetée', 'warning');
    }
  }

  private activateProvider(provider: Provider): void {
    provider.status = 'active';
    provider.updated_at = new Date();
    this.applyFilters();
    this.showNotification('Prestataire activé avec succès', 'success');
  }

  private deactivateProvider(provider: Provider): void {
    provider.status = 'inactive';
    provider.updated_at = new Date();
    this.applyFilters();
    this.showNotification('Prestataire désactivé', 'info');
  }

  private deleteProvider(provider: Provider): void {
    const confirmed = confirm(
      `⚠️ Supprimer définitivement le prestataire ?\n\n` +
      `${provider.structure_name}\n\n` +
      `Cette action est irréversible !`
    );

    if (confirmed) {
      this.allProviders = this.allProviders.filter(p => p.id !== provider.id);
      this.providers = this.providers.filter(p => p.id !== provider.id);
      this.applyFilters();
      this.showNotification('Prestataire supprimé', 'error');
    }
  }

  // ========================
  // NAVIGATION
  // ========================

  navigateToValidation(): void {
    this.router.navigate(['/providers/validation']);
  }

  navigateToStats(): void {
    this.router.navigate(['/providers/stats']);
  }

  // ========================
  // MÉTHODES UTILITAIRES
  // ========================

  formatCommission(commission: number): string {
    if (commission === 0) return '0%';
    return ProviderUtils.formatCommissionRate(commission / this.providerStats.total);
  }

  private showNotification(message: string, type: 'success' | 'error' | 'warning' | 'info'): void {
    this.snackBar.open(message, 'Fermer', {
      duration: 4000,
      horizontalPosition: 'end',
      verticalPosition: 'top',
      panelClass: [`fajma-snackbar-${type}`]
    });
  }

  // ========================
  // MÉTHODES DE RECHERCHE AVANCÉE
  // ========================

  searchProviderByName(name: string): Provider | undefined {
    return this.allProviders.find(provider => 
      provider.structure_name.toLowerCase().includes(name.toLowerCase())
    );
  }

  getProvidersByType(type: 'prestataire_sante' | 'service_finance'): Provider[] {
    return this.allProviders.filter(provider => provider.provider_type === type);
  }

  getProvidersByStatus(status: 'active' | 'inactive' | 'pending'): Provider[] {
    return this.allProviders.filter(provider => provider.status === status);
  }

  getTopProvidersByRevenue(limit: number = 5): Provider[] {
    return [...this.allProviders]
      .filter(provider => (provider.monthly_revenue || 0) > 0)
      .sort((a, b) => (b.monthly_revenue || 0) - (a.monthly_revenue || 0))
      .slice(0, limit);
  }

  getProvidersByCommissionRange(min: number, max: number): Provider[] {
    return this.allProviders.filter(provider => 
      provider.commission_rate >= min && provider.commission_rate <= max
    );
  }

  // ========================
  // ANALYTICS ET REPORTING
  // ========================

  getProviderGrowthStats(): any {
    const now = new Date();
    const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const thisMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const lastMonthProviders = this.allProviders.filter(p => 
      new Date(p.created_at) >= lastMonth && new Date(p.created_at) < thisMonth
    ).length;

    const thisMonthProviders = this.allProviders.filter(p => 
      new Date(p.created_at) >= thisMonth
    ).length;

    const growthRate = lastMonthProviders > 0 
      ? ((thisMonthProviders - lastMonthProviders) / lastMonthProviders) * 100 
      : 0;

    return {
      lastMonth: lastMonthProviders,
      thisMonth: thisMonthProviders,
      growthRate: growthRate.toFixed(1)
    };
  }

  getCommissionAnalytics(): any {
    const totalCommissionEarned = this.allProviders
      .filter(p => p.status === 'active')
      .reduce((sum, p) => sum + ((p.monthly_revenue || 0) * (p.commission_rate / 100)), 0);

    const averageCommissionRate = this.allProviders.length > 0
      ? this.allProviders.reduce((sum, p) => sum + p.commission_rate, 0) / this.allProviders.length
      : 0;

    const highestCommissionProvider = this.allProviders
      .reduce((max, p) => p.commission_rate > max.commission_rate ? p : max, this.allProviders[0]);

    return {
      totalEarned: totalCommissionEarned,
      averageRate: averageCommissionRate.toFixed(2),
      highestProvider: highestCommissionProvider
    };
  }

  // ========================
  // EXPORT ET IMPORT
  // ========================

  exportFilteredProviders(): void {
    const exportData = {
      providers: this.filteredProviders,
      stats: this.providerStats,
      filters: this.filterForm.value,
      searchTerm: this.searchForm.get('searchTerm')?.value,
      exportDate: new Date().toISOString(),
      totalProviders: this.allProviders.length
    };

    const dataStr = JSON.stringify(exportData, null, 2);
    const dataUri = 'data:application/json;charset=utf-8,'+ encodeURIComponent(dataStr);
    const fileName = `prestataires_fajma_filtered_${new Date().toISOString().split('T')[0]}.json`;

    const linkElement = document.createElement('a');
    linkElement.setAttribute('href', dataUri);
    linkElement.setAttribute('download', fileName);
    linkElement.click();

    this.showNotification('Données filtrées exportées', 'success');
  }

  exportProvidersByType(type: 'prestataire_sante' | 'service_finance'): void {
    const providersByType = this.getProvidersByType(type);
    const typeLabel = type === 'prestataire_sante' ? 'prestataires_sante' : 'services_finance';

    const exportData = {
      providers: providersByType,
      type: type,
      count: providersByType.length,
      exportDate: new Date().toISOString()
    };

    const dataStr = JSON.stringify(exportData, null, 2);
    const dataUri = 'data:application/json;charset=utf-8,'+ encodeURIComponent(dataStr);
    const fileName = `${typeLabel}_${new Date().toISOString().split('T')[0]}.json`;

    const linkElement = document.createElement('a');
    linkElement.setAttribute('href', dataUri);
    linkElement.setAttribute('download', fileName);
    linkElement.click();

    this.showNotification(`${typeLabel} exportés avec succès`, 'success');
  }

  // ========================
  // MÉTHODES DE VALIDATION ET CONTRÔLE
  // ========================

  validateProviderData(provider: Partial<Provider>): { isValid: boolean; errors: string[] } {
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

    if (!provider.commission_rate || provider.commission_rate < 0 || provider.commission_rate > 100) {
      errors.push('Le taux de commission doit être entre 0 et 100%');
    }

    if (provider.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(provider.email)) {
      errors.push('L\'email n\'est pas valide');
    }

    if (provider.phone && !/^(\+221|221)?\s*([0-9]{2}\s*){4}[0-9]{2}$/.test(provider.phone.replace(/\s/g, ''))) {
      errors.push('Le numéro de téléphone sénégalais n\'est pas valide');
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  checkDuplicateProvider(structureName: string, email?: string): boolean {
    return this.allProviders.some(provider => 
      provider.structure_name.toLowerCase() === structureName.toLowerCase() ||
      (email && provider.email?.toLowerCase() === email.toLowerCase())
    );
  }

  // ========================
  // MÉTHODES DE PERFORMANCE ET OPTIMISATION
  // ========================

  trackProviderById(index: number, provider: Provider): number {
    return provider.id;
  }

  preloadProviderDetails(providerId: number): void {
    // Précharger les données détaillées d'un prestataire
    const provider = this.allProviders.find(p => p.id === providerId);
    if (provider) {
      console.log('Préchargement des détails pour:', provider.structure_name);
      // Ici, en production, vous feriez un appel API pour précharger les données
    }
  }

  // ========================
  // MÉTHODES DE DEBUGGING ET DÉVELOPPEMENT
  // ========================

  logCurrentState(): void {
    console.group('🏥 État actuel de ProvidersFajmaComponent');
    console.log('📊 Statistiques:', this.providerStats);
    console.log('🔍 Prestataires filtrés:', this.filteredProviders.length);
    console.log('✅ Prestataires sélectionnés:', this.selectedProviders.length);
    console.log('⚙️ Filtres actifs:', this.filterForm.value);
    console.log('🔎 Terme de recherche:', this.searchForm.get('searchTerm')?.value);
    console.log('👁️ Mode d\'affichage:', this.viewMode);
    console.groupEnd();
  }

  generateTestData(): void {
    // Méthode pour générer des données de test supplémentaires
    console.log('Génération de données de test...');
    
    const testProviders: Provider[] = [
      {
        id: 100,
        structure_name: 'Centre Médical Test',
        address: 'Test Address, Dakar',
        phone: '+221 33 000 00 00',
        email: 'test@medical.sn',
        provider_type: 'prestataire_sante',
        status: 'pending',
        logo: null,
        description: 'Centre médical de test pour démonstration',
        commission_rate: 5.0,
        user_id: 100,
        created_at: new Date(),
        updated_at: new Date(),
        deleted_at: null,
        user: {
          id: 100,
          first_name: 'Dr. Test',
          last_name: 'User',
          email: 'test@medical.sn'
        },
        transaction_count: 0,
        monthly_revenue: 0,
        last_transaction_at: null
      }
    ];

    this.allProviders = [...this.allProviders, ...testProviders];
    this.providers = [...this.providers, ...testProviders];
    this.applyFilters();
    this.showNotification('Données de test ajoutées', 'info');
  }

  resetToDefaultData(): void {
    // Réinitialiser aux données par défaut
    this.providers = this.providers.filter(p => p.id < 100); // Enlever les données de test
    this.allProviders = [...this.providers];
    this.selectedProviders = [];
    this.applyFilters();
    this.showNotification('Données réinitialisées', 'info');
  }
}