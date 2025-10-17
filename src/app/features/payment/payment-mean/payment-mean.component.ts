// src/app/features/payment/payment-mean/payment-mean.component.ts
import { Component, OnInit, OnDestroy, ViewEncapsulation } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject, of, forkJoin, firstValueFrom } from 'rxjs';
import { debounceTime, distinctUntilChanged, takeUntil, catchError, finalize } from 'rxjs/operators';
import Swal from 'sweetalert2';

// import { PaymentMean } from '../../../core/models/payment-mean'; // Utiliser l'interface du service
import { PaymentMean, PaymentMeanService } from '../../../core/services/payment-mean.service';
import { PaymentMeanListComponent, ViewMode, PaymentMeanAction } from './components/payment-mean-list/payment-mean-list.component';
import { PaymentMeanFormComponent } from './components/payment-mean-form/payment-mean-form.component';
import { PaymentMeanDetailComponent } from './components/payment-mean-detail/payment-mean-detail.component'; // À décommenter quand il sera prêt

// Définition d'un type pour les statistiques
export interface PaymentMeanStats {
  total: number;
  active: number;
  inactive: number;
  defaults: number;
  wave_count: number;
  orange_money_count: number;
}

export type PaymentMeanMode = 'active' | 'inactive' | 'archived';

