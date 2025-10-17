// src/app/features/providers-fajma/providers-fajma.component.ts
import { Component, Input, OnInit, OnDestroy, ViewEncapsulation } from '@angular/core';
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
import { MatSnackBarModule } from '@angular/material/snack-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import Swal from 'sweetalert2';
import { Router, ActivatedRoute } from '@angular/router';
import { Subject, forkJoin, of, firstValueFrom } from 'rxjs';
import { debounceTime, distinctUntilChanged, takeUntil, catchError, finalize, map } from 'rxjs/operators';

import { ProviderService } from './services/provider.service';
import { Provider, ProviderType, ProviderStatus, ProviderStats, ProviderUtils } from '../../core/models/provider';
import { ProviderListComponent, ViewMode, ProviderAction } from './components/provider-list/provider-list.component';
import { ProviderFormComponent } from './components/provider-form/provider-form.component';
import { ProviderDetailComponent } from './components/provider-detail/provider-detail.component';

export type ProviderMode = 'active' | 'inactive' | 'archived';

@Component({
  selector: 'app-providers-fajma',
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  imports: [
    CommonModule, FormsModule, ReactiveFormsModule, MatCardModule, MatButtonModule,
    MatIconModule, MatInputModule, MatFormFieldModule, MatSelectModule, MatDialogModule,
    MatTooltipModule, MatDatepickerModule, MatNativeDateModule, MatSnackBarModule,
    MatProgressSpinnerModule, ProviderListComponent
  ],
  templateUrl: './providers-fajma.component.html',
  styleUrls: ['./providers-fajma.component.css']
})
export class ProvidersFajmaComponent implements OnInit, OnDestroy {
  @Input() mode: ProviderMode = 'active';
  private destroy$ = new Subject<void>();

  searchForm: FormGroup;
  filterForm: FormGroup;
  isLoading = false;
  showFilters = false;
  viewMode: ViewMode = 'cards';
  currentUserRole: 'admin' | 'manager' | 'viewer' = 'admin';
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

  constructor(
    private fb: FormBuilder,
    private dialog: MatDialog,
    private route: ActivatedRoute,
    public router: Router,
    private providerService: ProviderService
  ) {
    this.searchForm = this.fb.group({ searchTerm: [''] });
    this.filterForm = this.fb.group({
      provider_type: ['all'],
      status: ['all'],
      commissionMin: [''],
      commissionMax: [''],
      dateFrom: [''],
      dateTo: ['']
    });
  }
  ngOnInit(): void {
    this.detectModeFromRoute();
    this.loadProvidersBasedOnMode();
    this.setupSearch();
    this.setupFilters();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private loadProvidersBasedOnMode(): void {
    switch(this.mode) {
      case 'inactive': this.loadInactiveProviders(); break;
      case 'archived': this.loadArchivedProviders(); break;
      default: this.loadProviders(); break;
    }
  }
  private detectModeFromRoute(): void {
  const url = this.router.url;

  if (url.includes('/providers/inactive')) {
    this.mode = 'inactive';
  } else if (url.includes('/providers/archived')) {
    this.mode = 'archived';
  } else {
    this.mode = 'active';
  }

  console.log('Mode détecté:', this.mode, 'pour URL:', url);
}

  handleNavigationRequest(target: 'active' | 'inactive' | 'archived'): void {
  switch(target) {
    case 'active':
      this.router.navigate(['/providers']);
      break;
    case 'inactive':
      this.getInactive();
      break;
    case 'archived':
      this.getTrashed();
      break;
  }
}

  loadProviders(): void {
    this.isLoading = true;
    forkJoin({
      allProviders: this.providerService.getProviders(),
      healthProviders: this.providerService.getHealthProviders(),
      financialServices: this.providerService.getFinancialServices()
    }).pipe(
      takeUntil(this.destroy$),
      catchError(error => {
        console.error('Erreur lors du chargement des prestataires:', error);
        this.showNotificationSwal('Erreur', 'Erreur lors du chargement des données', 'error');
        return of({ allProviders: [], healthProviders: [], financialServices: [] });
      }),
      finalize(() => { this.isLoading = false; })
    ).subscribe(({ allProviders }) => {
      this.allProviders = allProviders ?? [];
      this.filteredProviders = [...this.allProviders];
      this.calculateStats();
      this.showNotificationSwal('Succès', 'Données chargées avec succès', 'success');
    });
  }

  private loadInactiveProviders(): void {
    this.isLoading = true;
    this.providerService.getInactifsProviders().pipe(
      map(providers => providers.filter(p => p.status === 'inactive')),
      takeUntil(this.destroy$),
      catchError(error => {
        console.error('Erreur lors du chargement des prestataires inactifs:', error);
        this.showNotificationSwal('Erreur', 'Erreur lors du chargement des données', 'error');
        return of([]);
      }),
      finalize(() => { this.isLoading = false; })
    ).subscribe(providers => {
      this.allProviders = providers;
      this.filteredProviders = [...this.allProviders];
      this.calculateStats();
      this.showNotificationSwal('Succès', 'Prestataires inactifs chargés', 'success');
    });
  }

  private loadArchivedProviders(): void {
    this.isLoading = true;
    this.providerService.getTrashed().pipe(
      takeUntil(this.destroy$),
      catchError(error => {
        console.error('Erreur lors du chargement des prestataires archivés:', error);
        this.showNotificationSwal('Erreur', 'Erreur lors du chargement des données', 'error');
        return of([]);
      }),
      finalize(() => { this.isLoading = false; })
    ).subscribe(providers => {
      this.allProviders = providers;
      this.filteredProviders = [...this.allProviders];
      this.calculateStats();
      this.showNotificationSwal('Succès', 'Prestataires archivés chargés', 'success');
    });
  }

  refreshData(): void {
    this.selectedProviders = [];
    this.loadProvidersBasedOnMode();
    this.showNotificationSwal('Actualisation', 'Données mises à jour', 'info');
  }

  setupSearch(): void {
    this.searchForm.get('searchTerm')?.valueChanges
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntil(this.destroy$))
      .subscribe(() => this.applyFilters());
  }

