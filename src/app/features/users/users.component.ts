// src/app/features/users/users.component.ts - VERSION DASHBOARD HOMOGÉNÉISÉE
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

// Import du modèle Fajma
import { User, UserStats, UserUtils } from '../../core/models/user';

// Import des composants Fajma
import { UserDetailComponent } from './components/user-detail/user-detail.component';
import { UserFormComponent } from './components/user-form/user-form.component';
import { UserListComponent, ViewMode, UserAction } from './components/user-list/user-list.component';

@Component({
  selector: 'app-users',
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
    UserListComponent
  ],
  templateUrl: './users.component.html',
  styleUrls: ['./users.component.css']
})
export class UsersComponent implements OnInit, OnDestroy {
  // Gestion de la destruction du composant
  private destroy$ = new Subject<void>();

  // Formulaires
  searchForm: FormGroup;
  filterForm: FormGroup;

  // États de l'interface
  isLoading = false;
  showFilters = false;
  viewMode: ViewMode = 'table';

  // Données
  selectedUsers: User[] = [];
  filteredUsers: User[] = [];
  allUsers: User[] = [];

  // Statistiques
  userStats: UserStats = {
    total: 5,
    active: 3,
    inactive: 2,
    suspended: 2,
    newThisMonth: 1,
    totalBalance: 45789230
  };

  // Options de filtrage
  statusOptions = ['Tous', 'Actif', 'Inactif'];
  roleOptions = ['Tous', 'patient', 'admin', 'medecin', 'prestataire'];
  cityOptions = ['Toutes', 'Dakar', 'Thiès', 'Saint-Louis', 'Kaolack', 'Ziguinchor'];

  // Données simulées avec plus d'utilisateurs
  users: User[] = [
    {
      id: 1,
      first_name: 'Amadou',
      last_name: 'Diallo',
      email: 'amadou.diallo@fajma.sn',
      contact_email: 'amadou.diallo@gmail.com',
      phone: '+221 77 123 45 67',
      role: 'patient',
      is_active: true,
      email_verified_at: new Date(2024, 8, 16),
      last_login_at: new Date(2025, 0, 25, 14, 30),
      created_at: new Date(2024, 8, 15),
      updated_at: new Date(2025, 0, 25),
      deleted_at: null
    },
    {
      id: 2,
      first_name: 'Fatou',
      last_name: 'Sall',
      email: 'fatou.sall@fajma.sn',
      contact_email: 'fatou.sall@yahoo.fr',
      phone: '+221 78 987 65 43',
      role: 'patient',
      is_active: true,
      email_verified_at: new Date(2024, 6, 23),
      last_login_at: new Date(2025, 0, 25, 10, 15),
      created_at: new Date(2024, 6, 22),
      updated_at: new Date(2025, 0, 25),
      deleted_at: null
    },
    {
      id: 3,
      first_name: 'Moussa',
      last_name: 'Ba',
      email: 'moussa.ba@fajma.sn',
      contact_email: 'moussa.ba@hotmail.com',
      phone: '+221 76 456 78 90',
      role: 'medecin',
      is_active: false,
      email_verified_at: new Date(2024, 4, 11),
      last_login_at: new Date(2025, 0, 20, 16, 45),
      created_at: new Date(2024, 4, 10),
      updated_at: new Date(2025, 0, 20),
      deleted_at: null
    },
    {
      id: 4,
      first_name: 'Aïcha',
      last_name: 'Ndiaye',
      email: 'aicha.ndiaye@fajma.sn',
      contact_email: 'aicha.ndiaye@gmail.com',
      phone: '+221 77 321 54 76',
      role: 'prestataire',
      is_active: false,
      email_verified_at: null,
      last_login_at: new Date(2025, 0, 18, 9, 20),
      created_at: new Date(2024, 10, 5),
      updated_at: new Date(2025, 0, 18),
      deleted_at: null
    },
    {
      id: 5,
      first_name: 'Omar',
      last_name: 'Sylla',
      email: 'omar.sylla@fajma.sn',
      contact_email: 'omar.sylla@live.com',
      phone: '+221 78 159 26 84',
      role: 'admin',
      is_active: true,
      email_verified_at: new Date(2024, 2, 19),
      last_login_at: new Date(2025, 0, 25, 11, 55),
      created_at: new Date(2024, 2, 18),
      updated_at: new Date(2025, 0, 25),
      deleted_at: null
    }
  ];

