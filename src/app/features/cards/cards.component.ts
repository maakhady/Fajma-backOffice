

// ========================
// IMPORTATIONS ANGULAR & MATERIAL
// ========================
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
import { Subject, takeUntil, debounceTime, distinctUntilChanged } from 'rxjs';

// ========================
// IMPORTATIONS SPÉCIFIQUES AU PROJET
// ========================
import { Card, CardStats, CardUtils } from '../../core/models/card';
import { CardDetailComponent } from './components/card-detail/card-detail.component';
import { CardFormComponent } from './components/card-form/card-form.component';
import { CardListComponent, ViewMode, CardAction } from './components/card-list/card-list.component';

@Component({
  selector: 'app-cards',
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
    CardListComponent
  ],
  templateUrl: './cards.component.html',
  styleUrls: ['./cards.component.css']
})
export class CardsComponent implements OnInit, OnDestroy {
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

  selectedCards: Card[] = [];
  filteredCards: Card[] = [];
  allCards: Card[] = [];

  cardStats: CardStats = {
    total: 8,
    physical: 3,
    virtual: 5,
    activated: 6,
    deactivated: 1,
    blocked: 1,
    expired: 1,
    totalBalance: 2847620,
    monthlyTransactions: 142
  };

  typeOptions = ['all', 'physical', 'virtual'];
  statusOptions = ['all', 'activated', 'deactivated', 'blocked'];

  // ========================
  // DONNÉES SIMULÉES (Mock data)
  // ========================
  cards: Card[] = [
    {
      id: 1,
      card_number: 'FAJMA123456',
      type_card: 'physical',
      status: 'activated',
      balance: 125000,
      expires_at: new Date('2026-12-31'),
      user_id: 1,
      created_at: new Date('2024-01-15'),
      updated_at: new Date('2024-06-01'),
      user: {
        id: 1,
        first_name: 'Amadou',
        last_name: 'Diallo',
        email: 'amadou.diallo@example.com',
        avatar: 'https://i.pravatar.cc/150?img=1'
      },
      transaction_count: 15,
      last_transaction_at: new Date('2025-01-25')
    },
    {
      id: 2,
      card_number: 'FAJMA234567',
      type_card: 'virtual',
      status: 'activated',
      balance: 75000,
      expires_at: new Date('2025-06-30'),
      user_id: 2,
      created_at: new Date('2024-02-20'),
      updated_at: new Date('2024-05-15'),
      user: {
        id: 2,
        first_name: 'Fatou',
        last_name: 'Sow',
        email: 'fatou.sow@example.com'
      },
      transaction_count: 8,
      last_transaction_at: new Date('2025-01-20')
    },
    {
      id: 3,
      card_number: 'FAJMA345678',
      type_card: 'physical',
      status: 'blocked',
      balance: 200000,
      expires_at: new Date('2025-12-31'),
      user_id: 3,
      created_at: new Date('2024-03-10'),
      updated_at: new Date('2024-06-20'),
      user: {
        id: 3,
        first_name: 'Ousmane',
        last_name: 'Ba',
        email: 'ousmane.ba@example.com',
        avatar: 'https://i.pravatar.cc/150?img=3'
      },
      transaction_count: 25,
      last_transaction_at: new Date('2025-01-15')
    },
    {
      id: 4,
      card_number: 'FAJMA456789',
      type_card: 'virtual',
      status: 'deactivated',
      balance: 0,
      expires_at: new Date('2025-03-31'),
      user_id: 4,
      created_at: new Date('2024-04-05'),
      updated_at: new Date('2024-04-10'),
      user: {
        id: 4,
        first_name: 'Aïcha',
        last_name: 'Ndoye',
        email: 'aicha.ndoye@example.com'
      },
      transaction_count: 3,
      last_transaction_at: new Date('2024-12-20')
    },
    {
      id: 5,
      card_number: 'FAJMA567890',
      type_card: 'physical',
      status: 'activated',
      balance: 350000,
      expires_at: new Date('2023-12-31'), // Carte expirée
      user_id: 5,
      created_at: new Date('2023-01-10'),
      updated_at: new Date('2024-01-05'),
      user: {
        id: 5,
        first_name: 'Moussa',
        last_name: 'Thiam',
        email: 'moussa.thiam@example.com',
        avatar: 'https://i.pravatar.cc/150?img=5'
      },
      transaction_count: 45,
      last_transaction_at: new Date('2025-01-10')
    }
  ];

  constructor(
    private fb: FormBuilder,
    private dialog: MatDialog,
    private snackBar: MatSnackBar
  ) {
    this.searchForm = this.fb.group({
      searchTerm: ['']
    });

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
    this.allCards = [...this.cards];
    this.filteredCards = [...this.cards];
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
    this.cardStats = CardUtils.calculateStats(this.filteredCards);
  }

