// src/app/features/payment-types/payment-types.component.ts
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

import { PaymentTypeService } from './services/payment-type.service';
import { PaymentType, PaymentTypeStats, PaymentTypeUtils } from '../../../core/models/payment-type';
import { PaymentTypeListComponent, ViewMode, PaymentTypeAction } from './components/payment-type-list/payment-type-list.component';
import { PaymentTypeFormComponent } from './components/payment-type-form/payment-type-form.component';
import { PaymentTypeDetailComponent } from './components/payment-type-detail/payment-type-detail.component';

import { GatewaySelectionDialogComponent } from './components/gateway-selection-dialog/gateway-selection-dialog.component';
import { GatewayConfigFormComponent } from './components/gateway-config-form/gateway-config-form.component';

export type PaymentTypeMode = 'active' | 'inactive' | 'archived';

@Component({
  selector: 'app-payment-types',
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  imports: [
    CommonModule, FormsModule, ReactiveFormsModule, MatCardModule, MatButtonModule,
    MatIconModule, MatInputModule, MatFormFieldModule, MatSelectModule, MatDialogModule,
    MatTooltipModule, MatDatepickerModule, MatNativeDateModule, MatSnackBarModule,
    MatProgressSpinnerModule, PaymentTypeListComponent
  ],
  templateUrl: './payment-type.component.html',
  styleUrls: ['./payment-type.component.css']
})
export class PaymentTypeComponent implements OnInit, OnDestroy {
  @Input() mode: PaymentTypeMode = 'active';
  private destroy$ = new Subject<void>();

  searchForm: FormGroup;
  filterForm: FormGroup;
  isLoading = false;
  showFilters = false;
  viewMode: ViewMode = 'cards';
  currentUserRole: 'admin' | 'manager' | 'viewer' = 'admin';
  selectedPaymentTypes: PaymentType[] = [];
  filteredPaymentTypes: PaymentType[] = [];
  allPaymentTypes: PaymentType[] = [];

  paymentTypeStats: PaymentTypeStats = {
    total: 0,
    active: 0,
    inactive: 0,
    wave_count: 0,
    orange_money_count: 0
  };

  constructor(
    private fb: FormBuilder,
    private dialog: MatDialog,
    private route: ActivatedRoute,
    public router: Router,
    private paymentTypeService: PaymentTypeService
  ) {
    this.searchForm = this.fb.group({ searchTerm: [''] });
    this.filterForm = this.fb.group({
      name: ['all'],
      is_active: ['all'],
      dateFrom: [''],
      dateTo: ['']
    });
  }