  constructor(
    private fb: FormBuilder,
    private dialog: MatDialog,
    private snackBar: MatSnackBar
  ) {
    // Initialisation des formulaires
    this.searchForm = this.fb.group({
      searchTerm: ['']
    });

    this.filterForm = this.fb.group({
      status: ['Tous'],
      role: ['Tous'],
      city: ['Toutes'],
      dateFrom: [''],
      dateTo: ['']
    });
  }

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

  // ===== INITIALISATION =====
  initializeData(): void {
    this.allUsers = [...this.users];
    this.filteredUsers = [...this.users];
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
    const activeUsers = this.users.filter(u => u.is_active).length;
    const inactiveUsers = this.users.filter(u => !u.is_active).length;

    this.userStats = {
      total: this.users.length,
      active: activeUsers,
      inactive: inactiveUsers,
      suspended: inactiveUsers,
      newThisMonth: Math.floor(this.users.length * 0.20), // 20% pour la demo
      totalBalance: 45789230
    };
  }

  // ===== FILTRAGE ET RECHERCHE =====
  applyFilters(): void {
    const searchTerm = this.searchForm.get('searchTerm')?.value?.toLowerCase() || '';
    const filters = this.filterForm.value;

    this.filteredUsers = UserUtils.filterUsers(this.allUsers, {
      searchTerm,
      status: filters.status,
      role: filters.role,
      city: filters.city,
      dateFrom: filters.dateFrom,
      dateTo: filters.dateTo
    });
  }

  clearFilters(): void {
    this.filterForm.reset({
      status: 'Tous',
      role: 'Tous',
      city: 'Toutes',
      dateFrom: '',
      dateTo: ''
    });
    this.searchForm.reset();
    this.showNotification('Filtres effacés', 'success');
  }

  // ===== GESTION DES ACTIONS UTILISATEUR =====
  onUserAction(action: UserAction): void {
    switch (action.type) {
      case 'view':
        this.viewUser(action.user);
        break;
      case 'edit':
        this.editUser(action.user);
        break;
      case 'activate':
        this.activateUser(action.user);
        break;
      case 'suspend':
        this.suspendUser(action.user);
        break;
      case 'delete':
        this.deleteUser(action.user);
        break;
    }
  }

  onSelectionChange(selectedUsers: User[]): void {
    this.selectedUsers = selectedUsers;
  }

  onSelectAll(): void {
    if (this.selectedUsers.length === this.filteredUsers.length) {
      this.selectedUsers = [];
    } else {
      this.selectedUsers = [...this.filteredUsers];
    }
  }

