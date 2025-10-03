// src/app/features/transactions/transactions.component.ts
import { Component, OnInit, OnDestroy, ChangeDetectorRef, AfterViewInit } from '@angular/core';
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
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Subject, of } from 'rxjs';
import { takeUntil, debounceTime, distinctUntilChanged, finalize, catchError } from 'rxjs/operators';
import Swal from 'sweetalert2';

// Modèles
import { Transaction, TransactionUtils, TransactionFilter } from '../../core/models/transaction';

// Services
import { TransactionService } from './services/transaction.service';
import { AuthService } from '../../core/services/auth.service';

// Composants
import { TransactionListComponent, ViewMode, TransactionAction } from './components/transaction-list/transaction-list.component';
import { TransactionDetailComponent } from './components/transaction-detail/transaction-detail.component';
import { TransactionExportComponent } from './components/transaction-export/transaction-export.component';

// Env
import { environment } from '../../../environments/environment';

interface TransactionStats {
  total: number;
  totalAmount: number;
  deposits: number;
  depositsAmount: number;
  payments: number;
  paymentsAmount: number;
  pending: number;
  pendingAmount: number;
  thisMonth: number;
}

@Component({
  selector: 'app-transactions',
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
    MatProgressBarModule,
    MatProgressSpinnerModule,
    TransactionListComponent
  ],
  templateUrl: './transactions.component.html',
  styleUrls: ['./transactions.component.css']
})
export class TransactionsComponent implements OnInit, OnDestroy, AfterViewInit {
  private destroy$ = new Subject<void>();
  private keyHandler = (e: KeyboardEvent) => this.onKeyboardShortcut(e);

  // Forms
  searchForm!: FormGroup;
  filterForm!: FormGroup;

  // UI
  isLoading = false;
  showFilters = false;
  viewMode: ViewMode = 'cards';
  currentPage = 1;
  perPage = 15;
  totalTransactions = 0;
  totalPages = 0;
  isArchiveView = false;

  // Data
  selectedTransactions: Transaction[] = [];
  filteredTransactions: Transaction[] = [];
  allTransactions: Transaction[] = [];
  paginationInfo: any = {};

  // Query params
  currentParams: TransactionFilter = {};

  // Stats
  transactionStats: TransactionStats = {
    total: 0,
    totalAmount: 0,
    deposits: 0,
    depositsAmount: 0,
    payments: 0,
    paymentsAmount: 0,
    pending: 0,
    pendingAmount: 0,
    thisMonth: 0
  };

  // Options
  statusOptions = ['Tous', 'Payé', 'En attente', 'Échoué', 'Annulé'];
  typeOptions = ['Tous', 'deposit', 'payment', 'withdrawal'];

  // Permissions
  canManageTransactions = false;
  isAdmin = false;

  Object = Object;

  constructor(
    private fb: FormBuilder,
    private dialog: MatDialog,
    private snackBar: MatSnackBar,
    private transactionService: TransactionService,
    private authService: AuthService,
    private cdr: ChangeDetectorRef
  ) {
    this.initializeForms();
    this.checkUserPermissions();
  }

  // ===== Lifecycle =====
  ngOnInit(): void {
    this.setupSearch();
    this.setupFilters();
    this.loadFiltersFromStorage();
    this.loadInitialData();
  }

  ngAfterViewInit(): void {
    document.addEventListener('keydown', this.keyHandler);
    this.setupAutoRefresh();
  }

  ngOnDestroy(): void {
    document.removeEventListener('keydown', this.keyHandler);
    this.saveFiltersToStorage();
    this.destroy$.next();
    this.destroy$.complete();
  }

  // ===== Init =====
  private initializeForms(): void {
    this.searchForm = this.fb.group({ searchTerm: [''] });
    this.filterForm = this.fb.group({
      status: ['Tous'],
      type: ['Tous'],
      dateFrom: [''],
      dateTo: [''],
      amountMin: [''],
      amountMax: ['']
    });
  }