 ngOnInit(): void {
    // ✅ **CORRECTION AVEC RÉINITIALISATION**
    this.route.data.pipe(takeUntil(this.destroy$)).subscribe(data => {
      this.mode = data['mode'] || 'active';
      console.log(`Navigation détectée. Nouveau mode : ${this.mode}`);

      // **ÉTAPE CRUCIALE : On réinitialise tout avant de charger les nouvelles données**
      this.selectedPaymentTypes = [];
      this.clearFilters();

      // On lance le chargement des données
      this.loadPaymentTypesBasedOnMode();
    });

    this.setupSearch();
    this.setupFilters();
    this.loadGlobalStats(); // Charger les stats globales une fois au démarrage
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

   private loadPaymentTypesBasedOnMode(): void {
    switch(this.mode) {
      case 'inactive': this.loadInactivePaymentTypes(); break;
      case 'archived': this.loadArchivedPaymentTypes(); break;
      default: this.loadPaymentTypes(); break;
    }
  }

  loadPaymentTypes(): void {
    this.isLoading = true;
    this.paymentTypeService.getAllPaymentTypes().pipe(
      takeUntil(this.destroy$),
      map(response => {
        const data = (response as any).payment_types || response;
        // En mode 'active', on ne garde que les actifs
        return data.filter((pt: PaymentType) => pt.is_active && !pt.deleted_at);
      }),
      catchError(error => {
        console.error('Erreur chargement types de paiement:', error);
        this.showNotificationSwal('Erreur', 'Erreur lors du chargement des données', 'error');
        return of([]);
      }),
      finalize(() => { this.isLoading = false; })
    ).subscribe(paymentTypes => {
      this.allPaymentTypes = paymentTypes ?? [];
      this.applyFilters();
      this.calculateStats();
    });
  }

  private loadInactivePaymentTypes(): void {
    this.isLoading = true;
    this.paymentTypeService.getAllPaymentTypes().pipe(
      takeUntil(this.destroy$),
      map(response => {
        const data = (response as any).payment_types || response;
        return data.filter((pt: PaymentType) => !pt.is_active && !pt.deleted_at);
      }),
      catchError(error => {
        console.error('Erreur chargement types inactifs:', error);
        return of([]);
      }),
      finalize(() => { this.isLoading = false; })
    ).subscribe(paymentTypes => {
      this.allPaymentTypes = paymentTypes;
      this.applyFilters();
      this.calculateStats();
    });
  }

  private loadArchivedPaymentTypes(): void {
    this.isLoading = true;
    this.paymentTypeService.getTrashed().pipe(
      takeUntil(this.destroy$),
      map(response => (response as any).payment_types || response),
      catchError(error => {
        console.error('Erreur chargement types archivés:', error);
        return of([]);
      }),
      finalize(() => { this.isLoading = false; })
    ).subscribe(paymentTypes => {
      this.allPaymentTypes = paymentTypes;
      this.applyFilters();
      this.calculateStats();
    });
  }

  private loadGlobalStats(): void {
    this.paymentTypeService.getAllPaymentTypes().pipe(
        map(response => (response as any).payment_types || response),
        catchError(() => of([]))
    ).subscribe(allTypes => {
        this.paymentTypeStats = PaymentTypeUtils.calculateStats(allTypes);
    });
  }

  refreshData(): void {
    this.selectedPaymentTypes = [];
    this.loadPaymentTypesBasedOnMode();
    this.loadGlobalStats();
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
    // this.paymentTypeStats = PaymentTypeUtils.calculateStats(this.filteredPaymentTypes);
  }

  applyFilters(): void {
    const rawSearch = (this.searchForm.get('searchTerm')?.value ?? '').toString();
    const searchTerm = rawSearch.trim().toLowerCase();
    const filters = this.filterForm.value as {
      name: string;
      is_active: string;
      dateFrom: Date | '' | null;
      dateTo: Date | '' | null;
    };

    let filtered = [...this.allPaymentTypes];

    if (searchTerm) {
      filtered = filtered.filter(pt =>
        (pt.name?.toLowerCase() ?? '').includes(searchTerm) ||
        (pt.display_name?.toLowerCase() ?? '').includes(searchTerm) ||
        (pt.description?.toLowerCase() ?? '').includes(searchTerm)
      );
    }

    if (filters.name !== 'all') {
      filtered = filtered.filter(pt => pt.name === filters.name);
    }

    if (filters.is_active !== 'all') {
      const isActive = filters.is_active === 'true';
      filtered = filtered.filter(pt => pt.is_active === isActive);
    }

    if (filters.dateFrom) {
      const fromDate = new Date(filters.dateFrom);
      fromDate.setHours(0, 0, 0, 0); // Début de journée
      filtered = filtered.filter(pt => new Date(pt.created_at) >= fromDate);
    }

    if (filters.dateTo) {
      const toDate = new Date(filters.dateTo);
      toDate.setHours(23, 59, 59, 999); // Fin de journée
      filtered = filtered.filter(pt => new Date(pt.created_at) <= toDate);
    }

    this.filteredPaymentTypes = filtered;
    // On ne recalcule plus les stats ici, elles sont globales
  }

  addPaymentType(): void {
    if (this.mode !== 'active') {
      this.showNotificationSwal('Action non autorisée', 'Ajout uniquement possible dans la vue active', 'warning');
      return;
    }
    const dialogRef = this.dialog.open(PaymentTypeFormComponent, {
      width: '90vw',
      maxWidth: '800px',
      disableClose: true,
      panelClass: 'fajma-dialog',
      data: { mode: 'create' as const, paymentType: null }
    });
    dialogRef.afterClosed().subscribe((created: PaymentType | null) => {
      if (!created) return;
      this.allPaymentTypes = [created, ...this.allPaymentTypes];
      this.applyFilters();
      this.showNotificationSwal('Succès', 'Type de paiement créé avec succès', 'success');
    });
  }

  exportPaymentTypes(): void {
    this.isLoading = true;
    try {
      const dataStr = JSON.stringify(this.filteredPaymentTypes, null, 2);
      const dataUri = 'data:application/json;charset=utf-8,' + encodeURIComponent(dataStr);
      const modeLabel = this.mode === 'archived' ? 'archives' : this.mode === 'inactive' ? 'inactifs' : 'actifs';
      const exportFileDefaultName = `types_paiement_${modeLabel}_${new Date().toISOString().split('T')[0]}.json`;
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

  // NOUVELLE MÉTHODE : Ouvre le dialogue de sélection
  openConfigurationDialog(): void {
    const dialogRef = this.dialog.open(GatewaySelectionDialogComponent, {
      width: '500px',
      panelClass: 'fajma-dialog'
    });

    dialogRef.afterClosed().subscribe(gateway => {
      if (gateway === 'wave' || gateway === 'orange_money') {
        this.openGatewayConfigForm(gateway);
      }
    });
  }

  // NOUVELLE MÉTHODE : Ouvre le formulaire de configuration spécifique
  private openGatewayConfigForm(gateway: 'wave' | 'orange_money'): void {
    const dialogRef = this.dialog.open(GatewayConfigFormComponent, {
      width: '90vw',
      maxWidth: '800px',
      disableClose: true,
      panelClass: 'fajma-dialog',
      data: { gateway: gateway }
    });

    dialogRef.afterClosed().subscribe((result: PaymentType | null) => {
      if (result) {
        this.showNotificationSwal('Succès', `Configuration ${result.display_name} mise à jour.`, 'success');
        this.refreshData(); // Recharger les données pour refléter les changements
      }
    });
  }

  toggleFilters(): void {
    this.showFilters = !this.showFilters;
  }

  toggleViewMode(): void {
    this.viewMode = this.viewMode === 'cards' ? 'table' : 'cards';
    this.showNotificationSwal('Vue changée', `Affichage en ${this.viewMode === 'cards' ? 'cartes' : 'tableau'}`, 'info');
  }

  clearFilters(): void {
    // On utilise { emitEvent: false } pour éviter que la souscription dans setupFilters se déclenche
    this.filterForm.reset({ name: 'all', is_active: 'all', dateFrom: '', dateTo: '' }, { emitEvent: false });
    this.searchForm.reset({ searchTerm: '' }, { emitEvent: false });
    this.applyFilters(); // On applique manuellement les filtres (maintenant vides)
  }

  private handleError(error: any): void {
      console.error('Erreur API:', error);
      this.showNotificationSwal('Erreur', 'Impossible de charger les données.', 'error');
  }


  async bulkArchive(): Promise<void> {
    if (this.mode === 'archived') {
      this.showNotificationSwal('Action non disponible', 'Les types de paiement sont déjà archivés', 'warning');
      return;
    }
    if (this.selectedPaymentTypes.length === 0) {
      this.showNotificationSwal('Aucun élément', 'Aucun type de paiement sélectionné', 'warning');
      return;
    }

    const result = await Swal.fire({
      title: 'Archiver les types de paiement',
      html: `<div style="text-align:center;padding:10px 0;">
        <div style="font-size:3rem;margin-bottom:10px;color:#ff9800;">📦</div>
        <p>Archiver <strong>${this.selectedPaymentTypes.length}</strong> type(s) de paiement ?</p>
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
          const archiveRequests = this.selectedPaymentTypes.map(pt =>
            this.paymentTypeService.deletePaymentType(pt.id)
          );

          const results = await firstValueFrom(
            forkJoin(archiveRequests).pipe(
              takeUntil(this.destroy$),
              catchError(error => {
                console.error('Erreur:', error);
                Swal.showValidationMessage(`Erreur: ${error.message || 'Impossible d\'archiver certains types'}`);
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
      const idsToRemove = this.selectedPaymentTypes.map(pt => pt.id);
      this.allPaymentTypes = this.allPaymentTypes.filter(pt => !idsToRemove.includes(pt.id));
      this.applyFilters();
      this.calculateStats();

      this.selectedPaymentTypes = [];
      this.showNotificationSwal('Archivés', `${idsToRemove.length} type(s) archivé(s)`, 'success');
    }
  }

  async bulkRestore(): Promise<void> {
    if (this.mode !== 'archived') {
      this.showNotificationSwal('Action non disponible', 'Restauration uniquement possible pour les archives', 'warning');
      return;
    }
    if (this.selectedPaymentTypes.length === 0) {
      this.showNotificationSwal('Aucun élément', 'Aucun type de paiement sélectionné', 'warning');
      return;
    }

    const result = await Swal.fire({
      title: 'Restaurer les types de paiement',
      html: `<div style="text-align:center;padding:10px 0;">
        <div style="font-size:3rem;margin-bottom:10px;">♻️</div>
        <p>Restaurer <strong>${this.selectedPaymentTypes.length}</strong> type(s) de paiement ?</p>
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
          const restoreRequests = this.selectedPaymentTypes.map(pt =>
            this.paymentTypeService.restore(pt.id)
          );

          const results = await firstValueFrom(
            forkJoin(restoreRequests).pipe(
              takeUntil(this.destroy$),
              catchError(error => {
                console.error('Erreur:', error);
                Swal.showValidationMessage(`Erreur: ${error.message || 'Impossible de restaurer certains types'}`);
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
      const idsToRemove = this.selectedPaymentTypes.map(pt => pt.id);
      this.allPaymentTypes = this.allPaymentTypes.filter(pt => !idsToRemove.includes(pt.id));
      this.applyFilters();
      this.calculateStats();

      this.selectedPaymentTypes = [];
      this.showNotificationSwal('Restaurés', `${idsToRemove.length} type(s) restauré(s)`, 'success');
    }
  }

  async bulkForceDelete(): Promise<void> {
    if (this.mode !== 'archived') {
      this.showNotificationSwal('Action non disponible', 'Suppression définitive uniquement possible pour les archives', 'warning');
      return;
    }
    if (this.selectedPaymentTypes.length === 0) {
      this.showNotificationSwal('Aucun élément', 'Aucun type de paiement sélectionné', 'warning');
      return;
    }

    const result = await Swal.fire({
      title: 'Suppression définitive',
      html: `<div style="text-align:center;padding:10px 0;">
        <div style="font-size:3rem;margin-bottom:10px;color:#f44336;">⚠️</div>
        <p>Supprimer définitivement <strong>${this.selectedPaymentTypes.length}</strong> type(s) de paiement ?</p>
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
          const deleteRequests = this.selectedPaymentTypes.map(pt =>
            this.paymentTypeService.forceDelete(pt.id)
          );

          const results = await firstValueFrom(
            forkJoin(deleteRequests).pipe(
              takeUntil(this.destroy$),
              catchError(error => {
                console.error('Erreur:', error);
                Swal.showValidationMessage(`Erreur: ${error.message || 'Impossible de supprimer certains types'}`);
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
      const idsToRemove = this.selectedPaymentTypes.map(pt => pt.id);
      this.allPaymentTypes = this.allPaymentTypes.filter(pt => !idsToRemove.includes(pt.id));
      this.applyFilters();
      this.calculateStats();

      this.selectedPaymentTypes = [];
      this.showNotificationSwal('Suppression définitive', `${idsToRemove.length} type(s) définitivement supprimé(s)`, 'error');
    }
  }

  async bulkActivate(): Promise<void> {
    if (this.mode !== 'inactive') {
      this.showNotificationSwal('Action non disponible', 'Activation uniquement possible pour les inactifs', 'warning');
      return;
    }
    if (this.selectedPaymentTypes.length === 0) {
      this.showNotificationSwal('Aucun élément', 'Aucun type de paiement sélectionné', 'warning');
      return;
    }

    const result = await Swal.fire({
      title: 'Activer les types de paiement',
      html: `<div style="text-align:center;padding:10px 0;">
        <div style="font-size:3rem;margin-bottom:10px;">✅</div>
        <p>Activer <strong>${this.selectedPaymentTypes.length}</strong> type(s) de paiement ?</p>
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
          const activateRequests = this.selectedPaymentTypes.map(pt =>
            this.paymentTypeService.activate(pt.id)
          );

          const results = await firstValueFrom(
            forkJoin(activateRequests).pipe(
              takeUntil(this.destroy$),
              catchError(error => {
                console.error('Erreur:', error);
                Swal.showValidationMessage(`Erreur: ${error.message || 'Impossible d\'activer certains types'}`);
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
      const idsToRemove = this.selectedPaymentTypes.map(pt => pt.id);
      this.allPaymentTypes = this.allPaymentTypes.filter(pt => !idsToRemove.includes(pt.id));
      this.applyFilters();
      this.calculateStats();

      this.selectedPaymentTypes = [];
      this.showNotificationSwal('Activés', `${idsToRemove.length} type(s) activé(s)`, 'success');
    }
  }

  async bulkDeactivate(): Promise<void> {
    if (this.mode !== 'active') {
      this.showNotificationSwal('Action non disponible', 'Désactivation uniquement possible dans la vue active', 'warning');
      return;
    }
    if (this.selectedPaymentTypes.length === 0) {
      this.showNotificationSwal('Aucun élément', 'Aucun type de paiement sélectionné', 'warning');
      return;
    }

    const activePaymentTypes = this.selectedPaymentTypes.filter(pt => pt.is_active);
    if (activePaymentTypes.length === 0) {
      this.showNotificationSwal('Info', 'Aucun type de paiement actif à désactiver', 'info');
      return;
    }

    const result = await Swal.fire({
      title: 'Désactiver les types de paiement',
      html: `<div style="text-align:center;padding:10px 0;">
        <div style="font-size:3rem;margin-bottom:10px;color:#ff9800;">🚫</div>
        <p>Désactiver <strong>${activePaymentTypes.length}</strong> type(s) de paiement ?</p>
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
          const deactivationRequests = activePaymentTypes.map(pt =>
            this.paymentTypeService.deactivate(pt.id)
          );

          const results = await firstValueFrom(
            forkJoin(deactivationRequests).pipe(
              takeUntil(this.destroy$),
              catchError(error => {
                console.error('Erreur:', error);
                Swal.showValidationMessage(`Erreur: ${error.message || 'Impossible de désactiver certains types'}`);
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
      const idsToRemove = activePaymentTypes.map(pt => pt.id);
      this.allPaymentTypes = this.allPaymentTypes.filter(pt => !idsToRemove.includes(pt.id));
      this.applyFilters();
      this.calculateStats();

      this.selectedPaymentTypes = [];
      this.showNotificationSwal('Terminé', `${activePaymentTypes.length} type(s) désactivé(s)`, 'info');
    }
  }

  onPaymentTypeAction(event: PaymentTypeAction): void {
    const { type, paymentType } = event;
    switch (type) {
      case 'view': this.viewPaymentTypeDetails(paymentType); break;
      case 'edit': this.editPaymentType(paymentType); break;
      case 'activate': this.activatePaymentType(paymentType); break;
      case 'deactivate': this.deactivatePaymentType(paymentType); break;
      case 'delete': this.archivePaymentType(paymentType); break;
      case 'restore': this.restorePaymentType(paymentType); break;
      case 'forceDelete': this.forceDeletePaymentType(paymentType); break;
      default: console.warn('Action non reconnue:', type);
    }
  }

  onSelectionChange(selectedPaymentTypes: PaymentType[]): void {
    this.selectedPaymentTypes = selectedPaymentTypes ?? [];
  }

  onSelectAll(): void {
    if (this.selectedPaymentTypes.length === this.filteredPaymentTypes.length) {
      this.selectedPaymentTypes = [];
    } else {
      this.selectedPaymentTypes = [...this.filteredPaymentTypes];
    }
  }

  private viewPaymentTypeDetails(paymentType: PaymentType): void {
    const dialogRef = this.dialog.open(PaymentTypeDetailComponent, {
      width: '90vw',
      maxWidth: '900px', // Cohérent avec user-detail
      panelClass: 'fajma-dialog',
      data: {
        paymentType: paymentType,
        context: this.mode
      }
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result && result.type) {
        // Si le dialogue a renvoyé une action, on la traite
        this.onPaymentTypeAction({ type: result.type, paymentType: result.paymentType });
      }
    });
}

  public editPaymentType(paymentType: PaymentType): void {
    const dialogRef = this.dialog.open(PaymentTypeFormComponent, {
      width: '90vw',
      maxWidth: '800px',
      disableClose: true,
      panelClass: 'fajma-dialog',
      data: { mode: 'edit' as const, paymentTypeId: paymentType.id, paymentType }
    });
    dialogRef.afterClosed().subscribe((updated: PaymentType | null) => {
      if (!updated) return;
      const idx = this.allPaymentTypes.findIndex(pt => pt.id === updated.id);
      if (idx > -1) {
        this.allPaymentTypes = [...this.allPaymentTypes.slice(0, idx), updated, ...this.allPaymentTypes.slice(idx + 1)];
        this.applyFilters();
      }
      this.showNotificationSwal('Succès', 'Type de paiement mis à jour avec succès', 'success');
    });
  }

  private async activatePaymentType(paymentType: PaymentType): Promise<void> {
    const result = await Swal.fire({
      title: 'Activer le type de paiement',
      html: `<div style="text-align:center;padding:10px 0;">
        <div style="font-size:3rem;margin-bottom:10px;">✅</div>
        <p>Activer <strong>${paymentType.display_name}</strong> ?</p></div>`,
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
            this.paymentTypeService.activate(paymentType.id).pipe(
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
      const index = this.allPaymentTypes.findIndex(pt => pt.id === paymentType.id);
      if (index > -1) {
        this.allPaymentTypes.splice(index, 1);
        this.applyFilters();
        this.calculateStats();
      }
      this.showNotificationSwal('Type de paiement activé', 'Opération réussie', 'success');
    }
  }

  private async deactivatePaymentType(paymentType: PaymentType): Promise<void> {
    const result = await Swal.fire({
      title: 'Désactiver le type de paiement',
      html: `<div style="text-align:center;padding:10px 0;">
        <div style="font-size:3rem;margin-bottom:10px;color:#ff9800;">🚫</div>
        <p>Désactiver <strong>${paymentType.display_name}</strong> ?</p></div>`,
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
            this.paymentTypeService.deactivate(paymentType.id).pipe(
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
      const index = this.allPaymentTypes.findIndex(pt => pt.id === paymentType.id);
      if (index > -1) {
        this.allPaymentTypes.splice(index, 1);
        this.applyFilters();
        this.calculateStats();
      }
      this.showNotificationSwal('Type de paiement désactivé', 'Opération réussie', 'info');
    }
  }

  private async archivePaymentType(paymentType: PaymentType): Promise<void> {
    const result = await Swal.fire({
      title: 'Archiver le type de paiement',
      html: `<div style="text-align:center;padding:10px 0;">
        <div style="font-size:3rem;margin-bottom:10px;color:#ff9800;">📦</div>
        <p>Archiver <strong>${paymentType.display_name}</strong> ?</p>
        <div style="background:#fff3e0;padding:10px;border-radius:8px;margin-top:10px;">
          <small>Le type de paiement sera déplacé dans les archives.</small>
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
            this.paymentTypeService.deletePaymentType(paymentType.id).pipe(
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
      const index = this.allPaymentTypes.findIndex(pt => pt.id === paymentType.id);
      if (index > -1) {
        this.allPaymentTypes.splice(index, 1);
        this.applyFilters();
        this.calculateStats();
      }
      this.showNotificationSwal('Type de paiement archivé', 'Archivage réussi', 'success');
    }
  }

  private async restorePaymentType(paymentType: PaymentType): Promise<void> {
    const result = await Swal.fire({
      title: 'Restaurer le type de paiement',
      html: `<div style="text-align:center;padding:10px 0;">
        <div style="font-size:3rem;margin-bottom:10px;">♻️</div>
        <p>Restaurer <strong>${paymentType.display_name}</strong> ?</p>
        <div style="background:#e8f5e9;padding:10px;border-radius:8px;margin-top:10px;">
          <small>Le type de paiement redeviendra actif.</small>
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
            this.paymentTypeService.restore(paymentType.id).pipe(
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
      const index = this.allPaymentTypes.findIndex(pt => pt.id === paymentType.id);
      if (index > -1) {
        this.allPaymentTypes.splice(index, 1);
        this.applyFilters();
        this.calculateStats();
      }
      this.showNotificationSwal('Type de paiement restauré', 'Restauration réussie', 'success');
    }
  }

  private async forceDeletePaymentType(paymentType: PaymentType): Promise<void> {
    const result = await Swal.fire({
      title: 'Suppression définitive',
      html: `<div style="text-align:center;padding:10px 0;">
        <div style="font-size:3rem;margin-bottom:10px;color:#f44336;">⚠️</div>
        <p>Supprimer définitivement <strong>${paymentType.display_name}</strong> ?</p>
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
            this.paymentTypeService.forceDelete(paymentType.id).pipe(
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
      const index = this.allPaymentTypes.findIndex(pt => pt.id === paymentType.id);
      if (index > -1) {
        this.allPaymentTypes.splice(index, 1);
        this.applyFilters();
        this.calculateStats();
      }
      this.showNotificationSwal('Suppression définitive', 'Le type de paiement a été définitivement supprimé', 'error');
    }
  }


  // private configurePaymentType(paymentType: PaymentType): void {
  //   console.log('Configuration du type de paiement:', paymentType);
  //   // TODO: Ouvrir dialog de configuration
  //   this.showNotificationSwal('Configuration', 'Fonctionnalité en cours de développement', 'info');
  // }

  // Getters et méthodes utilitaires
  getTrashed(): void {
    this.router.navigate(['/payment-types/archived']);
  }

  getInactive(): void {
    this.router.navigate(['/payment-types/inactive']);
  }

  get pageTitle(): string {
    switch(this.mode) {
      case 'archived': return 'Types de Paiement Archivés';
      case 'inactive': return 'Types de Paiement Inactifs';
      default: return 'Gestion des Types de Paiement';
    }
  }

  get pageSubtitle(): string {
    switch(this.mode) {
      case 'archived': return 'Gérez les types de paiement archivés (possibilité de restaurer ou supprimer définitivement)';
      case 'inactive': return 'Gérez les types de paiement inactifs (possibilité d\'activer ou archiver)';
      default: return 'Configurez et gérez les moyens de paiement acceptés (Wave, Orange Money, etc.)';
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
    switch(this.mode) {
      case 'archived': return type === 'from' ? 'Archivé depuis' : 'Archivé jusqu\'à';
      case 'inactive': return type === 'from' ? 'Inactif depuis' : 'Inactif jusqu\'à';
      default: return type === 'from' ? 'Créé depuis' : 'Créé jusqu\'à';
    }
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
}
