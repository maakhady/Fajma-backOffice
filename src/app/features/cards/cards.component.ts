// src/app/features/cards/cards.component.ts - VERSION COMPLÈTE AVEC 4 MODES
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

import { CardService } from './services/card.service';
import { Card, CardStats, CardUtils, RechargeResponse, RechargeRequest, BlockCardRequest, Transaction, CardAction } from '../../core/models/card';
import { CardListComponent, ViewMode } from './components/card-list/card-list.component';
import { CardFormComponent } from './components/card-form/card-form.component';
import { RechargeDialogComponent } from './components/recharge-dialog/recharge-dialog.component';
import { CardDetailComponent } from './components/card-detail/card-detail.component';

export type CardMode = 'active' | 'blocked' | 'deactivated' | 'archived'| 'expired' ;

export interface CardActionEvent {
  type: CardAction;
  card: Card;
}

@Component({
  selector: 'app-cards',
  standalone: true,
  encapsulation: ViewEncapsulation.None,
  imports: [
    CommonModule, FormsModule, ReactiveFormsModule, MatCardModule, MatButtonModule,
    MatIconModule, MatInputModule, MatFormFieldModule, MatSelectModule, MatDialogModule,
    MatTooltipModule, MatDatepickerModule, MatNativeDateModule, MatSnackBarModule,
    MatProgressSpinnerModule, CardListComponent
  ],
  templateUrl: './cards.component.html',
  styleUrls: ['./cards.component.css']
})
export class CardsComponent implements OnInit, OnDestroy {
  @Input() mode: CardMode = 'active';
  private destroy$ = new Subject<void>();

  // Titres dynamiques
  pageTitle: string = 'Gestion des Cartes';
  pageSubtitle: string = 'Gérez efficacement les cartes physiques et virtuelles de votre plateforme Fajma';

  searchForm: FormGroup;
  filterForm: FormGroup;
  isLoading = false;
  showFilters = false;
  viewMode: ViewMode = 'cards';
  currentUserRole: 'admin' | 'manager' | 'viewer' = 'admin';
  selectedCards: Card[] = [];
  filteredCards: Card[] = [];
  allCards: Card[] = [];
  
  canCreateCard = true;
  canManageCards = true; 

  cardStats: CardStats = {
    total: 0,
    physical: 0,
    virtual: 0,
    activated: 0,
    deactivated: 0,
    blocked: 0,
    expired: 0,
    totalBalance: 0,
    monthlyTransactions: 0
  };

  constructor(
    private fb: FormBuilder,
    private dialog: MatDialog,
    private route: ActivatedRoute,
    public router: Router,
    private cardService: CardService
  ) {
    this.searchForm = this.fb.group({ searchTerm: [''] });
    this.filterForm = this.fb.group({
      type: ['all'],
      status: ['all'],
      user: [''],
      balanceMin: [''],
      balanceMax: [''],
      expirationDate: [''],
      dateFrom: [''],
      dateTo: ['']
    });
  }

  ngOnInit(): void {
    // Détection du mode via query params
    this.route.queryParams.pipe(takeUntil(this.destroy$)).subscribe(params => {
      const status = params['status'];
      if (status === 'blocked' || status === 'deactivated' || status === 'archived' || status === 'expired') {
        this.mode = status;
      } else {
        this.mode = 'active';
      }
      this.updatePageTitles();
      this.loadCardsBasedOnMode();
    });

    this.setupSearch();
    this.setupFilters();
  }

  /**
   * Met à jour les titres de la page selon le mode actuel
   */
  updatePageTitles(): void {
    switch (this.mode) {
      case 'active':
        this.pageTitle = 'Gestion des Cartes';
        this.pageSubtitle = 'Gérez efficacement les cartes physiques et virtuelles de votre plateforme Fajma';
        break;
      case 'blocked':
        this.pageTitle = 'Cartes Bloquées';
        this.pageSubtitle = 'Gérez les cartes temporairement bloquées pour des raisons de sécurité';
        break;
      case 'deactivated':
        this.pageTitle = 'Cartes Désactivées';
        this.pageSubtitle = 'Consultez les cartes désactivées et gérez leur réactivation';
        break;
      case 'archived':
        this.pageTitle = 'Cartes Archivées';
        this.pageSubtitle = 'Consultez les cartes archivées et gérez leur restauration';
        break;
      case 'expired':
        this.pageTitle = 'Cartes Expirées';
        this.pageSubtitle = 'Consultez les cartes expirées nécessitant un renouvellement';
        break;
    }
  }