  private checkUserPermissions(): void {
    this.isAdmin = this.authService.isAdmin();
    this.canManageTransactions = this.authService.hasRole('admin') || this.authService.hasRole('medecin');
  }

  private setupSearch(): void {
    this.searchForm.get('searchTerm')?.valueChanges
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntil(this.destroy$))
      .subscribe((searchTerm) => {
        this.currentPage = 1;
        this.updateFilterParams({ search: searchTerm?.trim() || undefined });
      });
  }

  private setupFilters(): void {
    this.filterForm.valueChanges
      .pipe(debounceTime(500), takeUntil(this.destroy$))
      .subscribe((filters) => {
        this.currentPage = 1;
        const params: TransactionFilter = {};

        if (filters.type && filters.type !== 'Tous') params.type = filters.type;
        if (filters.status && filters.status !== 'Tous') params.status = this.mapStatusToBackend(filters.status);
        if (filters.dateFrom) params.date_from = this.formatDate(filters.dateFrom);
        if (filters.dateTo) params.date_to = this.formatDate(filters.dateTo);
        if (filters.amountMin) params.amount_min = parseFloat(filters.amountMin);
        if (filters.amountMax) params.amount_max = parseFloat(filters.amountMax);

        this.updateFilterParams(params);
      });
  }

  private setupAutoRefresh(): void {
    if (!environment.production) {
      setInterval(() => {
        if (!this.isLoading && document.visibilityState === 'visible') {
          this.loadTransactions();
        }
      }, 5 * 60 * 1000);
    }
  }

  private loadInitialData(): void {
    this.loadTransactions();
  }

  // ===== Data =====
  loadTransactions(resetPage = false): void {
    if (resetPage) this.currentPage = 1;

    const params: TransactionFilter = {
      ...this.currentParams,
      page: this.currentPage,
      per_page: this.perPage
    };

    this.isLoading = true;

    const loadMethod = this.isArchiveView
      ? this.transactionService.getTrashedAdmin(params)
      : (this.isAdmin
          ? this.transactionService.getAllTransactions(params)
          : this.transactionService.getUserTransactions(params));

    loadMethod
      .pipe(
        takeUntil(this.destroy$),
        finalize(() => this.isLoading = false),
        catchError(error => {
          this.handleError(error, `chargement des ${this.isArchiveView ? 'archives' : 'transactions'}`);
          return of(null);
        })
      )
      .subscribe((response) => {
        if (response) {
          this.allTransactions = response.data;
          this.filteredTransactions = response.data;
          this.updatePaginationInfo(response);
          if (!this.isArchiveView) {
            this.calculateStats(this.allTransactions);
          }
          this.cdr.detectChanges();
        }
      });
  }
  
  toggleArchiveView(): void {
    this.isArchiveView = !this.isArchiveView;
    this.clearFilters();
    this.loadTransactions(true);
  }

  private updatePaginationInfo(response: any): void {
    this.totalTransactions = response.pagination?.total || 0;
    this.currentPage = response.pagination?.current_page || 1;
    this.totalPages = response.pagination?.last_page || 1;
    this.paginationInfo = {
      total: response.pagination?.total || 0,
      currentPage: response.pagination?.current_page || 1,
      perPage: response.pagination?.per_page || this.perPage,
      lastPage: response.pagination?.last_page || 1,
      from: response.pagination?.from,
      to: response.pagination?.to
    };
  }

  private updateFilterParams(newParams: Partial<TransactionFilter>): void {
    this.currentParams = { ...this.currentParams, ...newParams };
    this.loadTransactions(true);
    this.saveFiltersToStorage();
  }

  private calculateStats(transactions: Transaction[]): void {
    this.transactionStats = {
      total: transactions.length,
      totalAmount: transactions.reduce((sum, t) => sum + t.amount, 0),
      deposits: transactions.filter(t => TransactionUtils.isCredit(t)).length,
      depositsAmount: transactions.filter(t => TransactionUtils.isCredit(t)).reduce((sum, t) => sum + t.amount, 0),
      payments: transactions.filter(t => TransactionUtils.isDebit(t)).length,
      paymentsAmount: transactions.filter(t => TransactionUtils.isDebit(t)).reduce((sum, t) => sum + t.amount, 0),
      pending: transactions.filter(t => TransactionUtils.isPending(t)).length,
      pendingAmount: transactions.filter(t => TransactionUtils.isPending(t)).reduce((sum, t) => sum + t.amount, 0),
      thisMonth: transactions.filter(t => {
        const date = new Date(t.transaction_date);
        const now = new Date();
        return date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear();
      }).length
    };
  }

  clearFilters(): void {
    this.filterForm.reset({
      status: 'Tous', type: 'Tous', dateFrom: '', dateTo: '', amountMin: '', amountMax: ''
    });
    this.searchForm.reset({ searchTerm: '' });
    this.currentParams = {};
    this.currentPage = 1;
    this.loadTransactions(true);
    if (!this.isArchiveView) {
        this.showNotificationSwal('Filtres effacés', 'Tous les filtres ont été réinitialisés', 'success');
    }
  }

  // ===== Actions sur les transactions =====
  onTransactionAction(action: TransactionAction): void {
    switch (action.type) {
      case 'view': this.viewTransaction(action.transaction); break;
      case 'receipt': this.downloadReceipt(action.transaction); break;
      case 'cancel': this.cancelTransaction(action.transaction); break;
      case 'archive': this.archiveTransaction(action.transaction); break;
      case 'restore': this.restoreTransaction(action.transaction); break;
      case 'forceDelete': this.forceDeleteTransaction(action.transaction); break;
    }
  }
  
  archiveTransaction(transaction: Transaction): void {
    Swal.fire({
      title: 'Archiver la transaction ?',
      html: `<div style="text-align:center;padding:10px 0;">
              <div style="font-size:3rem;margin-bottom:10px;color:#6c757d;">📦</div>
              <p>La transaction <strong>${transaction.transaction_uid}</strong> sera déplacée dans les archives.</p>
            </div>`,
      confirmButtonText: 'Oui, archiver',
      cancelButtonText: 'Annuler',
      showCancelButton: true,
      focusCancel: true,
      icon: 'question',
      customClass: {
        popup: 'fajma-swal-popup',
        title: 'fajma-swal-title',
        confirmButton: 'fajma-btn-primary fajma-swal-confirm',
        cancelButton: 'fajma-swal-cancel'
      }
    }).then((result) => {
      if (result.isConfirmed) {
        this.transactionService.softDelete(transaction.transaction_uid).subscribe({
          next: (message) => {
            this.showNotificationSwal('Archivée', message, 'success');
            this.loadTransactions();
          },
          error: (err) => this.handleError(err, 'archivage de la transaction')
        });
      }
    });
  }

  restoreTransaction(transaction: Transaction): void {
     Swal.fire({
      title: 'Restaurer la transaction ?',
      html: `<div style="text-align:center;padding:10px 0;">
              <div style="font-size:3rem;margin-bottom:10px;color:var(--fajma-primary);">♻️</div>
              <p>La transaction <strong>${transaction.transaction_uid}</strong> sera restaurée.</p>
            </div>`,
      confirmButtonText: 'Oui, restaurer',
      cancelButtonText: 'Annuler',
      showCancelButton: true,
      focusCancel: true,
      icon: 'info',
      customClass: {
        popup: 'fajma-swal-popup',
        title: 'fajma-swal-title',
        confirmButton: 'fajma-btn-primary fajma-swal-confirm',
        cancelButton: 'fajma-swal-cancel'
      }
    }).then((result) => {
      if(result.isConfirmed) {
        this.transactionService.restore(transaction.transaction_uid).subscribe({
          next: () => {
            this.showNotificationSwal('Restaurée', `La transaction a été restaurée.`, 'success');
            this.loadTransactions();
          },
          error: (err) => this.handleError(err, 'restauration de la transaction')
        });
      }
    });
  }

  forceDeleteTransaction(transaction: Transaction): void {
    Swal.fire({
      title: 'Suppression DÉFINITIVE',
      html: `<div style="text-align:center;padding:10px 0;">
              <div style="font-size:3rem;margin-bottom:10px;color:var(--fajma-accent);">⚠️</div>
              <p>Supprimer définitivement <strong>${transaction.transaction_uid}</strong> ?</p>
              <div style="background:#ffebee;padding:15px;border-radius:8px;margin-top:10px;">
                <strong style="color:#d32f2f;">ATTENTION :</strong><br>
                <small>Cette action est <strong>IRRÉVERSIBLE</strong>.</small>
              </div>
            </div>`,
      confirmButtonText: 'Oui, supprimer',
      cancelButtonText: 'Annuler',
      showCancelButton: true,
      focusCancel: true,
      icon: 'warning',
      customClass: {
        popup: 'fajma-swal-popup',
        title: 'fajma-swal-title',
        confirmButton: 'fajma-btn-accent fajma-swal-confirm',
        cancelButton: 'fajma-swal-cancel'
      }
    }).then((result) => {
      if (result.isConfirmed) {
        this.transactionService.forceDelete(transaction.transaction_uid).subscribe({
          next: (message) => {
            this.showNotificationSwal('Supprimée', message, 'success');
            this.loadTransactions();
          },
          error: (err) => this.handleError(err, 'suppression définitive')
        });
      }
    });
  }

  onSelectionChange(selectedTransactions: Transaction[]): void {
    this.selectedTransactions = selectedTransactions;
  }

  onSelectAll(): void {
    // géré par TransactionListComponent
  }

  newDeposit(): void {
    this.showNotificationSwal('Fonctionnalité', 'Création de dépôt en cours de développement', 'info');
  }

  viewTransaction(transaction: Transaction): void {
    this.dialog.open(TransactionDetailComponent, {
      width: '900px',
      maxWidth: '95vw',
      maxHeight: '90vh',
      data: {
        transaction,
        isAdmin: this.isAdmin,
        isArchiveView: this.isArchiveView
      },
      panelClass: 'fajma-dialog'
    }).afterClosed().subscribe(result => {
      if (result) {
        this.loadTransactions();
        if(result.action) {
           this.showNotificationSwal('Action réussie', `La transaction a été ${result.action}.`, 'success');
        }
      }
    });
  }

  downloadReceipt(transaction: Transaction): void {
    Swal.fire({
      title: 'Génération du reçu...',
      html: 'Veuillez patienter...',
      allowOutsideClick: false,
      showConfirmButton: false,
      didOpen: () => Swal.showLoading(),
      customClass: { popup: 'fajma-swal-loading' }
    });

    this.transactionService.getReceipt(transaction.transaction_uid)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (blob) => {
          Swal.close();
          const url = window.URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `recu-${transaction.transaction_uid}.pdf`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          window.URL.revokeObjectURL(url);
          this.showNotificationSwal('Reçu téléchargé', 'Le téléchargement a commencé.', 'success');
        },
        error: (error) => this.handleError(error, 'génération du reçu')
      });
  }

  cancelTransaction(transaction: Transaction): void {
    if (!TransactionUtils.isPending(transaction)) {
      this.showNotificationSwal('Impossible', 'Seules les transactions en attente peuvent être annulées', 'warning');
      return;
    }

    Swal.fire({
      title: 'Annuler la transaction',
      html: `
        <div style="text-align: center; padding: 20px;">
          <div style="font-size: 4rem; color: #ff9800; margin-bottom: 16px;">⚠️</div>
          <p>Voulez-vous annuler la transaction pour <strong>${TransactionUtils.formatAmount(transaction.amount)}</strong> ?</p>
        </div>
      `,
      showCancelButton: true,
      confirmButtonText: '⚠️ Annuler la transaction',
      cancelButtonText: 'Retour',
      customClass: {
        popup: 'fajma-swal-popup',
        title: 'fajma-swal-title',
        confirmButton: 'fajma-btn-accent fajma-swal-confirm',
        cancelButton: 'fajma-swal-cancel'
      }
    }).then((result) => {
      if (result.isConfirmed) {
        this.transactionService.cancelTransaction(transaction.transaction_uid)
          .pipe(takeUntil(this.destroy$))
          .subscribe({
            next: () => {
              this.showNotificationSwal('Annulée', 'La transaction a été annulée avec succès.', 'success');
              this.loadTransactions();
            },
            error: (error) => this.handleError(error, 'annulation de la transaction')
          });
      }
    });
  }

  // ===== Bulk Actions =====
  bulkExport(): void {
    if (this.selectedTransactions.length === 0) {
        this.showNoSelectionWarning();
        return;
    }
    this.exportTransactions();
  }

  // ===== Utils =====
  // ✅ CORRECTION : Gérer le cas où 'amount' est undefined
  formatCurrency(amount: number | undefined): string {
    if (amount === undefined || amount === null) {
      return '0 FCFA';
    }
    return TransactionUtils.formatAmount(amount);
  }

  toggleFilters(): void {
    this.showFilters = !this.showFilters;
  }

  toggleViewMode(): void {
    this.viewMode = this.viewMode === 'table' ? 'cards' : 'table';
  }

  exportTransactions(): void {
    this.dialog.open(TransactionExportComponent, {
      width: '800px',
      maxWidth: '95vw',
      maxHeight: '90vh',
      data: {
        transactions: this.filteredTransactions,
        selectedTransactions: this.selectedTransactions,
        isAdmin: this.isAdmin,
        currentFilters: this.currentParams
      },
      panelClass: 'fajma-dialog'
    });
  }

  refreshData(): void {
    this.loadTransactions();
    this.showNotificationSwal('Actualisation', 'Données mises à jour', 'info');
  }

  // ✅ CORRECTION : Ajout des méthodes de filtre manquantes
  filterByType(type: string): void {
    this.filterForm.patchValue({ type });
    this.updateFilterParams({ type: type === 'Tous' ? undefined : type });
  }

  filterByStatus(status: string): void {
    this.filterForm.patchValue({ status });
    const mappedStatus = status === 'Tous' ? undefined : this.mapStatusToBackend(status);
    this.updateFilterParams({ status: mappedStatus });
  }
  
  // ===== Helpers =====
  private mapStatusToBackend(status: string): string {
    const mapping: { [key: string]: string } = {
      'Payé': 'paid', 'En attente': 'pending', 'Échoué': 'failed', 'Annulé': 'cancelled'
    };
    return mapping[status] || status;
  }

  private formatDate(date: Date): string {
    if (!date) return '';
    const d = new Date(date);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  // ===== Erreurs et Notifications =====
  handleError(error: any, operation: string): void {
    console.error(`Erreur lors de ${operation}:`, error);
    let message = 'Une erreur inattendue s\'est produite.';
    if (error?.error?.message) message = error.error.message;
    else if (error?.message) message = error.message;
    else if (typeof error === 'string') message = error;
    
    Swal.fire({
        title: 'Erreur !',
        text: message,
        icon: 'error',
        customClass: {
            popup: 'fajma-swal-popup',
            title: 'fajma-swal-title',
            confirmButton: 'fajma-btn-accent fajma-swal-confirm'
        }
    });
  }
  
  private swalToast = Swal.mixin({
    toast: true,
    position: 'top-end',
    showConfirmButton: false,
    timer: 3500,
    timerProgressBar: true,
    customClass: { 
        popup: 'fajma-swal-popup',
        timerProgressBar: 'fajma-progress-bar'
    },
    didOpen: (toast) => {
      toast.addEventListener('mouseenter', Swal.stopTimer);
      toast.addEventListener('mouseleave', Swal.resumeTimer);
    }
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

  private showNoSelectionWarning(): void {
    Swal.fire({
      title: 'Aucune sélection',
      text: 'Veuillez sélectionner au moins une transaction.',
      icon: 'warning',
      customClass: {
        popup: 'fajma-swal-popup',
        title: 'fajma-swal-title',
        confirmButton: 'fajma-btn-primary fajma-swal-confirm'
      }
    });
  }

  // ===== Raccourcis =====
  onKeyboardShortcut(event: KeyboardEvent): void {
    if (event.ctrlKey || event.metaKey) {
      switch (event.key) {
        case 'f': case 'F': event.preventDefault(); this.focusSearchField(); break;
        case 'n': case 'N': if (this.canManageTransactions && !this.isArchiveView) { event.preventDefault(); this.newDeposit(); } break;
        case 'r': case 'R': event.preventDefault(); this.refreshData(); break;
        case 'e': case 'E': event.preventDefault(); this.exportTransactions(); break;
      }
    }
    if (event.key === 'Escape' && this.showFilters) {
      this.toggleFilters();
    }
  }

  private focusSearchField(): void {
    const el = document.querySelector('input[formControlName="searchTerm"]') as HTMLInputElement;
    el?.focus();
    el?.select();
  }
  
  // Getters
  get hasTransactions(): boolean { return this.filteredTransactions.length > 0; }
  get hasSelection(): boolean { return this.selectedTransactions.length > 0; }
  get isAllSelected(): boolean { return this.hasTransactions && this.selectedTransactions.length === this.filteredTransactions.length; }
  get isPartiallySelected(): boolean { return this.hasSelection && !this.isAllSelected; }
  get currentUser(): any { return this.authService.getCurrentUserSync(); }
  get sessionInfo(): any { return this.authService.getSessionInfo(); }
  get activeFiltersCount(): number { return Object.keys(this.currentParams).filter(k => k !== 'page' && k !== 'per_page').length; }

  // Persistence
  private saveFiltersToStorage(): void {
    try {
      if (typeof Storage !== 'undefined') {
        localStorage.setItem('fajma_transactions_filters', JSON.stringify(this.currentParams));
      }
    } catch (e) {
      console.warn('Impossible de sauvegarder les filtres:', e);
    }
  }

  private loadFiltersFromStorage(): void {
    try {
      if (typeof Storage !== 'undefined') {
        const saved = localStorage.getItem('fajma_transactions_filters');
        if (saved) {
          this.currentParams = JSON.parse(saved);
          this.updateFormFromParams();
        }
      }
    } catch (e) {
      console.warn('Impossible de charger les filtres sauvegardés:', e);
    }
  }

  private updateFormFromParams(): void {
    if (this.currentParams.search !== undefined) {
      this.searchForm.patchValue({ searchTerm: this.currentParams.search || '' }, { emitEvent: false });
    }
  }

  // Debug
  debugTransactions(): void {
    if (!environment.production) {
      console.group(`🔍 Debug Transactions Component (Mode: ${this.isArchiveView ? 'Archives' : 'Actives'})`);
      console.log('📊 Stats:', this.transactionStats);
      console.log('💳 Transactions:', this.filteredTransactions);
      console.log('🔍 Params:', this.currentParams);
      console.log('📄 Pagination:', this.paginationInfo);
      console.log('✅ Selected:', this.selectedTransactions);
      console.log('🔐 Permissions:', { canManageTransactions: this.canManageTransactions, isAdmin: this.isAdmin });
      console.groupEnd();
    }
  }
}

