// src/app/features/cards/cards.component.ts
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
import { Card, CardStats, CardUtils } from '../../core/models/card';
import { CardListComponent, ViewMode, CardAction } from './components/card-list/card-list.component';
import { CardFormComponent } from './components/card-form/card-form.component';

export type CardMode = 'active' | 'archived';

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
      balanceMin: [''],
      balanceMax: [''],
      dateFrom: [''],
      dateTo: ['']
    });
  }

  ngOnInit(): void {
    this.detectModeFromRoute();
    this.loadCardsBasedOnMode();
    this.setupSearch();
    this.setupFilters();
  }


  private loadCardsBasedOnMode(): void {
    switch(this.mode) {
      case 'archived': this.loadArchivedCards(); break;
      default: this.loadCards(); break;
    }
  }

  private detectModeFromRoute(): void {
    const url = this.router.url;
    if (url.includes('/cards/archived')) {
      this.mode = 'archived';
    } else {
      this.mode = 'active';
    }
    console.log('Mode détecté:', this.mode, 'pour URL:', url);
  }

  handleNavigationRequest(target: 'active' | 'archived'): void {
    switch(target) {
      case 'active':
        this.router.navigate(['/cards']);
        break;
      case 'archived':
        this.getArchived();
        break;
    }
  }

  loadCards(): void {
    this.isLoading = true;
    this.cardService.getAllCards().pipe(
      takeUntil(this.destroy$),
      catchError(error => {
        console.error('Erreur lors du chargement des cartes:', error);
        this.showNotificationSwal('Erreur', 'Erreur lors du chargement des données', 'error');
        return of([]);
      }),
      finalize(() => { this.isLoading = false; })
    ).subscribe(cards => {
      this.allCards = cards ?? [];
      this.filteredCards = [...this.allCards];
      this.calculateStats();
      this.showNotificationSwal('Succès', 'Données chargées avec succès', 'success');
    });
  }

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
      this.showNotificationSwal('Succès', 'Cartes archivées chargées', 'success');
    });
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
      balanceMin: string | number | null;
      balanceMax: string | number | null;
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
      const modeLabel = this.mode === 'archived' ? 'archives' : 'actives';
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
    this.showNotificationSwal('Vue changée', `Affichage en ${this.viewMode === 'cards' ? 'cartes' : 'tableau'}`, 'info');
  }

  clearFilters(): void {
    this.filterForm.reset({
      type: 'all',
      status: 'all',
      balanceMin: '',
      balanceMax: '',
      dateFrom: '',
      dateTo: ''
    });
    this.searchForm.reset({ searchTerm: '' });
    this.applyFilters();
    this.showNotificationSwal('Filtres effacés', 'Tous les filtres ont été réinitialisés', 'success');
  }

  async bulkActivate(): Promise<void> {
    if (this.mode === 'archived') {
      this.showNotificationSwal('Action non disponible', 'Activation uniquement possible pour les cartes actives', 'warning');
      return;
    }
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

  async bulkBlock(): Promise<void> {
    if (this.mode === 'archived') {
      this.showNotificationSwal('Action non disponible', 'Blocage uniquement possible pour les cartes actives', 'warning');
      return;
    }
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

  async bulkDelete(): Promise<void> {
    if (this.selectedCards.length === 0) {
      this.showNotificationSwal('Aucun élément', 'Aucune carte sélectionnée', 'warning');
      return;
    }

    const result = await Swal.fire({
      title: this.mode === 'archived' ? 'Suppression définitive' : 'Archiver les cartes',
      html: `<div style="text-align:center;padding:10px 0;">
        <div style="font-size:3rem;margin-bottom:10px;color:#f44336;">⚠️</div>
        <p>${this.mode === 'archived' ? 'Supprimer définitivement' : 'Archiver'} <strong>${this.selectedCards.length}</strong> carte(s) ?</p>
        ${this.mode === 'archived' ? '<div style="background:#ffebee;padding:15px;border-radius:8px;margin-top:10px;"><strong style="color:#d32f2f;">ATTENTION :</strong><br><small>Cette action est <strong>IRRÉVERSIBLE</strong>.</small></div>' : ''}</div>`,
      confirmButtonText: this.mode === 'archived' ? 'Supprimer définitivement' : 'Archiver',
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
      this.showNotificationSwal(this.mode === 'archived' ? 'Suppression définitive' : 'Archivées', `${idsToRemove.length} carte(s) ${this.mode === 'archived' ? 'supprimée(s)' : 'archivée(s)'}`, 'error');
    }
  }

  onCardAction(event: CardAction): void {
    const { type, card } = event;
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

  private viewCardDetails(card: Card): void {
    console.log('Détails de la carte:', card);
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
    const result = await Swal.fire({
      title: 'Recharger la carte',
      input: 'number',
      inputLabel: 'Montant (FCFA)',
      inputPlaceholder: 'Ex: 10000',
      showCancelButton: true,
      confirmButtonText: 'Recharger',
      customClass: { popup: 'fajma-swal-popup' },
      inputValidator: (value) => {
        if (!value || parseFloat(value) < 100) return 'Montant minimum: 100 FCFA';
        return null;
      }
    });
    if (result.isConfirmed && result.value) {
      this.showNotificationSwal('Rechargement', 'Fonctionnalité à implémenter', 'info');
    }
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

  getArchived(): void {
  this.router.navigate(['/cards/archived']);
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

  private getStatusLabel(status: string): string {
    const statusMap: { [key: string]: string } = {
      'activated': 'Activée',
      'deactivated': 'Désactivée',
      'blocked': 'Bloquée',
      'archived': 'Archivée',
      'expired': 'Expirée'
    };
    return statusMap[status] || status;
  }

  private getStatusClass(status: string): string {
    const classMap: { [key: string]: string } = {
      'activated': 'badge-success',
      'deactivated': 'badge-secondary',
      'blocked': 'badge-danger',
      'archived': 'badge-warning',
      'expired': 'badge-dark'
    };
    return classMap[status] || 'badge-secondary';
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