  setupFilters(): void {
    this.filterForm.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => this.applyFilters());
  }

  calculateStats(): void {
    this.providerStats = ProviderUtils.calculateStats(this.filteredProviders);
  }

  applyFilters(): void {
    const rawSearch = (this.searchForm.get('searchTerm')?.value ?? '').toString();
    const searchTerm = rawSearch.trim().toLowerCase();
    const filters = this.filterForm.value as {
      provider_type: 'all' | ProviderType;
      status: 'all' | ProviderStatus;
      commissionMin: string | number | null;
      commissionMax: string | number | null;
      dateFrom: Date | '' | null;
      dateTo: Date | '' | null;
    };

    let filtered = [...this.allProviders];

    if (searchTerm) {
      filtered = filtered.filter(p => {
        const name = p.structure_name?.toLowerCase() ?? '';
        const email = p.email?.toLowerCase() ?? '';
        const phone = (p.phone ?? '').toString().toLowerCase();
        return name.includes(searchTerm) || email.includes(searchTerm) || phone.includes(searchTerm);
      });
    }

    filtered = ProviderUtils.filterProviders(filtered, {
      provider_type: filters.provider_type,
      status: filters.status,
      dateFrom: filters.dateFrom || undefined,
      dateTo: filters.dateTo || undefined,
    });

    const min = filters.commissionMin === '' || filters.commissionMin == null ? null : Number(filters.commissionMin);
    const max = filters.commissionMax === '' || filters.commissionMax == null ? null : Number(filters.commissionMax);

    if (!Number.isNaN(min as number) && min != null) {
      filtered = filtered.filter(p => (p.commission_rate ?? 0) >= (min as number));
    }
    if (!Number.isNaN(max as number) && max != null) {
      filtered = filtered.filter(p => (p.commission_rate ?? 0) <= (max as number));
    }

    this.filteredProviders = filtered;
    this.calculateStats();
  }

  
  addProvider(): void {
    if (this.mode !== 'active') {
      this.showNotificationSwal('Action non autorisée', 'Ajout uniquement possible dans la vue active', 'warning');
      return;
    }
    const dialogRef = this.dialog.open(ProviderFormComponent, {
      width: '90vw',
      maxWidth: '800px',
      disableClose: true,
      panelClass: 'fajma-dialog',
      data: { mode: 'create' as const, provider: null }
    });
    dialogRef.afterClosed().subscribe((created: Provider | null) => {
      if (!created) return;
      this.allProviders = [created, ...this.allProviders];
      this.applyFilters();
      this.showNotificationSwal('Succès', 'Prestataire créé avec succès', 'success');
    });
  }

  exportProviders(): void {
    this.isLoading = true;
    try {
      const dataStr = JSON.stringify(this.filteredProviders, null, 2);
      const dataUri = 'data:application/json;charset=utf-8,' + encodeURIComponent(dataStr);
      const modeLabel = this.mode === 'archived' ? 'archives' : this.mode === 'inactive' ? 'inactifs' : 'actifs';
      const exportFileDefaultName = `prestataires_${modeLabel}_${new Date().toISOString().split('T')[0]}.json`;
      const linkElement = document.createElement('a');
      linkElement.setAttribute('href', dataUri);
      linkElement.setAttribute('download', exportFileDefaultName);
      linkElement.click();
      this.showNotificationSwal('Export terminé', 'Le fichier JSON a été téléchargé', 'success');
    } catch (e) {
      console.error(e);
      this.showNotificationSwal('Erreur', 'Erreur pendant l\'export', 'error');
    } finally {
      this.isLoading = false;
    }
  }

  toggleFilters(): void {
    this.showFilters = !this.showFilters;
  }

  toggleViewMode(): void {
    this.viewMode = this.viewMode === 'cards' ? 'table' : 'cards';
    this.showNotificationSwal('Vue changée', `Affichage en ${this.viewMode === 'cards' ? 'cartes' : 'tableau'}`, 'info');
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
    this.showNotificationSwal('Filtres effacés', 'Tous les filtres ont été réinitialisés', 'success');
  }

 async bulkArchive(): Promise<void> {
  if (this.mode === 'archived') {
    this.showNotificationSwal('Action non disponible', 'Les prestataires sont déjà archivés', 'warning');
    return;
  }
  if (this.selectedProviders.length === 0) {
    this.showNotificationSwal('Aucun élément', 'Aucun prestataire sélectionné', 'warning');
    return;
  }

  const result = await Swal.fire({
    title: 'Archiver les prestataires',
    html: `<div style="text-align:center;padding:10px 0;">
      <div style="font-size:3rem;margin-bottom:10px;color:#ff9800;">📦</div>
      <p>Archiver <strong>${this.selectedProviders.length}</strong> prestataire(s) ?</p>
      <div style="background:#fff3e0;padding:10px;border-radius:8px;margin-top:10px;">
        <small>Ils seront déplacés vers les archives.</small>
      </div></div>`,
    confirmButtonText: 'Archiver',
    cancelButtonText: 'Annuler',
    showCancelButton: true,
    focusCancel: true,
    icon: 'warning',
    customClass: {
      popup: 'fajma-swal-popup',
      title: 'fajma-swal-title',
      confirmButton: 'fajma-btn-accent fajma-swal-confirm',
      cancelButton: 'fajma-btn-primary fajma-swal-cancel'
    },
    showLoaderOnConfirm: true,
    allowOutsideClick: () => !Swal.isLoading(),
    preConfirm: async () => {
      try {
        const archiveRequests = this.selectedProviders.map(p => this.providerService.deleteProvider(p.id));
        
        const results = await firstValueFrom(
          forkJoin(archiveRequests).pipe(
            takeUntil(this.destroy$),
            catchError(error => {
              console.error('Erreur:', error);
              Swal.showValidationMessage(`Erreur: ${error.message || 'Impossible d\'archiver certains prestataires'}`);
              return of(null);
            })
          )
        );
        
        return results;
      } catch (error) {
        Swal.showValidationMessage('Erreur lors de l\'archivage en lot');
        return null;
      }
    }
  });

  if (result.isConfirmed && result.value) {
    // Supprimer les prestataires archivés de la liste
    const idsToRemove = this.selectedProviders.map(p => p.id);
    this.allProviders = this.allProviders.filter(p => !idsToRemove.includes(p.id));
    this.applyFilters();
    this.calculateStats();
    
    this.selectedProviders = [];
    this.showNotificationSwal('Archivés', `${idsToRemove.length} prestataire(s) archivé(s)`, 'success');
  }
}

 async bulkRestore(): Promise<void> {
  if (this.mode !== 'archived') {
    this.showNotificationSwal('Action non disponible', 'Restauration uniquement possible pour les archives', 'warning');
    return;
  }
  if (this.selectedProviders.length === 0) {
    this.showNotificationSwal('Aucun élément', 'Aucun prestataire sélectionné', 'warning');
    return;
  }

  const result = await Swal.fire({
    title: 'Restaurer les prestataires',
    html: `<div style="text-align:center;padding:10px 0;">
      <div style="font-size:3rem;margin-bottom:10px;">♻️</div>
      <p>Restaurer <strong>${this.selectedProviders.length}</strong> prestataire(s) ?</p>
      <div style="background:#e8f5e9;padding:10px;border-radius:8px;margin-top:10px;">
        <small>Ils redeviendront actifs.</small>
      </div></div>`,
    confirmButtonText: 'Restaurer',
    cancelButtonText: 'Annuler',
    showCancelButton: true,
    focusCancel: false,
    icon: 'question',
    customClass: {
      popup: 'fajma-swal-popup',
      title: 'fajma-swal-title',
      confirmButton: 'fajma-btn-primary fajma-swal-confirm',
      cancelButton: 'fajma-btn-primary fajma-swal-cancel'
    },
    showLoaderOnConfirm: true,
    allowOutsideClick: () => !Swal.isLoading(),
    preConfirm: async () => {
      try {
        const restoreRequests = this.selectedProviders.map(p => this.providerService.restore(p.id));
        
        const results = await firstValueFrom(
          forkJoin(restoreRequests).pipe(
            takeUntil(this.destroy$),
            catchError(error => {
              console.error('Erreur:', error);
              Swal.showValidationMessage(`Erreur: ${error.message || 'Impossible de restaurer certains prestataires'}`);
              return of(null);
            })
          )
        );
        
        return results;
      } catch (error) {
        Swal.showValidationMessage('Erreur lors de la restauration en lot');
        return null;
      }
    }
  });

  if (result.isConfirmed && result.value) {
    // Supprimer les prestataires restaurés de la liste des archives
    const idsToRemove = this.selectedProviders.map(p => p.id);
    this.allProviders = this.allProviders.filter(p => !idsToRemove.includes(p.id));
    this.applyFilters();
    this.calculateStats();
    
    this.selectedProviders = [];
    this.showNotificationSwal('Restaurés', `${idsToRemove.length} prestataire(s) restauré(s)`, 'success');
  }
}
  
  
  
  async bulkForceDelete(): Promise<void> {
  if (this.mode !== 'archived') {
    this.showNotificationSwal('Action non disponible', 'Suppression définitive uniquement possible pour les archives', 'warning');
    return;
  }
  if (this.selectedProviders.length === 0) {
    this.showNotificationSwal('Aucun élément', 'Aucun prestataire sélectionné', 'warning');
    return;
  }

  const result = await Swal.fire({
    title: 'Suppression définitive',
    html: `<div style="text-align:center;padding:10px 0;">
      <div style="font-size:3rem;margin-bottom:10px;color:#f44336;">⚠️</div>
      <p>Supprimer définitivement <strong>${this.selectedProviders.length}</strong> prestataire(s) ?</p>
      <div style="background:#ffebee;padding:15px;border-radius:8px;margin-top:10px;">
        <strong style="color:#d32f2f;">ATTENTION :</strong><br>
        <small>Cette action est <strong>IRRÉVERSIBLE</strong>.<br>
        Toutes les données seront perdues à jamais.</small>
      </div></div>`,
    confirmButtonText: 'Supprimer définitivement',
    cancelButtonText: 'Annuler',
    showCancelButton: true,
    focusCancel: true,
    icon: 'warning',
    customClass: {
      popup: 'fajma-swal-popup',
      title: 'fajma-swal-title',
      confirmButton: 'fajma-btn-accent fajma-swal-confirm',
      cancelButton: 'fajma-btn-primary fajma-swal-cancel'
    },
    showLoaderOnConfirm: true,
    allowOutsideClick: () => !Swal.isLoading(),
    preConfirm: async () => {
      try {
        const deleteRequests = this.selectedProviders.map(p => this.providerService.forceDelete(p.id));
        
        const results = await firstValueFrom(
          forkJoin(deleteRequests).pipe(
            takeUntil(this.destroy$),
            catchError(error => {
              console.error('Erreur:', error);
              Swal.showValidationMessage(`Erreur: ${error.message || 'Impossible de supprimer certains prestataires'}`);
              return of(null);
            })
          )
        );
        
        return results;
      } catch (error) {
        Swal.showValidationMessage('Erreur lors de la suppression définitive');
        return null;
      }
    }
  });

  if (result.isConfirmed && result.value) {
    // Supprimer les prestataires de la liste des archives
    const idsToRemove = this.selectedProviders.map(p => p.id);
    this.allProviders = this.allProviders.filter(p => !idsToRemove.includes(p.id));
    this.applyFilters();
    this.calculateStats();
    
    this.selectedProviders = [];
    this.showNotificationSwal('Suppression définitive', `${this.selectedProviders.length} prestataire(s) définitivement supprimé(s)`, 'error');
  }
}

 async bulkDeactivate(): Promise<void> {
  if (this.mode !== 'active') {
    this.showNotificationSwal('Action non disponible', 'Désactivation uniquement possible dans la vue active', 'warning');
    return;
  }
  if (this.selectedProviders.length === 0) {
    this.showNotificationSwal('Aucun élément', 'Aucun prestataire sélectionné', 'warning');
    return;
  }

  const activeProviders = this.selectedProviders.filter(p => p.status === 'active');
  if (activeProviders.length === 0) {
    this.showNotificationSwal('Info', 'Aucun prestataire actif à désactiver', 'info');
    return;
  }

  const result = await Swal.fire({
    title: 'Désactiver les prestataires',
    html: `<div style="text-align:center;padding:10px 0;">
      <div style="font-size:3rem;margin-bottom:10px;color:#ff9800;">🚫</div>
      <p>Désactiver <strong>${activeProviders.length}</strong> prestataire(s) ?</p>
      </div>`,
    confirmButtonText: 'Désactiver',
    cancelButtonText: 'Annuler',
    showCancelButton: true,
    focusCancel: true,
    icon: 'warning',
    customClass: {
      popup: 'fajma-swal-popup',
      title: 'fajma-swal-title',
      confirmButton: 'fajma-btn-accent fajma-swal-confirm',
      cancelButton: 'fajma-btn-primary fajma-swal-cancel'
    },
    showLoaderOnConfirm: true,
    allowOutsideClick: () => !Swal.isLoading(),
    preConfirm: async () => {
      try {
        const deactivationRequests = activeProviders.map(p => this.providerService.deactivate(p.id));
        
        const results = await firstValueFrom(
          forkJoin(deactivationRequests).pipe(
            takeUntil(this.destroy$),
            catchError(error => {
              console.error('Erreur:', error);
              Swal.showValidationMessage(`Erreur: ${error.message || 'Impossible de désactiver certains prestataires'}`);
              return of(null);
            })
          )
        );
        
        return results;
      } catch (error) {
        Swal.showValidationMessage('Erreur lors de la désactivation en lot');
        return null;
      }
    }
  });

  if (result.isConfirmed && result.value) {
    // Supprimer les prestataires désactivés de la liste
    const idsToRemove = activeProviders.map(p => p.id);
    this.allProviders = this.allProviders.filter(p => !idsToRemove.includes(p.id));
    this.applyFilters();
    this.calculateStats();
    
    this.selectedProviders = [];
    this.showNotificationSwal('Terminé', `${activeProviders.length} prestataire(s) désactivé(s)`, 'info');
  }
}