  // ===== ACTIONS INDIVIDUELLES =====
  addUser(): void {
    const dialogRef = this.dialog.open(UserFormComponent, {
      width: '600px',
      maxWidth: '90vw',
      disableClose: true,
      panelClass: 'fajma-dialog',
      data: { mode: 'create' }
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        const newUser = { ...result, id: this.generateNewId() };
        this.users.push(newUser);
        this.allUsers = [...this.users];
        this.applyFilters();
        this.calculateStats();
        this.showNotification('Utilisateur créé avec succès', 'success');
      }
    });
  }

  viewUser(user: User): void {
    const dialogRef = this.dialog.open(UserDetailComponent, {
      width: '900px',
      maxWidth: '95vw',
      maxHeight: '90vh',
      panelClass: 'fajma-dialog',
      data: { user }
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result?.action) {
        this.onUserAction({ type: result.action, user: result.user });
      }
    });
  }

  editUser(user: User): void {
    const dialogRef = this.dialog.open(UserFormComponent, {
      width: '600px',
      maxWidth: '90vw',
      disableClose: true,
      panelClass: 'fajma-dialog',
      data: { mode: 'edit', user: { ...user } }
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        const index = this.users.findIndex(u => u.id === result.id);
        if (index > -1) {
          this.users[index] = { ...result, updated_at: new Date() };
          this.allUsers = [...this.users];
          this.applyFilters();
          this.showNotification('Utilisateur modifié avec succès', 'success');
        }
      }
    });
  }

  activateUser(user: User): void {
    user.is_active = true;
    user.updated_at = new Date();
    this.updateUserInList(user);
    this.calculateStats();
    this.showNotification(`${UserUtils.getFullName(user)} a été activé`, 'success');
  }

  suspendUser(user: User): void {
    user.is_active = false;
    user.updated_at = new Date();
    this.updateUserInList(user);
    this.calculateStats();
    this.showNotification(`${UserUtils.getFullName(user)} a été suspendu`, 'warning');
  }

  deleteUser(user: User): void {
    const index = this.users.findIndex(u => u.id === user.id);
    if (index > -1) {
      this.users.splice(index, 1);
      this.allUsers = [...this.users];
      this.selectedUsers = this.selectedUsers.filter(u => u.id !== user.id);
      this.applyFilters();
      this.calculateStats();
      this.showNotification(`${UserUtils.getFullName(user)} a été supprimé`, 'error');
    }
  }

  // ===== ACTIONS EN LOT =====
  bulkActivate(): void {
    let count = 0;
    this.selectedUsers.forEach(user => {
      if (!user.is_active) {
        user.is_active = true;
        user.updated_at = new Date();
        this.updateUserInList(user);
        count++;
      }
    });
    this.selectedUsers = [];
    this.calculateStats();
    this.showNotification(`${count} utilisateur(s) activé(s)`, 'success');
  }

  bulkSuspend(): void {
    let count = 0;
    this.selectedUsers.forEach(user => {
      if (user.is_active) {
        user.is_active = false;
        user.updated_at = new Date();
        this.updateUserInList(user);
        count++;
      }
    });
    this.selectedUsers = [];
    this.calculateStats();
    this.showNotification(`${count} utilisateur(s) suspendu(s)`, 'warning');
  }

  bulkDelete(): void {
    const count = this.selectedUsers.length;
    this.selectedUsers.forEach(user => {
      const index = this.users.findIndex(u => u.id === user.id);
      if (index > -1) {
        this.users.splice(index, 1);
      }
    });
    this.allUsers = [...this.users];
    this.selectedUsers = [];
    this.applyFilters();
    this.calculateStats();
    this.showNotification(`${count} utilisateur(s) supprimé(s)`, 'error');
  }

  // ===== UTILITAIRES =====
  formatCurrency(amount: number | undefined): string {
    if (!amount) return '0 FCFA';

    return new Intl.NumberFormat('fr-FR', {
      style: 'currency',
      currency: 'XOF',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(amount);
  }

  toggleFilters(): void {
    this.showFilters = !this.showFilters;
  }

  toggleViewMode(): void {
    this.viewMode = this.viewMode === 'table' ? 'cards' : 'table';
    this.showNotification(
      `Vue changée en ${this.viewMode === 'table' ? 'tableau' : 'cartes'}`,
      'info'
    );
  }

  exportUsers(): void {
    // Simulation d'export
    this.isLoading = true;
    this.showNotification('Export en cours...', 'info');

    setTimeout(() => {
      this.isLoading = false;
      this.showNotification('Export terminé avec succès', 'success');

      // Ici vous pouvez ajouter la logique d'export réelle
      // Par exemple: générer un fichier CSV ou Excel
      console.log('Export des utilisateurs:', this.filteredUsers);
    }, 2000);
  }

  refreshData(): void {
    this.isLoading = true;
    this.showNotification('Actualisation des données...', 'info');

    setTimeout(() => {
      this.initializeData();
      this.calculateStats();
      this.isLoading = false;
      this.showNotification('Données actualisées avec succès', 'success');
    }, 1500);
  }

  // ===== MÉTHODES PRIVÉES =====
  private updateUserInList(user: User): void {
    const index = this.users.findIndex(u => u.id === user.id);
    if (index > -1) {
      this.users[index] = { ...user };
      this.allUsers = [...this.users];
    }
  }

  private generateNewId(): number {
    return Math.max(...this.users.map(u => u.id)) + 1;
  }

  private showNotification(message: string, type: 'success' | 'error' | 'warning' | 'info'): void {
    const config = {
      duration: 4000,
      horizontalPosition: 'end' as const,
      verticalPosition: 'top' as const,
      panelClass: [`fajma-snackbar-${type}`]
    };

    this.snackBar.open(message, 'Fermer', config);
  }
}