  /**
   * Chargement des cartes selon le mode
   */
  private loadCardsBasedOnMode(): void {
    switch(this.mode) {
      case 'blocked':
        this.loadBlockedCards();
        break;
      case 'deactivated':
        this.loadDeactivatedCards();
        break;
      case 'archived':
        this.loadArchivedCards();
        break;
      case 'expired':
        this.loadExpiredCards();
        break;
      default:
        this.loadActiveCards();
        break;
    }
  }

  /**
   * Charge les cartes actives
   */
  loadActiveCards(): void {
    this.isLoading = true;
    this.cardService.getAllCards().pipe(
      takeUntil(this.destroy$),
      map(cards => cards.filter(card => card.status === 'activated')),
      catchError(error => {
        console.error('Erreur lors du chargement des cartes actives:', error);
        this.showNotificationSwal('Erreur', 'Erreur lors du chargement des données', 'error');
        return of([]);
      }),
      finalize(() => { this.isLoading = false; })
    ).subscribe(cards => {
      this.allCards = cards ?? [];
      this.filteredCards = [...this.allCards];
      this.calculateStats();
    });
  }

  /**
   * Charge les cartes bloquées
   */
  private loadBlockedCards(): void {
    this.isLoading = true;
    this.cardService.getAllCards().pipe(
      takeUntil(this.destroy$),
      map(cards => cards.filter(card => card.status === 'blocked')),
      catchError(error => {
        console.error('Erreur lors du chargement des cartes bloquées:', error);
        this.showNotificationSwal('Erreur', 'Erreur lors du chargement des données', 'error');
        return of([]);
      }),
      finalize(() => { this.isLoading = false; })
    ).subscribe(cards => {
      this.allCards = cards;
      this.filteredCards = [...this.allCards];
      this.calculateStats();
    });
  }

  /**
   * Charge les cartes désactivées
   */
  private loadDeactivatedCards(): void {
    this.isLoading = true;
    this.cardService.getAllCards().pipe(
      takeUntil(this.destroy$),
      map(cards => cards.filter(card => card.status === 'deactivated')),
      catchError(error => {
        console.error('Erreur lors du chargement des cartes désactivées:', error);
        this.showNotificationSwal('Erreur', 'Erreur lors du chargement des données', 'error');
        return of([]);
      }),
      finalize(() => { this.isLoading = false; })
    ).subscribe(cards => {
      this.allCards = cards;
      this.filteredCards = [...this.allCards];
      this.calculateStats();
    });
  }

  /**
   * Charge les cartes archivées
   */
  private loadArchivedCards(): void {
    this.isLoading = true;
    this.cardService.getArchivedCards().pipe(
      takeUntil(this.destroy$),
      catchError(error => {
        console.error('Erreur lors du chargement des cartes archivées:', error);
        this.showNotificationSwal('Erreur', 'Erreur lors du chargement des données', 'error');
        return of([]);
      }),
      finalize(() => { this.isLoading = false; })
    ).subscribe(cards => {
      this.allCards = cards;
      this.filteredCards = [...this.allCards];
      this.calculateStats();
    });
  }

  /**
   * Charge les cartes expirées
   */
  private loadExpiredCards(): void {
    this.isLoading = true;
    this.cardService.getAllCards().pipe(
      takeUntil(this.destroy$),
      map(cards => cards.filter(card => CardUtils.isExpired(card))),
      catchError(error => {
        console.error('Erreur lors du chargement des cartes expirées:', error);
        this.showNotificationSwal('Erreur', 'Erreur lors du chargement des données', 'error');
        return of([]);
      }),
      finalize(() => { this.isLoading = false; })
    ).subscribe(cards => {
      this.allCards = cards;
      this.filteredCards = [...this.allCards];
      this.calculateStats();
    });
  }

  /**
   * Navigation vers les cartes bloquées
   */
  getBlocked(): void {
    this.router.navigate(['/cards'], { queryParams: { status: 'blocked' } });
  }

  /**
   * Navigation vers les cartes désactivées
   */
  getDeactivated(): void {
    this.router.navigate(['/cards'], { queryParams: { status: 'deactivated' } });
  }

  /**
   * Navigation vers les cartes archivées
   */
  getArchived(): void {
    this.router.navigate(['/cards'], { queryParams: { status: 'archived' } });
  }

