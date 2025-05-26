// src/app/features/users/users.component.ts
import { Component, OnInit } from '@angular/core';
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

// Import du modèle
import { User, UserStats, UserUtils } from '../../core/models/user';

// Import des composants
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
    UserListComponent
  ],
  templateUrl: './users.component.html',
  styleUrls: ['./users.component.css']
})
export class UsersComponent implements OnInit {
  // Formulaires
  searchForm: FormGroup;
  filterForm: FormGroup;

  // États
  isLoading = false;
  showFilters = false;
  viewMode: ViewMode = 'table';

  // Données
  selectedUsers: User[] = [];
  filteredUsers: User[] = [];

  // Statistiques
  userStats: UserStats = {
    total: 2847,
    active: 2234,
    inactive: 356,
    suspended: 257,
    newThisMonth: 127,
    totalBalance: 45789230
  };

  // Options de filtrage
  statusOptions = ['Tous', 'Actif', 'Inactif'];
  roleOptions = ['Tous', 'patient', 'admin', 'medecin', 'prestataire'];
  cityOptions = ['Toutes', 'Dakar', 'Thiès', 'Saint-Louis', 'Kaolack', 'Ziguinchor'];

  // Données simulées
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
    private dialog: MatDialog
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
  }

  // Initialisation des données
  initializeData(): void {
    this.filteredUsers = [...this.users];
  }

  // Configuration de la recherche
  setupSearch(): void {
    this.searchForm.get('searchTerm')?.valueChanges.subscribe(value => {
      this.applyFilters();
    });
  }

  // Configuration des filtres
  setupFilters(): void {
    this.filterForm.valueChanges.subscribe(() => {
      this.applyFilters();
    });
  }

  // Application des filtres
  applyFilters(): void {
    const searchTerm = this.searchForm.get('searchTerm')?.value || '';
    const filters = this.filterForm.value;

    this.filteredUsers = UserUtils.filterUsers(this.users, {
      searchTerm,
      status: filters.status,
      role: filters.role,
      city: filters.city,
      dateFrom: filters.dateFrom,
      dateTo: filters.dateTo
    });
  }

  // Gestion des actions utilisateur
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

  // Gestion de la sélection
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

  // Actions sur les utilisateurs
  addUser(): void {
    const dialogRef = this.dialog.open(UserFormComponent, {
      width: '600px',
      maxWidth: '90vw',
      disableClose: true,
      data: {
        mode: 'create'
      }
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        this.users.push(result);
        this.applyFilters();
        console.log('Nouvel utilisateur créé:', result);
      }
    });
  }

  viewUser(user: User): void {
    const dialogRef = this.dialog.open(UserDetailComponent, {
      width: '900px',
      maxWidth: '95vw',
      maxHeight: '90vh',
      data: { user }
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        // Gérer les actions retournées par la modal
        switch (result.action) {
          case 'edit':
            this.editUser(result.user);
            break;
          case 'delete':
            this.deleteUser(result.user);
            break;
          case 'activate':
            this.activateUser(result.user);
            break;
          case 'suspend':
            this.suspendUser(result.user);
            break;
        }
      }
    });
  }

  editUser(user: User): void {
    const dialogRef = this.dialog.open(UserFormComponent, {
      width: '600px',
      maxWidth: '90vw',
      disableClose: true,
      data: {
        mode: 'edit',
        user: user
      }
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        const index = this.users.findIndex(u => u.id === result.id);
        if (index > -1) {
          this.users[index] = result;
          this.applyFilters();
          console.log('Utilisateur modifié:', result);
        }
      }
    });
  }

  activateUser(user: User): void {
    user.is_active = true;
    user.updated_at = new Date();
    console.log('Utilisateur activé:', user);
    // Ici vous appellerez votre service Laravel
  }

  suspendUser(user: User): void {
    user.is_active = false;
    user.updated_at = new Date();
    console.log('Utilisateur suspendu:', user);
    // Ici vous appellerez votre service Laravel
  }

  deleteUser(user: User): void {
    const index = this.users.findIndex(u => u.id === user.id);
    if (index > -1) {
      this.users.splice(index, 1);
      this.applyFilters();
      // Retirer de la sélection si nécessaire
      this.selectedUsers = this.selectedUsers.filter(u => u.id !== user.id);
      console.log('Utilisateur supprimé:', user);
      // Ici vous appellerez votre service Laravel pour soft delete
    }
  }

  // Actions en lot
  bulkActivate(): void {
    this.selectedUsers.forEach(user => {
      user.is_active = true;
      user.updated_at = new Date();
    });
    this.selectedUsers = [];
    console.log('Utilisateurs activés en lot');
  }

  bulkSuspend(): void {
    this.selectedUsers.forEach(user => {
      user.is_active = false;
      user.updated_at = new Date();
    });
    this.selectedUsers = [];
    console.log('Utilisateurs suspendus en lot');
  }

  bulkDelete(): void {
    this.selectedUsers.forEach(user => {
      const index = this.users.findIndex(u => u.id === user.id);
      if (index > -1) {
        this.users.splice(index, 1);
      }
    });
    this.applyFilters();
    this.selectedUsers = [];
    console.log('Utilisateurs supprimés en lot');
  }

  // Utilitaires
  formatCurrency(amount: number | undefined): string {
    if (!amount) return '0 FCFA';
    
    return new Intl.NumberFormat('fr-FR', {
      style: 'currency',
      currency: 'XOF',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(amount);
  }

  // Toggle des vues et filtres
  toggleFilters(): void {
    this.showFilters = !this.showFilters;
  }

  toggleViewMode(): void {
    this.viewMode = this.viewMode === 'table' ? 'cards' : 'table';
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
  }

  // Export et refresh
  exportUsers(): void {
    console.log('Export des utilisateurs');
    // Logique d'export
  }

  refreshData(): void {
    this.isLoading = true;
    setTimeout(() => {
      this.initializeData();
      this.isLoading = false;
    }, 1000);
  }
}