  // ========================
  // FILTRAGE & RECHERCHE
  // ========================

  applyFilters(): void {
    const searchTerm = this.searchForm.get('searchTerm')?.value || '';
    const filters = this.filterForm.value;

    let filtered = [...this.allCards];

    // Appliquer le terme de recherche
    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(card =>
        card.card_number.toLowerCase().includes(term) ||
        CardUtils.getCardHolderName(card).toLowerCase().includes(term) ||
        (card.user?.email && card.user.email.toLowerCase().includes(term))
      );
    }

    // Appliquer les filtres
    filtered = CardUtils.filterCards(filtered, {
      type: filters.type,
      status: filters.status,
      user: filters.user,
      balanceMin: filters.balanceMin ? parseFloat(filters.balanceMin) : undefined,
      balanceMax: filters.balanceMax ? parseFloat(filters.balanceMax) : undefined,
      expirationDate: filters.expirationDate,
      dateFrom: filters.dateFrom,
      dateTo: filters.dateTo
    });

    this.filteredCards = filtered;
    this.calculateStats();
  }

  // ========================
  // MÉTHODES MANQUANTES POUR LE TEMPLATE
  // ========================

  // Permissions
  get canCreateCard(): boolean {
    return this.currentUserRole === 'admin';
  }

  get canManageCards(): boolean {
    return this.currentUserRole === 'admin';
  }

  // Actions principales
  addCard(): void {
    const dialogRef = this.dialog.open(CardFormComponent, {
      width: '800px',
      data: { mode: 'create' }
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result?.success) {
        this.showNotification('Carte créée avec succès', 'success');
        this.refreshData();
      }
    });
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

  exportCards(): void {
    this.isLoading = true;

    // Simulation de l'export
    setTimeout(() => {
      const dataStr = JSON.stringify(this.filteredCards, null, 2);
      const dataUri = 'data:application/json;charset=utf-8,'+ encodeURIComponent(dataStr);

      const exportFileDefaultName = `cartes_fajma_${new Date().toISOString().split('T')[0]}.json`;

      const linkElement = document.createElement('a');
      linkElement.setAttribute('href', dataUri);
      linkElement.setAttribute('download', exportFileDefaultName);
      linkElement.click();

      this.isLoading = false;
      this.showNotification('Export terminé avec succès', 'success');
    }, 2000);
  }

  // Gestion des vues et filtres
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
    this.showNotification('Filtres effacés', 'info');
  }

  // Gestion des cartes expirées/expirantes
  getExpiredCards(): Card[] {
    return this.allCards.filter(card => CardUtils.isExpired(card));
  }

  getExpiringCards(): Card[] {
    return this.allCards.filter(card =>
      !CardUtils.isExpired(card) && CardUtils.isExpiringSoon(card)
    );
  }

  // Actions en lot
  bulkActivate(): void {
    if (this.selectedCards.length === 0) {
      this.showNotification('Aucune carte sélectionnée', 'warning');
      return;
    }

    const confirmed = confirm(
      `Activer ${this.selectedCards.length} carte(s) sélectionnée(s) ?`
    );

    if (confirmed) {
      this.selectedCards.forEach(card => {
        if (card.status !== 'activated') {
          card.status = 'activated';
          card.updated_at = new Date();
        }
      });

      this.selectedCards = [];
      this.applyFilters();
      this.showNotification(`${this.selectedCards.length} carte(s) activée(s)`, 'success');
    }
  }

  bulkBlock(): void {
    if (this.selectedCards.length === 0) {
      this.showNotification('Aucune carte sélectionnée', 'warning');
      return;
    }

    const confirmed = confirm(
      `Bloquer ${this.selectedCards.length} carte(s) sélectionnée(s) ?\n\n` +
      `Cette action empêchera toute transaction sur ces cartes.`
    );

    if (confirmed) {
      this.selectedCards.forEach(card => {
        if (card.status === 'activated') {
          card.status = 'blocked';
          card.updated_at = new Date();
        }
      });

      this.selectedCards = [];
      this.applyFilters();
      this.showNotification(`${this.selectedCards.length} carte(s) bloquée(s)`, 'warning');
    }
  }

  bulkDelete(): void {
    if (this.selectedCards.length === 0) {
      this.showNotification('Aucune carte sélectionnée', 'warning');
      return;
    }

    const confirmed = confirm(
      `⚠️ ATTENTION - Suppression définitive\n\n` +
      `Supprimer définitivement ${this.selectedCards.length} carte(s) ?\n\n` +
      `Cette action est irréversible !`
    );

    if (confirmed) {
      const idsToDelete = this.selectedCards.map(card => card.id);
      this.allCards = this.allCards.filter(card => !idsToDelete.includes(card.id));
      this.cards = this.cards.filter(card => !idsToDelete.includes(card.id));

      this.selectedCards = [];
      this.applyFilters();
      this.showNotification(`${idsToDelete.length} carte(s) supprimée(s)`, 'error');
    }
  }

  // Gestion des événements du CardListComponent
  onCardAction(event: CardAction): void {
    const { type, card } = event;

    switch (type) {
      case 'view':
        this.viewCardDetails(card);
        break;
      case 'edit':
        this.editCard(card);
        break;
      case 'block':
        this.blockCard(card);
        break;
      case 'unblock':
        this.unblockCard(card);
        break;
      case 'activate':
        this.activateCard(card);
        break;
      case 'deactivate':
        this.deactivateCard(card);
        break;
      case 'recharge':
        this.rechargeCard(card);
        break;
      case 'renew':
        this.renewCard(card);
        break;
      case 'delete':
        this.deleteCard(card);
        break;
      default:
        console.warn('Action non reconnue:', type);
    }
  }

  onSelectionChange(selectedCards: Card[]): void {
    this.selectedCards = selectedCards;
  }

  onSelectAll(): void {
    if (this.selectedCards.length === this.filteredCards.length) {
      // Tout désélectionner
      this.selectedCards = [];
    } else {
      // Tout sélectionner
      this.selectedCards = [...this.filteredCards];
    }
  }

  // Actions individuelles sur les cartes
  private viewCardDetails(card: Card): void {
    const dialogRef = this.dialog.open(CardDetailComponent, {
      width: '1000px',
      data: { card }
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result?.action) {
        this.onCardAction({ type: result.action, card: result.card || card });
      }
    });
  }

  private editCard(card: Card): void {
    const dialogRef = this.dialog.open(CardFormComponent, {
      width: '800px',
      data: { mode: 'edit', card }
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result?.success) {
        this.showNotification('Carte modifiée avec succès', 'success');
        this.refreshData();
      }
    });
  }

  private blockCard(card: Card): void {
    const confirmed = confirm(
      `Bloquer la carte ${CardUtils.maskCardNumber(card.card_number)} ?\n\n` +
      `Porteur: ${CardUtils.getCardHolderName(card)}`
    );

    if (confirmed) {
      card.status = 'blocked';
      card.updated_at = new Date();
      this.applyFilters();
      this.showNotification('Carte bloquée avec succès', 'warning');
    }
  }

  private unblockCard(card: Card): void {
    card.status = 'activated';
    card.updated_at = new Date();
    this.applyFilters();
    this.showNotification('Carte débloquée avec succès', 'success');
  }

  private activateCard(card: Card): void {
    card.status = 'activated';
    card.updated_at = new Date();
    this.applyFilters();
    this.showNotification('Carte activée avec succès', 'success');
  }

  private deactivateCard(card: Card): void {
    card.status = 'deactivated';
    card.updated_at = new Date();
    this.applyFilters();
    this.showNotification('Carte désactivée', 'info');
  }

  private rechargeCard(card: Card): void {
    const amount = prompt('Montant à créditer (en FCFA) :');

    if (amount && !isNaN(parseFloat(amount))) {
      const creditAmount = parseFloat(amount);
      card.balance += creditAmount;
      card.updated_at = new Date();
      this.applyFilters();
      this.showNotification(
        `Carte rechargée de ${CardUtils.formatBalance(creditAmount)}`,
        'success'
      );
    }
  }

  private renewCard(card: Card): void {
    const newExpiryDate = new Date();
    newExpiryDate.setFullYear(newExpiryDate.getFullYear() + 3);

    card.expires_at = newExpiryDate;
    card.updated_at = new Date();
    this.applyFilters();
    this.showNotification('Carte renouvelée avec succès', 'success');
  }

  private deleteCard(card: Card): void {
    const confirmed = confirm(
      `⚠️ Supprimer définitivement la carte ?\n\n` +
      `${CardUtils.maskCardNumber(card.card_number)}\n` +
      `Porteur: ${CardUtils.getCardHolderName(card)}\n\n` +
      `Cette action est irréversible !`
    );

    if (confirmed) {
      this.allCards = this.allCards.filter(c => c.id !== card.id);
      this.cards = this.cards.filter(c => c.id !== card.id);
      this.applyFilters();
      this.showNotification('Carte supprimée', 'error');
    }
  }

  // Méthodes utilitaires
  formatCurrency(amount: number): string {
    return CardUtils.formatBalance(amount);
  }

  private showNotification(message: string, type: 'success' | 'error' | 'warning' | 'info'): void {
    this.snackBar.open(message, 'Fermer', {
      duration: 4000,
      horizontalPosition: 'end',
      verticalPosition: 'top',
      panelClass: [`fajma-snackbar-${type}`]
    });
  }
}