  /**
   * Navigation vers les cartes expirées
   */
  getExpired(): void {
    this.router.navigate(['/cards'], { queryParams: { status: 'expired' } });
  }

  /**
   * Retourne le label approprié pour les filtres de date selon le mode
   */
  getDateFilterLabel(type: 'from' | 'to'): string {
    const labels = {
      active: {
        from: 'Créée depuis le',
        to: 'Créée jusqu\'au'
      },
      blocked: {
        from: 'Bloquée depuis le',
        to: 'Bloquée jusqu\'au'
      },
      deactivated: {
        from: 'Désactivée depuis le',
        to: 'Désactivée jusqu\'au'
      },
      archived: {
        from: 'Archivée depuis le',
        to: 'Archivée jusqu\'au'
      },
      expired: {
        from: 'Expirée depuis le',
        to: 'Expirée jusqu\'au'
      }
    };

    return labels[this.mode][type];
  }

  refreshData(): void {
    this.selectedCards = [];
    this.loadCardsBasedOnMode();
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
    this.cardStats = CardUtils.calculateStats(this.filteredCards);
  }

  applyFilters(): void {
    const rawSearch = (this.searchForm.get('searchTerm')?.value ?? '').toString();
    const searchTerm = rawSearch.trim().toLowerCase();
    const filters = this.filterForm.value as {
      type: 'all' | 'physical' | 'virtual';
      status: 'all' | 'activated' | 'deactivated' | 'blocked';
      user: string;
      balanceMin: string | number | null;
      balanceMax: string | number | null;
      expirationDate: Date | '' | null;
      dateFrom: Date | '' | null;
      dateTo: Date | '' | null;
    };

    let filtered = [...this.allCards];

    if (searchTerm) {
      filtered = filtered.filter(card => {
        const cardNumber = card.card_number?.toLowerCase() ?? '';
        const holderName = CardUtils.getCardHolderName(card).toLowerCase();
        const email = card.user?.email?.toLowerCase() ?? '';
        return cardNumber.includes(searchTerm) || holderName.includes(searchTerm) || email.includes(searchTerm);
      });
    }

    // Filtre par porteur
    if (filters.user && filters.user.trim()) {
      const userSearch = filters.user.trim().toLowerCase();
      filtered = filtered.filter(card => {
        const holderName = CardUtils.getCardHolderName(card).toLowerCase();
        return holderName.includes(userSearch);
      });
    }

    filtered = CardUtils.filterCards(filtered, {
      type: filters.type,
      status: filters.status,
      dateFrom: filters.dateFrom || undefined,
      dateTo: filters.dateTo || undefined,
    });

    const min = filters.balanceMin === '' || filters.balanceMin == null ? null : Number(filters.balanceMin);
    const max = filters.balanceMax === '' || filters.balanceMax == null ? null : Number(filters.balanceMax);

    if (!Number.isNaN(min as number) && min != null) {
      filtered = filtered.filter(card => card.balance >= (min as number));
    }
    if (!Number.isNaN(max as number) && max != null) {
      filtered = filtered.filter(card => card.balance <= (max as number));
    }

    // Filtre par date d'expiration
    if (filters.expirationDate) {
      const expiryDate = new Date(filters.expirationDate);
      filtered = filtered.filter(card => {
        if (!card.expires_at) return false;
        return new Date(card.expires_at) <= expiryDate;
      });
    }

    this.filteredCards = filtered;
    this.calculateStats();
  }

  addCard(): void {
    if (this.mode !== 'active') {
      this.showNotificationSwal('Action non autorisée', 'Ajout uniquement possible dans la vue active', 'warning');
      return;
    }
    const dialogRef = this.dialog.open(CardFormComponent, {
      width: '90vw',
      maxWidth: '800px',
      disableClose: true,
      panelClass: 'fajma-dialog',
      data: { mode: 'create' as const, card: null }
    });
    dialogRef.afterClosed().subscribe((created: Card | null) => {
      if (!created) return;
      this.allCards = [created, ...this.allCards];
      this.applyFilters();
      this.showNotificationSwal('Succès', 'Carte créée avec succès', 'success');
    });
  }