async bulkActivate(): Promise<void> {
  if (this.mode !== 'inactive') {
    this.showNotificationSwal('Action non disponible', 'Activation uniquement possible pour les inactifs', 'warning');
    return;
  }
  if (this.selectedProviders.length === 0) {
    this.showNotificationSwal('Aucun élément', 'Aucun prestataire sélectionné', 'warning');
    return;
  }

  const result = await Swal.fire({
    title: 'Activer les prestataires',
    html: `<div style="text-align:center;padding:10px 0;">
      <div style="font-size:3rem;margin-bottom:10px;">✅</div>
      <p>Activer <strong>${this.selectedProviders.length}</strong> prestataire(s) ?</p>
      <div style="background:#e8f5e9;padding:10px;border-radius:8px;margin-top:10px;">
        <small>Ils passeront au statut actif.</small>
      </div></div>`,
    confirmButtonText: 'Activer',
    cancelButtonText: 'Annuler',
    showCancelButton: true,
    focusCancel: false,
    icon: 'question',
    customClass: {
      popup: 'fajma-swal-popup',
      title: 'fajma-swal-title',
      confirmButton: 'fajma-btn-primary fajma-swal-confirm',
      cancelButton: 'fajma-btn-primary fajma-swal-cancel'
    },
    showLoaderOnConfirm: true,
    allowOutsideClick: () => !Swal.isLoading(),
    preConfirm: async () => {
      try {
        const activateRequests = this.selectedProviders.map(p => this.providerService.activate(p.id));
        
        const results = await firstValueFrom(
          forkJoin(activateRequests).pipe(
            takeUntil(this.destroy$),
            catchError(error => {
              console.error('Erreur:', error);
              Swal.showValidationMessage(`Erreur: ${error.message || 'Impossible d\'activer certains prestataires'}`);
              return of(null);
            })
          )
        );
        
        return results;
      } catch (error) {
        Swal.showValidationMessage('Erreur lors de l\'activation en lot');
        return null;
      }
    }
  });

  if (result.isConfirmed && result.value) {
    // Supprimer les prestataires activés de la liste des inactifs
    const idsToRemove = this.selectedProviders.map(p => p.id);
    this.allProviders = this.allProviders.filter(p => !idsToRemove.includes(p.id));
    this.applyFilters();
    this.calculateStats();
    
    this.selectedProviders = [];
    this.showNotificationSwal('Activés', `${idsToRemove.length} prestataire(s) activé(s)`, 'success');
  }
}



  onProviderAction(event: ProviderAction): void {
    const { type, provider } = event;
    switch (type) {
      case 'view': this.viewProviderDetails(provider); break;
      case 'edit': this.editProvider(provider); break;
      case 'activate': this.activateProvider(provider); break;
      case 'deactivate': this.deactivateProvider(provider); break;
      case 'delete': this.archiveProvider(provider); break;
      case 'restore': this.restoreProvider(provider); break;
      case 'forceDelete': this.forceDeleteProvider(provider); break;
      default: console.warn('Action non reconnue:', type);
    }
  }

  onSelectionChange(selectedProviders: Provider[]): void {
    this.selectedProviders = selectedProviders ?? [];
  }

  onSelectAll(): void {
    if (this.selectedProviders.length === this.filteredProviders.length) {
      this.selectedProviders = [];
    } else {
      this.selectedProviders = [...this.filteredProviders];
    }
  }

  private viewProviderDetails(provider: Provider): void {
  const dialogRef = this.dialog.open(ProviderDetailComponent, {
    width: '90vw',
    maxWidth: '960px',
    maxHeight: '90vh',
    panelClass: 'fajma-dialog',
    data: {
      provider: provider,
      context: this.mode // Passe le contexte actuel (active, inactive, etc.)
    }
  });

  dialogRef.afterClosed().subscribe(result => {
    if (!result || !result.provider) {
      return; // L'utilisateur a fermé la modale sans action
    }

    // Gère l'action demandée par la modale
    switch (result.type) {
      case 'edit':
        this.editProvider(result.provider);
        break;
      case 'activate':
        this.activateProvider(result.provider);
        break;
      case 'deactivate':
        this.deactivateProvider(result.provider);
        break;
      case 'delete':
        this.archiveProvider(result.provider);
        break;
    }
  });
}

  public editProvider(provider: Provider): void {
    const dialogRef = this.dialog.open(ProviderFormComponent, {
      width: '90vw',
      maxWidth: '800px',
      disableClose: true,
      panelClass: 'fajma-dialog',
      data: { mode: 'edit' as const, providerId: provider.id, provider }
    });
    dialogRef.afterClosed().subscribe((updated: Provider | null) => {
      if (!updated) return;
      const idx = this.allProviders.findIndex(p => p.id === updated.id);
      if (idx > -1) {
        this.allProviders = [...this.allProviders.slice(0, idx), updated, ...this.allProviders.slice(idx + 1)];
        this.applyFilters();
      }
      this.showNotificationSwal('Succès', 'Prestataire mis à jour avec succès', 'success');
    });
  }

  private async activateProvider(provider: Provider): Promise<void> {
  const result = await Swal.fire({
    title: 'Activer le prestataire',
    html: `<div style="text-align:center;padding:10px 0;">
      <div style="font-size:3rem;margin-bottom:10px;">✅</div>
      <p>Activer <strong>${provider.structure_name}</strong> ?</p></div>`,
    confirmButtonText: 'Activer',
    cancelButtonText: 'Annuler',
    showCancelButton: true,
    focusCancel: false,
    icon: 'question',
    customClass: {
      popup: 'fajma-swal-popup',
      title: 'fajma-swal-title',
      confirmButton: 'fajma-btn-primary fajma-swal-confirm',
      cancelButton: 'fajma-btn-primary fajma-swal-cancel'
    },
    showLoaderOnConfirm: true,
    allowOutsideClick: () => !Swal.isLoading(),
    preConfirm: async () => {
      try {
        const updated = await firstValueFrom(
          this.providerService.activate(provider.id).pipe(
            takeUntil(this.destroy$),
            catchError(error => {
              console.error('Erreur:', error);
              Swal.showValidationMessage(`Erreur: ${error.message || 'Impossible d\'activer'}`);
              return of(null);
            })
          )
        );
        return updated;
      } catch (error) {
        Swal.showValidationMessage(`Erreur lors de l'activation`);
        return null;
      }
    }
  });

  if (result.isConfirmed && result.value) {
    // Suppression du prestataire de la liste des inactifs (car activé)
    const index = this.allProviders.findIndex(p => p.id === provider.id);
    if (index > -1) {
      this.allProviders.splice(index, 1);
      this.applyFilters();
      this.calculateStats();
    }
    this.showNotificationSwal('Prestataire activé', 'Opération réussie', 'success');
  }
}

  private async deactivateProvider(provider: Provider): Promise<void> {
    const result = await Swal.fire({
      title: 'Désactiver le prestataire',
      html: `<div style="text-align:center;padding:10px 0;">
        <div style="font-size:3rem;margin-bottom:10px;color:#ff9800;">🚫</div>
        <p>Désactiver <strong>${provider.structure_name}</strong> ?</p></div>`,
      confirmButtonText: 'Désactiver',
      cancelButtonText: 'Annuler',
      showCancelButton: true,
      focusCancel: true,
      icon: 'warning',
      customClass: {
        popup: 'fajma-swal-popup',
        title: 'fajma-swal-title',
        confirmButton: 'fajma-btn-accent fajma-swal-confirm',
        cancelButton: 'fajma-btn-primary fajma-swal-cancel'
      },
      showLoaderOnConfirm: true,
      allowOutsideClick: () => !Swal.isLoading(),
      preConfirm: async () => {
        try {
          const updated = await firstValueFrom(
            this.providerService.deactivate(provider.id).pipe(
              takeUntil(this.destroy$),
              catchError(error => {
                console.error('Erreur:', error);
                Swal.showValidationMessage(`Erreur: ${error.message || 'Impossible de désactiver'}`);
                return of(null);
              })
            )
          );
          return updated;
        } catch (error) {
          Swal.showValidationMessage(`Erreur lors de la désactivation`);
          return null;
        }
      }
    });
    if (result.isConfirmed && result.value) {
      const index = this.allProviders.findIndex(p => p.id === provider.id);
      if (index > -1) {
        this.allProviders.splice(index, 1);
        this.applyFilters();
        this.calculateStats();
      }
      this.showNotificationSwal('Prestataire désactivé', 'Opération réussie', 'info');
    }
  }

 private async archiveProvider(provider: Provider): Promise<void> {
  const result = await Swal.fire({
    title: 'Archiver le prestataire',
    html: `<div style="text-align:center;padding:10px 0;">
      <div style="font-size:3rem;margin-bottom:10px;color:#ff9800;">📦</div>
      <p>Archiver <strong>${provider.structure_name}</strong> ?</p>
      <div style="background:#fff3e0;padding:10px;border-radius:8px;margin-top:10px;">
        <small>Le prestataire sera déplacé dans les archives.</small>
      </div></div>`,
    confirmButtonText: 'Archiver',
    cancelButtonText: 'Annuler',
    showCancelButton: true,
    focusCancel: true,
    icon: 'warning',
    customClass: {
      popup: 'fajma-swal-popup',
      title: 'fajma-swal-title',
      confirmButton: 'fajma-btn-accent fajma-swal-confirm',
      cancelButton: 'fajma-btn-primary fajma-swal-cancel'
    },
    showLoaderOnConfirm: true,
    allowOutsideClick: () => !Swal.isLoading(),
    preConfirm: async () => {
      try {
        const result = await firstValueFrom(
          this.providerService.deleteProvider(provider.id).pipe(
            takeUntil(this.destroy$),
            catchError(error => {
              console.error('Erreur:', error);
              Swal.showValidationMessage(`Erreur: ${error.message || 'Impossible d\'archiver'}`);
              return of(null);
            })
          )
        );
        return result;
      } catch (error) {
        Swal.showValidationMessage(`Erreur lors de l'archivage`);
        return null;
      }
    }
  });

  if (result.isConfirmed && result.value) {
    // Suppression du prestataire de la liste locale (car archivé)
    const index = this.allProviders.findIndex(p => p.id === provider.id);
    if (index > -1) {
      this.allProviders.splice(index, 1);
      this.applyFilters();
      this.calculateStats();
    }
    this.showNotificationSwal('Prestataire archivé', 'Archivage réussi', 'success');
  }
}