@Component({
  selector: 'app-payment-mean',
  standalone: true,
  encapsulation: ViewEncapsulation.None, // Pour que les styles Swal globaux s'appliquent
  imports: [
    CommonModule, ReactiveFormsModule, MatCardModule, MatButtonModule,
    MatIconModule, MatFormFieldModule, MatInputModule, MatSelectModule,
    MatDialogModule, MatProgressSpinnerModule, PaymentMeanListComponent
  ],
  templateUrl: './payment-mean.component.html',
  styleUrls: ['./payment-mean.component.css']
})
export class PaymentMeanComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();
  mode: PaymentMeanMode = 'active';

  searchForm: FormGroup;
  isLoading = false;
  viewMode: ViewMode = 'cards';

  allPaymentMeans: PaymentMean[] = [];
  filteredPaymentMeans: PaymentMean[] = [];
  selectedPaymentMeans: PaymentMean[] = [];

  stats: PaymentMeanStats = { total: 0, active: 0, inactive: 0, defaults: 0, wave_count: 0, orange_money_count: 0 };

  constructor(
    private fb: FormBuilder,
    private dialog: MatDialog,
    private route: ActivatedRoute,
    public router: Router,
    public paymentMeanService: PaymentMeanService
  ) {
    this.searchForm = this.fb.group({ searchTerm: [''] });
  }

  // ===================================================================
  // CYCLE DE VIE & INITIALISATION
  // ===================================================================

  ngOnInit(): void {
    this.route.data.pipe(takeUntil(this.destroy$)).subscribe(data => {
      this.mode = data['mode'] || 'active';
      this.selectedPaymentMeans = [];
      this.searchForm.reset({ searchTerm: '' }, { emitEvent: false });
      this.loadDataBasedOnMode();
    });

    this.searchForm.get('searchTerm')?.valueChanges.pipe(
      debounceTime(300),
      distinctUntilChanged(),
      takeUntil(this.destroy$)
    ).subscribe(() => this.applyFilters());

    this.loadGlobalStats();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  // ===================================================================
  // CHARGEMENT & GESTION DES DONNÉES
  // ===================================================================

  loadDataBasedOnMode(): void {
    this.isLoading = true;
    const request$ = this.mode === 'archived'
      ? this.paymentMeanService.getTrashedPaymentMeans()
      : this.paymentMeanService.getAllPaymentMeans();

    request$.pipe(
      takeUntil(this.destroy$),
      finalize(() => this.isLoading = false),
      catchError(err => {
        this.showNotificationSwal('Erreur de chargement', err.message || 'Impossible de récupérer les données', 'error');
        return of([]);
      })
    ).subscribe((means: PaymentMean[]) => {
      if (this.mode === 'active') {
        this.allPaymentMeans = means.filter(m => m.status === 'active');
      } else if (this.mode === 'inactive') {
        this.allPaymentMeans = means.filter(m => m.status === 'inactive');
      } else {
        this.allPaymentMeans = means;
      }
      this.applyFilters();
    });
  }

  loadGlobalStats(): void {
    this.paymentMeanService.getAllPaymentMeans().pipe(takeUntil(this.destroy$)).subscribe(allMeans => {
      this.stats = {
        total: allMeans.length,
        active: allMeans.filter(m => m.status === 'active').length,
        inactive: allMeans.filter(m => m.status === 'inactive').length,
        defaults: allMeans.filter(m => m.is_default).length,
        wave_count: allMeans.filter(m => m.payment_type?.name === 'wave').length,
        orange_money_count: allMeans.filter(m => m.payment_type?.name === 'orange_money').length
      };
    });
  }

  refreshData(): void {
    this.selectedPaymentMeans = [];
    this.loadDataBasedOnMode();
    this.loadGlobalStats();
    this.showNotificationSwal('Actualisation', 'Données mises à jour avec succès.', 'info');
  }

  applyFilters(): void {
    const searchTerm = (this.searchForm.get('searchTerm')?.value || '').toLowerCase().trim();
    if (!searchTerm) {
      this.filteredPaymentMeans = [...this.allPaymentMeans];
      return;
    }
    this.filteredPaymentMeans = this.allPaymentMeans.filter(mean => {
      const userFullName = `${mean.user?.first_name || ''} ${mean.user?.last_name || ''}`.toLowerCase();
      const userEmail = (mean.user?.email || '').toLowerCase();
      const paymentTypeName = (mean.payment_type?.display_name || '').toLowerCase();
      return userFullName.includes(searchTerm) || userEmail.includes(searchTerm) || paymentTypeName.includes(searchTerm);
    });
  }

  // ===================================================================
  // GESTIONNAIRES D'ÉVÉNEMENTS
  // ===================================================================

  handleAction(event: PaymentMeanAction): void {
    const { type, paymentMean } = event;
    switch (type) {
      case 'view': this.viewPaymentMeanDetails(paymentMean); break;
      case 'edit': this.editPaymentMean(paymentMean); break;
      case 'activate': this.activatePaymentMean(paymentMean); break;
      case 'deactivate': this.deactivatePaymentMean(paymentMean); break;
      case 'delete': this.archivePaymentMean(paymentMean); break;
      case 'restore': this.restorePaymentMean(paymentMean); break;
      case 'forceDelete': this.forceDeletePaymentMean(paymentMean); break;
      case 'setDefault': this.setDefaultPaymentMean(paymentMean); break;
    }
  }

  handleSelection(selected: PaymentMean[]): void {
    this.selectedPaymentMeans = selected;
  }

  // ===================================================================
  // ACTIONS INDIVIDUELLES (AVEC SWAL)
  // ===================================================================

  private async archivePaymentMean(mean: PaymentMean): Promise<void> {
    const result = await this.showConfirmationSwal(
      'Archiver ce moyen de paiement ?',
      `L'entrée pour <strong>${mean.payment_type?.display_name} (${this.paymentMeanService.maskAccountIdentifier(mean.account_identifier)})</strong> sera archivée.`,
      'warning',
      'Oui, archiver'
    );
    if (result.isConfirmed) {
      const res = await this.executeServiceAction(this.paymentMeanService.deletePaymentMean(mean.id));
      if (res) {
        this.removeItemsFromView([mean.id]);
        this.showNotificationSwal('Archivé !', 'Le moyen de paiement a bien été archivé.', 'success');
      }
    }
  }

  private async restorePaymentMean(mean: PaymentMean): Promise<void> {
    const result = await this.showConfirmationSwal(
      'Restaurer ce moyen de paiement ?',
      `<strong>${mean.payment_type?.display_name}</strong> sera de nouveau disponible.`,
      'question',
      'Oui, restaurer'
    );
    if (result.isConfirmed) {
      const res = await this.executeServiceAction(this.paymentMeanService.restorePaymentMean(mean.id));
      if (res) {
        this.removeItemsFromView([mean.id]);
        this.showNotificationSwal('Restauré !', 'Le moyen de paiement est de nouveau disponible.', 'success');
      }
    }
  }

  private async forceDeletePaymentMean(mean: PaymentMean): Promise<void> {
    const result = await this.showConfirmationSwal(
      'Suppression DÉFINITIVE',
      `Cette action est <strong>IRRÉVERSIBLE</strong>. Toutes les données liées à <strong>${mean.payment_type?.display_name}</strong> seront perdues.`,
      'error',
      'Supprimer définitivement',
      true
    );
    if (result.isConfirmed) {
      const res = await this.executeServiceAction(this.paymentMeanService.forceDeletePaymentMean(mean.id));
      if (res) {
        this.removeItemsFromView([mean.id]);
        this.showNotificationSwal('Supprimé !', 'Le moyen de paiement a été supprimé définitivement.', 'error');
      }
    }
  }

  private async activatePaymentMean(mean: PaymentMean): Promise<void> {
    const result = await this.showConfirmationSwal('Activer ce moyen de paiement ?', '', 'question', 'Activer');
    if (result.isConfirmed) {
      const res = await this.executeServiceAction(this.paymentMeanService.activatePaymentMean(mean.id));
      if (res) {
        this.removeItemsFromView([mean.id]);
        this.showNotificationSwal('Activé !', 'Le moyen de paiement est maintenant actif.', 'success');
      }
    }
  }

  private async deactivatePaymentMean(mean: PaymentMean): Promise<void> {
    const result = await this.showConfirmationSwal('Désactiver ce moyen de paiement ?', '', 'warning', 'Désactiver');
    if (result.isConfirmed) {
      const res = await this.executeServiceAction(this.paymentMeanService.deactivatePaymentMean(mean.id));
      if (res) {
        this.removeItemsFromView([mean.id]);
        this.showNotificationSwal('Désactivé !', 'Le moyen de paiement est maintenant inactif.', 'info');
      }
    }
  }

  private async setDefaultPaymentMean(mean: PaymentMean): Promise<void> {
    const result = await this.showConfirmationSwal('Définir par défaut ?', '', 'question', 'Définir par défaut');
    if (result.isConfirmed) {
      const res = await this.executeServiceAction(this.paymentMeanService.setAsDefault(mean.id));
      if (res) {
        this.refreshData(); // Refresh all data to correctly show the new default
        this.showNotificationSwal('Défini par défaut', 'Ce moyen de paiement est maintenant celui par défaut.', 'success');
      }
    }
  }

  // ===================================================================
  // ACTIONS DE GROUPE (BULK)
  // ===================================================================

  async bulkArchive(): Promise<void> {
    if (this.selectedPaymentMeans.length === 0) return this.showNotificationSwal('Aucune sélection', 'Veuillez sélectionner des éléments.', 'warning');
    const result = await this.showConfirmationSwal(`Archiver ${this.selectedPaymentMeans.length} éléments ?`, '', 'warning', 'Archiver');
    if (result.isConfirmed) {
      const requests = this.selectedPaymentMeans.map(m => this.paymentMeanService.deletePaymentMean(m.id));
      const success = await this.executeBulkAction(requests);
      if (success) this.showNotificationSwal('Archivage réussi', `${this.selectedPaymentMeans.length} éléments archivés.`, 'success');
    }
  }

  async bulkRestore(): Promise<void> {
    if (this.selectedPaymentMeans.length === 0) return this.showNotificationSwal('Aucune sélection', 'Veuillez sélectionner des éléments.', 'warning');
    const result = await this.showConfirmationSwal(`Restaurer ${this.selectedPaymentMeans.length} éléments ?`, '', 'question', 'Restaurer');
    if (result.isConfirmed) {
      const requests = this.selectedPaymentMeans.map(m => this.paymentMeanService.restorePaymentMean(m.id));
      const success = await this.executeBulkAction(requests);
      if (success) this.showNotificationSwal('Restauration réussie', `${this.selectedPaymentMeans.length} éléments restaurés.`, 'success');
    }
  }

  async bulkForceDelete(): Promise<void> {
    if (this.selectedPaymentMeans.length === 0) return this.showNotificationSwal('Aucune sélection', 'Veuillez sélectionner des éléments.', 'warning');
    const result = await this.showConfirmationSwal(`Suppression DÉFINITIVE de ${this.selectedPaymentMeans.length} éléments ?`, 'Cette action est IRRÉVERSIBLE.', 'error', 'Supprimer définitivement', true);
    if (result.isConfirmed) {
      const requests = this.selectedPaymentMeans.map(m => this.paymentMeanService.forceDeletePaymentMean(m.id));
      const success = await this.executeBulkAction(requests);
      if (success) this.showNotificationSwal('Suppression réussie', `${this.selectedPaymentMeans.length} éléments supprimés.`, 'error');
    }
  }

  // ===================================================================
  // MÉTHODES D'INTERFACE UTILISATEUR
  // ===================================================================

  openAddForm(): void {
    const dialogRef = this.dialog.open(PaymentMeanFormComponent, {
      width: '600px',
      disableClose: true,
      panelClass: 'fajma-dialog',
      data: { mode: 'create' }
    });
    dialogRef.afterClosed().pipe(takeUntil(this.destroy$)).subscribe(result => {
      if (result) {
        this.showNotificationSwal('Succès', 'Nouveau moyen de paiement ajouté.', 'success');
        this.refreshData();
      }
    });
  }

  editPaymentMean(mean: PaymentMean): void {
    const dialogRef = this.dialog.open(PaymentMeanFormComponent, {
      width: '600px',
      disableClose: true,
      panelClass: 'fajma-dialog',
      data: { mode: 'edit', paymentMeanId: mean.id }
    });
    dialogRef.afterClosed().pipe(takeUntil(this.destroy$)).subscribe(result => {
        if (result) {
            this.showNotificationSwal('Succès', 'Moyen de paiement mis à jour.', 'success');
            this.refreshData();
        }
    });
  }

  viewPaymentMeanDetails(mean: PaymentMean): void {
      // Décommenter et implémenter quand le composant de détail est prêt
      const dialogRef = this.dialog.open(PaymentMeanDetailComponent, {
        width: '800px',
        panelClass: 'fajma-dialog',
        data: { paymentMeanId: mean.id }
      });
      console.log('Affichage des détails pour:', mean);
      this.showNotificationSwal('Info', 'Fonctionnalité de détail en cours de développement.', 'info');
  }
  toggleViewMode(): void {
    this.viewMode = this.viewMode === 'cards' ? 'table' : 'cards';
  }

  // ===================================================================
  // GETTERS POUR LE TEMPLATE
  // ===================================================================

  get pageTitle(): string {
    return {
      'archived': 'Moyens de Paiement Archivés',
      'inactive': 'Moyens de Paiement Inactifs',
      'active': 'Gestion des Moyens de Paiement'
    }[this.mode];
  }

  get pageSubtitle(): string {
    return {
      'archived': 'Consultez, restaurez ou supprimez définitivement les moyens de paiement.',
      'inactive': 'Gérez les moyens de paiement qui ne sont plus actifs.',
      'active': 'Visualisez et gérez les moyens de paiement actifs des utilisateurs.'
    }[this.mode];
  }

  get availableBulkActions(): string[] {
    return {
      'archived': ['restore', 'forceDelete'],
      'inactive': ['activate', 'archive'],
      'active': ['deactivate', 'archive']
    }[this.mode];
  }

  // ===================================================================
  // UTILITAIRES & MÉTHODES PRIVÉES
  // ===================================================================

  private removeItemsFromView(idsToRemove: number[]): void {
      this.allPaymentMeans = this.allPaymentMeans.filter(m => !idsToRemove.includes(m.id));
      this.applyFilters();
      this.loadGlobalStats(); // Mettre à jour les compteurs
      this.selectedPaymentMeans = [];
  }

  private async executeServiceAction<T>(action$: any): Promise<T | null> {
    try {
      return await firstValueFrom(action$.pipe(
        catchError((err: any) => {
          this.showNotificationSwal('Erreur', err.message || 'L\'opération a échoué', 'error');
          return of(null);
        })
      ));
    } catch (err: any) {
      this.showNotificationSwal('Erreur inattendue', err.message, 'error');
      return null;
    }
  }

  private async executeBulkAction(requests: any[]): Promise<boolean> {
    this.isLoading = true;
    try {
      await firstValueFrom(forkJoin(requests));
      const idsToRemove = this.selectedPaymentMeans.map(m => m.id);
      this.removeItemsFromView(idsToRemove);
      return true;
    } catch (err: any) {
      this.showNotificationSwal('Erreur', err.message || 'Certaines opérations ont échoué', 'error');
      return false;
    } finally {
      this.isLoading = false;
    }
  }

  // ===================================================================
  // SWEETALERT
  // ===================================================================

  private showConfirmationSwal(title: string, html: string, icon: 'warning' | 'error' | 'question', confirmButtonText: string, isDestructive = false) {
    return Swal.fire({
      title,
      html,
      icon,
      showCancelButton: true,
      confirmButtonText,
      cancelButtonText: 'Annuler',
      focusCancel: !isDestructive,
      confirmButtonColor: isDestructive ? '#d33' : '#3085d6',
      customClass: {
        popup: 'fajma-swal-popup',
        title: 'fajma-swal-title',
        confirmButton: isDestructive ? 'fajma-btn-accent fajma-swal-confirm' : 'fajma-btn-primary fajma-swal-confirm',
        cancelButton: 'fajma-btn-secondary fajma-swal-cancel'
      }
    });
  }

  private swalToast = Swal.mixin({
    toast: true,
    position: 'top-end',
    showConfirmButton: false,
    timer: 3500,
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