  exportCards(): void {
    this.isLoading = true;
    try {
      const dataStr = JSON.stringify(this.filteredCards, null, 2);
      const dataUri = 'data:application/json;charset=utf-8,' + encodeURIComponent(dataStr);
      const modeLabel = this.mode === 'blocked' ? 'bloquees' 
                      : this.mode === 'deactivated' ? 'desactivees' 
                      : this.mode === 'archived' ? 'archivees' 
                      : this.mode === 'expired' ? 'expirees'
                      : 'actives';
      const exportFileDefaultName = `cartes_${modeLabel}_${new Date().toISOString().split('T')[0]}.json`;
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
  }

  clearFilters(): void {
    this.filterForm.reset({
      type: 'all',
      status: 'all',
      user: '',
      balanceMin: '',
      balanceMax: '',
      expirationDate: '',
      dateFrom: '',
      dateTo: ''
    });
    this.searchForm.reset({ searchTerm: '' });
    this.applyFilters();
    this.showNotificationSwal('Filtres effacés', 'Tous les filtres ont été réinitialisés', 'success');
  }

  /**
   * Actions de groupe - Activer plusieurs cartes
   */
  async bulkActivate(): Promise<void> {
    if (this.selectedCards.length === 0) {
      this.showNotificationSwal('Aucun élément', 'Aucune carte sélectionnée', 'warning');
      return;
    }

    const result = await Swal.fire({
      title: 'Activer les cartes',
      html: `<div style="text-align:center;padding:10px 0;">
        <div style="font-size:3rem;margin-bottom:10px;">✅</div>
        <p>Activer <strong>${this.selectedCards.length}</strong> carte(s) ?</p></div>`,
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
          const cardIds = this.selectedCards.map(c => c.id);
          const results = await firstValueFrom(
            this.cardService.bulkActivate({ card_ids: cardIds }).pipe(
              takeUntil(this.destroy$),
              catchError(error => {
                console.error('Erreur:', error);
                Swal.showValidationMessage(`Erreur: ${error.message || 'Impossible d\'activer'}`);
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
      const idsToRemove = this.selectedCards.map(c => c.id);
      this.allCards = this.allCards.filter(c => !idsToRemove.includes(c.id));
      this.applyFilters();
      this.calculateStats();
      this.selectedCards = [];
      this.showNotificationSwal('Activées', `${idsToRemove.length} carte(s) activée(s)`, 'success');
    }
  }

  /**
   * Actions de groupe - Bloquer plusieurs cartes
   */
  async bulkBlock(): Promise<void> {
    if (this.selectedCards.length === 0) {
      this.showNotificationSwal('Aucun élément', 'Aucune carte sélectionnée', 'warning');
      return;
    }

    const result = await Swal.fire({
      title: 'Bloquer les cartes',
      html: `<div style="text-align:center;padding:10px 0;">
        <div style="font-size:3rem;margin-bottom:10px;color:#ff9800;">🚫</div>
        <p>Bloquer <strong>${this.selectedCards.length}</strong> carte(s) ?</p></div>`,
      input: 'text',
      inputPlaceholder: 'Raison du blocage (obligatoire)',
      inputValidator: (value) => {
        if (!value) return 'La raison est obligatoire';
        return null;
      },
      confirmButtonText: 'Bloquer',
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
      preConfirm: async (reason) => {
        try {
          const cardIds = this.selectedCards.map(c => c.id);
          const results = await firstValueFrom(
            this.cardService.bulkBlock({ card_ids: cardIds, reason }).pipe(
              takeUntil(this.destroy$),
              catchError(error => {
                Swal.showValidationMessage(`Erreur: ${error.message}`);
                return of(null);
              })
            )
          );
          return results;
        } catch (error) {
          Swal.showValidationMessage('Erreur lors du blocage');
          return null;
        }
      }
    });

    if (result.isConfirmed && result.value) {
      const idsToRemove = this.selectedCards.map(c => c.id);
      this.allCards = this.allCards.filter(c => !idsToRemove.includes(c.id));
      this.applyFilters();
      this.selectedCards = [];
      this.showNotificationSwal('Bloquées', `${idsToRemove.length} carte(s) bloquée(s)`, 'warning');
    }
  }

  /**
   * Actions de groupe - Désactiver plusieurs cartes
   */
  async bulkDeactivate(): Promise<void> {
    if (this.selectedCards.length === 0) {
      this.showNotificationSwal('Aucun élément', 'Aucune carte sélectionnée', 'warning');
      return;
    }

    const result = await Swal.fire({
      title: 'Désactiver les cartes',
      html: `<div style="text-align:center;padding:10px 0;">
        <div style="font-size:3rem;margin-bottom:10px;">⏸️</div>
        <p>Désactiver <strong>${this.selectedCards.length}</strong> carte(s) ?</p></div>`,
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
          const cardIds = this.selectedCards.map(c => c.id);
          // Si vous avez bulkDeactivate dans le service, utilisez-le
          // Sinon, désactivation une par une
          const results = await Promise.all(
            cardIds.map(id => firstValueFrom(
              this.cardService.deactivate(id).pipe(
                catchError(error => of(null))
              )
            ))
          );
          return results;
        } catch (error) {
          Swal.showValidationMessage('Erreur lors de la désactivation');
          return null;
        }
      }
    });

    if (result.isConfirmed && result.value) {
      const idsToRemove = this.selectedCards.map(c => c.id);
      this.allCards = this.allCards.filter(c => !idsToRemove.includes(c.id));
      this.applyFilters();
      this.selectedCards = [];
      this.showNotificationSwal('Désactivées', `${idsToRemove.length} carte(s) désactivée(s)`, 'info');
    }
  }

  /**
   * Actions de groupe - Archiver ou Supprimer définitivement
   */
  async bulkDelete(): Promise<void> {
    if (this.selectedCards.length === 0) {
      this.showNotificationSwal('Aucun élément', 'Aucune carte sélectionnée', 'warning');
      return;
    }

    const isArchived = this.mode === 'archived';
    
    const result = await Swal.fire({
      title: isArchived ? 'Suppression définitive' : 'Archiver les cartes',
      html: `<div style="text-align:center;padding:10px 0;">
        <div style="font-size:3rem;margin-bottom:10px;color:#f44336;">⚠️</div>
        <p>${isArchived ? 'Supprimer définitivement' : 'Archiver'} <strong>${this.selectedCards.length}</strong> carte(s) ?</p>
        ${isArchived ? '<div style="background:#ffebee;padding:15px;border-radius:8px;margin-top:10px;"><strong style="color:#d32f2f;">ATTENTION :</strong><br><small>Cette action est <strong>IRRÉVERSIBLE</strong>.</small></div>' : ''}</div>`,
      confirmButtonText: isArchived ? 'Supprimer définitivement' : 'Archiver',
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
      preConfirm: async () => {
        try {
          const cardIds = this.selectedCards.map(c => c.id);
          const results = await firstValueFrom(
            this.cardService.bulkDelete({ card_ids: cardIds }).pipe(
              takeUntil(this.destroy$),
              catchError(error => {
                Swal.showValidationMessage(`Erreur: ${error.message}`);
                return of(null);
              })
            )
          );
          return results;
        } catch (error) {
          Swal.showValidationMessage('Erreur lors de la suppression');
          return null;
        }
      }
    });

    if (result.isConfirmed && result.value) {
      const idsToRemove = this.selectedCards.map(c => c.id);
      this.allCards = this.allCards.filter(c => !idsToRemove.includes(c.id));
      this.applyFilters();
      this.selectedCards = [];
      this.showNotificationSwal(
        isArchived ? 'Supprimées' : 'Archivées', 
        `${idsToRemove.length} carte(s) ${isArchived ? 'supprimée(s) définitivement' : 'archivée(s)'}`, 
        'error'
      );
    }
  }

  /**
   * Actions de groupe - Restaurer plusieurs cartes archivées
   */
  async bulkRestore(): Promise<void> {
    if (this.selectedCards.length === 0) {
      this.showNotificationSwal('Aucun élément', 'Aucune carte sélectionnée', 'warning');
      return;
    }

    const result = await Swal.fire({
      title: 'Restaurer les cartes',
      html: `<div style="text-align:center;padding:10px 0;">
        <div style="font-size:3rem;margin-bottom:10px;">♻️</div>
        <p>Restaurer <strong>${this.selectedCards.length}</strong> carte(s) archivée(s) ?</p></div>`,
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
          const cardIds = this.selectedCards.map(c => c.id);
          // Restauration une par une car il n'y a pas de bulkRestore dans le service
          const results = await Promise.all(
            cardIds.map(id => firstValueFrom(
              this.cardService.restore(id).pipe(
                catchError(error => of(null))
              )
            ))
          );
          return results;
        } catch (error) {
          Swal.showValidationMessage('Erreur lors de la restauration');
          return null;
        }
      }
    });

    if (result.isConfirmed && result.value) {
      const idsToRemove = this.selectedCards.map(c => c.id);
      this.allCards = this.allCards.filter(c => !idsToRemove.includes(c.id));
      this.applyFilters();
      this.selectedCards = [];
      this.showNotificationSwal('Restaurées', `${idsToRemove.length} carte(s) restaurée(s)`, 'success');
    }
  }

  onCardAction(event: CardActionEvent): void {
    const { type, card } = event;
    
    // Le switch peut maintenant comparer 'type' avec 'CardAction'
    switch (type) {
      case 'view': this.viewCardDetails(card); break;
      case 'edit': this.editCard(card); break;
      case 'activate': this.activateCard(card); break;
      case 'deactivate': this.deactivateCard(card); break;
      case 'block': this.blockCard(card); break;
      case 'unblock': this.unblockCard(card); break;
      case 'recharge': this.rechargeCard(card); break;
      case 'renew': this.renewCard(card); break;
      case 'delete': this.archiveCard(card); break;
      case 'restore': this.restoreCard(card); break;
      case 'forceDelete': this.forceDeleteCard(card); break;
      default: console.warn('Action non reconnue:', type);
    }
  }

   viewCardDetails(card: Card): void {
    this.dialog.open(CardDetailComponent, {
      width: '90vw',
      maxWidth: '900px',
      maxHeight: '90vh',
      panelClass: 'fajma-dialog',
      data: { cardId: card.id }
    }).afterClosed().subscribe(result => {
      if (result?.action) {
        this.refreshData();
      }
    });
  }

  onSelectionChange(selectedCards: Card[]): void {
    this.selectedCards = selectedCards ?? [];
  }

  onSelectAll(): void {
    if (this.selectedCards.length === this.filteredCards.length) {
      this.selectedCards = [];
    } else {
      this.selectedCards = [...this.filteredCards];
    }
  }

  

  public editCard(card: Card): void {
    const dialogRef = this.dialog.open(CardFormComponent, {
      width: '90vw',
      maxWidth: '800px',
      disableClose: true,
      panelClass: 'fajma-dialog',
      data: { mode: 'edit' as const, cardId: card.id, card }
    });
    dialogRef.afterClosed().subscribe((updated: Card | null) => {
      if (!updated) return;
      const idx = this.allCards.findIndex(c => c.id === updated.id);
      if (idx > -1) {
        this.allCards = [...this.allCards.slice(0, idx), updated, ...this.allCards.slice(idx + 1)];
        this.applyFilters();
      }
      this.showNotificationSwal('Succès', 'Carte mise à jour avec succès', 'success');
    });
  }

  private async activateCard(card: Card): Promise<void> {
    const result = await Swal.fire({
      title: 'Activer la carte',
      html: `<p>Activer <strong>${CardUtils.maskCardNumber(card.card_number)}</strong> ?</p>`,
      confirmButtonText: 'Activer',
      showCancelButton: true,
      icon: 'question',
      customClass: { popup: 'fajma-swal-popup' },
      preConfirm: async () => {
        try {
          return await firstValueFrom(this.cardService.activate(card.id).pipe(takeUntil(this.destroy$)));
        } catch (error) {
          Swal.showValidationMessage(`Erreur`);
          return null;
        }
      }
    });
    if (result.isConfirmed && result.value) {
      this.refreshData();
      this.showNotificationSwal('Carte activée', 'Opération réussie', 'success');
    }
  }

  private async deactivateCard(card: Card): Promise<void> {
    const result = await Swal.fire({
      title: 'Désactiver la carte',
      html: `<p>Désactiver <strong>${CardUtils.maskCardNumber(card.card_number)}</strong> ?</p>`,
      confirmButtonText: 'Désactiver',
      showCancelButton: true,
      icon: 'warning',
      customClass: { popup: 'fajma-swal-popup' },
      preConfirm: async () => {
        try {
          return await firstValueFrom(this.cardService.deactivate(card.id).pipe(takeUntil(this.destroy$)));
        } catch (error) {
          Swal.showValidationMessage(`Erreur`);
          return null;
        }
      }
    });
    if (result.isConfirmed && result.value) {
      this.refreshData();
      this.showNotificationSwal('Carte désactivée', 'Opération réussie', 'info');
    }
  }

  private async blockCard(card: Card): Promise<void> {
    const result = await Swal.fire({
      title: 'Bloquer la carte',
      input: 'select',
      inputOptions: {
        'administrative': 'Blocage administratif',
        'lost': 'Carte perdue',
        'stolen': 'Carte volée',
        'suspicious': 'Activité suspecte'
      },
      inputPlaceholder: 'Choisir la raison',
      showCancelButton: true,
      confirmButtonText: 'Bloquer',
      customClass: { popup: 'fajma-swal-popup' },
      preConfirm: async (blockType) => {
        try {
          return await firstValueFrom(
            this.cardService.blockCard(card.id, { block_type: blockType, reason: blockType }).pipe(takeUntil(this.destroy$))
          );
        } catch (error) {
          Swal.showValidationMessage(`Erreur`);
          return null;
        }
      }
    });
    if (result.isConfirmed) {
      this.refreshData();
      this.showNotificationSwal('Carte bloquée', 'Opération réussie', 'warning');
    }
  }

  private async unblockCard(card: Card): Promise<void> {
    const result = await Swal.fire({
      title: 'Débloquer la carte',
      confirmButtonText: 'Débloquer',
      showCancelButton: true,
      customClass: { popup: 'fajma-swal-popup' },
      preConfirm: async () => {
        try {
          return await firstValueFrom(this.cardService.unblockCard(card.id).pipe(takeUntil(this.destroy$)));
        } catch (error) {
          Swal.showValidationMessage(`Erreur`);
          return null;
        }
      }
    });
    if (result.isConfirmed) {
      this.refreshData();
      this.showNotificationSwal('Carte débloquée', 'Opération réussie', 'success');
    }
  }

  private async rechargeCard(card: Card): Promise<void> {
  // Ouvrir le dialogue de rechargement
  const dialogRef = this.dialog.open(RechargeDialogComponent, {
    width: '500px',
    disableClose: true,
    data: { card }
  });

  // Attendre la fermeture du dialogue
  const result = await firstValueFrom(dialogRef.afterClosed());
  
  // Si l'utilisateur a annulé ou redirigé vers gestion moyens de paiement
  if (!result) return;
  
  if (result === 'redirect_to_payment_means') {
    this.router.navigate(['/payment-means']);
    return;
  }

  // Afficher un loader pendant la préparation du paiement
  Swal.fire({
    title: 'Préparation du paiement',
    text: 'Veuillez patienter...',
    allowOutsideClick: false,
    didOpen: () => {
      Swal.showLoading();
    }
  });

  // Appeler l'API de rechargement
  this.cardService.recharge(card.id, result).pipe(
    takeUntil(this.destroy$)
  ).subscribe({
    next: (response: RechargeResponse) => {
      Swal.close();

      // Si le provider est Wave et qu'il y a une URL de redirection
      if (response.provider === 'wave' && response.redirect_url) {
        Swal.fire({
          title: 'Redirection vers Wave',
          html: `
            <div style="text-align: center; padding: 20px;">
              <mat-icon style="font-size: 48px; color: #00a8e8;">waves</mat-icon>
              <p style="margin-top: 20px;">Vous allez être redirigé vers la plateforme de paiement Wave.</p>
              <p style="font-size: 18px; font-weight: 600; color: #1976d2; margin-top: 10px;">
                Montant: ${this.formatCurrency(result.amount)}
              </p>
              <p style="font-size: 13px; color: #666; margin-top: 15px;">
                Vous serez redirigé automatiquement...
              </p>
            </div>
          `,
          icon: 'info',
          timer: 3000,
          timerProgressBar: true,
          showConfirmButton: false,
          customClass: {
            popup: 'fajma-swal-popup'
          }
        }).then(() => {
          // Redirection vers Wave
          window.location.href = response.redirect_url!;
        });
      } 
      // Si c'est Orange Money ou paiement immédiat
      else if (response.status === 'paid') {
        this.showNotificationSwal(
          'Rechargement réussi',
          `${this.formatCurrency(result.amount)} ont été ajoutés à la carte avec succès`,
          'success'
        );
        this.refreshData();
      }
      // Si le paiement est en attente
      else if (response.status === 'pending') {
        this.showNotificationSwal(
          'Paiement en cours',
          'Votre rechargement est en cours de traitement',
          'info'
        );
        this.refreshData();
      }
    },
    error: (error) => {
      Swal.close();
      
      // Gestion des différents types d'erreurs
      let errorTitle = 'Erreur de rechargement';
      let errorMessage = 'Une erreur est survenue lors du rechargement';
      
      if (error.message) {
        errorMessage = error.message;
      } else if (error.error?.error) {
        errorMessage = error.error.error;
      } else if (error.error?.message) {
        errorMessage = error.error.message;
      }
      
      // Afficher l'erreur avec SweetAlert
      Swal.fire({
        title: errorTitle,
        text: errorMessage,
        icon: 'error',
        confirmButtonText: 'Réessayer',
        cancelButtonText: 'Annuler',
        showCancelButton: true,
        customClass: {
          popup: 'fajma-swal-popup',
          confirmButton: 'fajma-btn-primary fajma-swal-confirm',
          cancelButton: 'fajma-btn-primary fajma-swal-cancel'
        }
      }).then((result) => {
        if (result.isConfirmed) {
          // Réessayer le rechargement
          this.rechargeCard(card);
        }
      });
    }
  });
}

  private async renewCard(card: Card): Promise<void> {
    const result = await Swal.fire({
      title: 'Renouveler la carte',
      confirmButtonText: 'Renouveler',
      showCancelButton: true,
      customClass: { popup: 'fajma-swal-popup' },
      preConfirm: async () => {
        try {
          return await firstValueFrom(this.cardService.renew(card.id).pipe(takeUntil(this.destroy$)));
        } catch (error) {
          Swal.showValidationMessage(`Erreur`);
          return null;
        }
      }
    });
    if (result.isConfirmed) {
      this.refreshData();
      this.showNotificationSwal('Carte renouvelée', 'Opération réussie', 'success');
    }
  }

  private async archiveCard(card: Card): Promise<void> {
    const result = await Swal.fire({
      title: 'Archiver la carte',
      confirmButtonText: 'Archiver',
      showCancelButton: true,
      icon: 'warning',
      customClass: { popup: 'fajma-swal-popup' },
      preConfirm: async () => {
        try {
          return await firstValueFrom(this.cardService.archiveCard(card.id).pipe(takeUntil(this.destroy$)));
        } catch (error) {
          Swal.showValidationMessage(`Erreur`);
          return null;
        }
      }
    });
    if (result.isConfirmed) {
      const index = this.allCards.findIndex(c => c.id === card.id);
      if (index > -1) {
        this.allCards.splice(index, 1);
        this.applyFilters();
      }
      this.showNotificationSwal('Carte archivée', 'Archivage réussi', 'success');
    }
  }

  private async restoreCard(card: Card): Promise<void> {
    const result = await Swal.fire({
      title: 'Restaurer la carte',
      confirmButtonText: 'Restaurer',
      showCancelButton: true,
      customClass: { popup: 'fajma-swal-popup' },
      preConfirm: async () => {
        try {
          return await firstValueFrom(this.cardService.restore(card.id).pipe(takeUntil(this.destroy$)));
        } catch (error) {
          Swal.showValidationMessage(`Erreur`);
          return null;
        }
      }
    });
    if (result.isConfirmed) {
      const index = this.allCards.findIndex(c => c.id === card.id);
      if (index > -1) {
        this.allCards.splice(index, 1);
        this.applyFilters();
      }
      this.showNotificationSwal('Carte restaurée', 'Restauration réussie', 'success');
    }
  }

  private async forceDeleteCard(card: Card): Promise<void> {
    const result = await Swal.fire({
      title: 'Supprimer définitivement',
      text: 'Cette action est irréversible',
      icon: 'warning',
      confirmButtonText: 'Supprimer',
      showCancelButton: true,
      confirmButtonColor: '#d33',
      customClass: { popup: 'fajma-swal-popup' },
      preConfirm: async () => {
        try {
          return await firstValueFrom(this.cardService.forceDelete(card.id).pipe(takeUntil(this.destroy$)));
        } catch (error) {
          Swal.showValidationMessage(`Erreur lors de la suppression`);
          return null;
        }
      }
    });
    if (result.isConfirmed) {
      const index = this.allCards.findIndex(c => c.id === card.id);
      if (index > -1) {
        this.allCards.splice(index, 1);
        this.applyFilters();
      }
      this.showNotificationSwal('Carte supprimée', 'Suppression définitive réussie', 'success');
    }
  }

  // Utilitaires
  private showNotificationSwal(title: string, text: string, icon: 'success' | 'error' | 'warning' | 'info'): void {
    Swal.fire({
      title,
      text,
      icon,
      timer: 2000,
      showConfirmButton: false,
      customClass: { popup: 'fajma-swal-popup' }
    });
  }

  getExpiringCards(): Card[] {
    return this.filteredCards.filter(card => CardUtils.isExpiringSoon(card));
  }

  getExpiredCards(): Card[] {
    return this.filteredCards.filter(card => CardUtils.isExpired(card));
  }

  formatCurrency(amount: number): string {
    return CardUtils.formatBalance(amount);
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}