private async restoreProvider(provider: Provider): Promise<void> {
  const result = await Swal.fire({
    title: 'Restaurer le prestataire',
    html: `<div style="text-align:center;padding:10px 0;">
      <div style="font-size:3rem;margin-bottom:10px;">♻️</div>
      <p>Restaurer <strong>${provider.structure_name}</strong> ?</p>
      <div style="background:#e8f5e9;padding:10px;border-radius:8px;margin-top:10px;">
        <small>Le prestataire redeviendra actif.</small>
      </div></div>`,
    confirmButtonText: 'Restaurer',
    cancelButtonText: 'Annuler',
    showCancelButton: true,
    focusCancel: false,
    icon: 'question',
    customClass: {
      popup: 'fajma-swal-popup',
      title: 'fajma-swal-title',
      confirmButton: 'fajma-btn-primary fajma-swal-confirm',
      cancelButton: 'fajma-btn-primary fajma-swal-cancel'
    },
    showLoaderOnConfirm: true,
    allowOutsideClick: () => !Swal.isLoading(),
    preConfirm: async () => {
      try {
        const result = await firstValueFrom(
          this.providerService.restore(provider.id).pipe(
            takeUntil(this.destroy$),
            catchError(error => {
              console.error('Erreur:', error);
              Swal.showValidationMessage(`Erreur: ${error.message || 'Impossible de restaurer'}`);
              return of(null);
            })
          )
        );
        return result;
      } catch (error) {
        Swal.showValidationMessage(`Erreur lors de la restauration`);
        return null;
      }
    }
  });

  if (result.isConfirmed && result.value) {
    // Suppression du prestataire de la liste archivée (car restauré)
    const index = this.allProviders.findIndex(p => p.id === provider.id);
    if (index > -1) {
      this.allProviders.splice(index, 1);
      this.applyFilters();
      this.calculateStats();
    }
    this.showNotificationSwal('Prestataire restauré', 'Restauration réussie', 'success');
  }
}


  private async forceDeleteProvider(provider: Provider): Promise<void> {
  const result = await Swal.fire({
    title: 'Suppression définitive',
    html: `<div style="text-align:center;padding:10px 0;">
      <div style="font-size:3rem;margin-bottom:10px;color:#f44336;">⚠️</div>
      <p>Supprimer définitivement <strong>${provider.structure_name}</strong> ?</p>
      <div style="background:#ffebee;padding:15px;border-radius:8px;margin-top:10px;">
        <strong style="color:#d32f2f;">ATTENTION :</strong><br>
        <small>Cette action est <strong>IRRÉVERSIBLE</strong>.<br>
        Toutes les données seront perdues à jamais.</small>
      </div></div>`,
    confirmButtonText: 'Supprimer définitivement',
    cancelButtonText: 'Annuler',
    showCancelButton: true,
    focusCancel: true,
    icon: 'warning',
    customClass: {
      popup: 'fajma-swal-popup',
      title: 'fajma-swal-title',
      confirmButton: 'fajma-btn-accent fajma-swal-confirm',
      cancelButton: 'fajma-btn-primary fajma-swal-cancel'
    },
    showLoaderOnConfirm: true,
    allowOutsideClick: () => !Swal.isLoading(),
    preConfirm: async () => {
      try {
        const result = await firstValueFrom(
          this.providerService.forceDelete(provider.id).pipe(
            takeUntil(this.destroy$),
            catchError(error => {
              console.error('Erreur:', error);
              Swal.showValidationMessage(`Erreur: ${error.message || 'Impossible de supprimer définitivement'}`);
              return of(null);
            })
          )
        );
        return result;
      } catch (error) {
        Swal.showValidationMessage(`Erreur lors de la suppression définitive`);
        return null;
      }
    }
  });

  if (result.isConfirmed && result.value) {
    // Suppression du prestataire de la liste archivée
    const index = this.allProviders.findIndex(p => p.id === provider.id);
    if (index > -1) {
      this.allProviders.splice(index, 1);
      this.applyFilters();
      this.calculateStats();
    }
    this.showNotificationSwal('Suppression définitive', 'Le prestataire a été définitivement supprimé', 'error');
  }
}

  // Getters et méthodes utilitaires
  getTrashed(): void {
    this.router.navigate(['/providers/archived']);
  }

  getInactive(): void {
    this.router.navigate(['/providers/inactive']);
  }

  formatCommission(commission: number): string {
    return ProviderUtils.formatCommissionRate(commission);
  }

  get pageTitle(): string {
    switch(this.mode) {
      case 'archived': return 'Prestataires Archivés';
      case 'inactive': return 'Prestataires Inactifs';
      default: return 'Gestion des Prestataires';
    }
  }

  get pageSubtitle(): string {
    switch(this.mode) {
      case 'archived': return 'Gérez les prestataires archivés (possibilité de restaurer ou supprimer définitivement)';
      case 'inactive': return 'Gérez les prestataires inactifs (possibilité d\'activer ou archiver)';
      default: return 'Gérez et validez les prestataires de santé et services financiers';
    }
  }

  get availableBulkActions(): string[] {
    switch(this.mode) {
      case 'archived': return ['restore', 'forceDelete'];
      case 'inactive': return ['activate', 'archive'];
      default: return ['deactivate', 'archive'];
    }
  }

  getDateFilterLabel(type: 'from' | 'to'): string {
  const baseLabel = type === 'from' ? 'Date de début' : 'Date de fin';
  switch(this.mode) {
    case 'archived': return type === 'from' ? 'Archivé depuis' : 'Archivé jusqu\'à';
    case 'inactive': return type === 'from' ? 'Inactif depuis' : 'Inactif jusqu\'à';
    default: return type === 'from' ? 'Créé depuis' : 'Créé jusqu\'à';
  }
}

  searchProviderByName(name: string): Provider | undefined {
    const n = (name || '').toLowerCase();
    return this.allProviders.find(p => (p.structure_name ?? '').toLowerCase().includes(n));
  }

  getProvidersByType(type: ProviderType): Provider[] {
    return this.allProviders.filter(p => p.provider_type === type);
  }

  getProvidersByStatus(status: ProviderStatus): Provider[] {
    return this.allProviders.filter(p => p.status === status);
  }

  async updateProviderCommission(provider: Provider, newRate: number): Promise<void> {
    this.isLoading = true;
    const updated = await this.withLoadingSwal('Mise à jour de la commission...', async () =>
      await firstValueFrom(this.providerService.updateCommission(provider.id, newRate).pipe(takeUntil(this.destroy$)))
    );
    this.isLoading = false;
    if (updated) {
      this.refreshData();
      this.showNotificationSwal('Succès', 'Commission mise à jour avec succès', 'success');
    }
  }

  getProviderHistory(provider: Provider): void {
    this.providerService.getHistory(provider.id).pipe(
      takeUntil(this.destroy$),
      catchError(error => {
        console.error('Erreur lors du chargement de l\'historique:', error);
        this.showNotificationSwal('Erreur', 'Erreur lors du chargement de l\'historique', 'error');
        return of([]);
      })
    ).subscribe(history => {
      console.log('Historique du prestataire:', history);
    });
  }

  logCurrentState(): void {
    console.group(`État actuel de ProvidersFajmaComponent (${this.mode})`);
    console.log('Statistiques:', this.providerStats);
    console.log('Prestataires filtrés:', this.filteredProviders.length);
    console.log('Prestataires sélectionnés:', this.selectedProviders.length);
    console.log('Filtres actifs:', this.filterForm.value);
    console.log('Terme de recherche:', this.searchForm.get('searchTerm')?.value);
    console.log('Mode d\'affichage:', this.viewMode);
    console.log('Mode actuel:', this.mode);
    console.groupEnd();
  }

  // Méthodes SweetAlert privées
  private swalToast = Swal.mixin({
    toast: true,
    position: 'top-end',
    showConfirmButton: false,
    timer: 3000,
    timerProgressBar: true,
    customClass: { popup: 'fajma-swal-popup' }
  });

  private showNotificationSwal(title: string, message: string, type: 'success' | 'error' | 'warning' | 'info'): void {
    const icons = { success: '✅', error: '❌', warning: '⚠️', info: 'ℹ️' };
    const colors = { success: '#4CAF50', error: '#f44336', warning: '#ff9800', info: '#2196f3' };
    this.swalToast.fire({
      html: `<div style="display:flex;align-items:center;gap:12px;">
        <span style="font-size:1.5rem;">${icons[type]}</span>
        <div><strong style="color:${colors[type]};">${title}</strong>
        <br><small style="color:#666;">${message}</small></div></div>`
    });
  }

  private async confirmSwal(opts: {
    title: string;
    html?: string;
    confirmText?: string;
    cancelText?: string;
    icon?: 'warning' | 'question' | 'info' | 'error' | undefined;
  }): Promise<boolean> {
    const res = await Swal.fire({
      title: opts.title,
      html: opts.html ?? '',
      icon: opts.icon ?? 'question',
      showCancelButton: true,
      confirmButtonText: opts.confirmText ?? 'Confirmer',
      cancelButtonText: opts.cancelText ?? 'Annuler',
      focusCancel: true,
      customClass: {
        popup: 'fajma-swal-popup',
        title: 'fajma-swal-title',
        confirmButton: 'fajma-swal-confirm',
        cancelButton: 'fajma-swal-cancel'
      }
    });
    return res.isConfirmed;
  }

  private async withLoadingSwal<T>(title: string, work: () => Promise<T>): Promise<T | null> {
    await Swal.fire({
      title,
      allowOutsideClick: false,
      showConfirmButton: false,
      didOpen: () => Swal.showLoading(),
      customClass: { popup: 'fajma-swal-loading' }
    });
    try {
      const result = await work();
      Swal.close();
      return result;
    } catch (e) {
      Swal.close();
      this.showNotificationSwal('Erreur', 'Une erreur est survenue', 'error');
      return null;
    }
  }
}
