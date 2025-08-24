// src/app/features/users/users.component.ts - VERSION CORRIGÉE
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
import { Subject, takeUntil, debounceTime, distinctUntilChanged, forkJoin, of } from 'rxjs';
import { catchError, finalize } from 'rxjs/operators';
import Swal from 'sweetalert2';

// Import du modèle Fajma
import { User, UserStats, UserUtils } from '../../core/models/user';

// Import des services
import { 
  UserService, 
  UserListParams, 
  PaginatedUsersResponse,
  UpdateUserRequest,
  ChangeRoleRequest,
  ResetPasswordRequest 
} from './services/user.service';
import { AuthService } from '../../core/services/auth.service';

// Import des composants Fajma
import { UserDetailComponent } from './components/user-detail/user-detail.component';
import { UserFormComponent } from './components/user-form/user-form.component';
import { UserListComponent, ViewMode, UserAction } from './components/user-list/user-list.component';

// Import environment (à adapter selon votre structure)
import { environment } from '../../../environments/environment';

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
    MatProgressBarModule,
    MatProgressSpinnerModule,
    UserListComponent
  ],
  templateUrl: './users.component.html',
  styleUrls: ['./users.component.css']
})
export class UsersComponent implements OnInit, OnDestroy, AfterViewInit {
  // Gestion de la destruction du composant
  private destroy$ = new Subject<void>();

  // Formulaires - Déclaration sans initialisation
  searchForm!: FormGroup;
  filterForm!: FormGroup;

  // États de l'interface
  isLoading = false;
  showFilters = false;
  viewMode: ViewMode = 'table';
  currentPage = 1;
  perPage = 15;
  totalUsers = 0;
  totalPages = 0;

  // Données
  selectedUsers: User[] = [];
  filteredUsers: User[] = [];
  allUsers: User[] = [];
  paginationInfo: any = {};

  // Paramètres pour les requêtes
  currentParams: UserListParams = {};

  // Statistiques
  userStats: UserStats = {
    total: 0,
    active: 0,
    inactive: 0,
    suspended: 0,
    newThisMonth: 0,
    totalBalance: 0
  };

  // Options de filtrage
  statusOptions = ['Tous', 'Actif', 'Inactif'];
  roleOptions = ['Tous', 'patient', 'admin', 'medecin', 'prestataire'];
  cityOptions = ['Toutes', 'Dakar', 'Thiès', 'Saint-Louis', 'Kaolack', 'Ziguinchor'];

  // Permissions utilisateur
  canManageUsers = false;
  isAdmin = false;

  // Propriété pour accéder à Object dans le template
  Object = Object;

  constructor(
    private fb: FormBuilder,
    private dialog: MatDialog,
    private snackBar: MatSnackBar,
    private userService: UserService,
    private authService: AuthService,
    private cdr: ChangeDetectorRef
  ) {
    this.initializeForms();
    this.checkUserPermissions();
  }

  ngOnInit(): void {
    this.setupSearch();
    this.setupFilters();
    this.subscribeToServices();
    this.loadFiltersFromStorage();
    this.loadInitialData();
  }

  ngAfterViewInit(): void {
    // Configurer les raccourcis clavier
    document.addEventListener('keydown', this.onKeyboardShortcut.bind(this));
    
    // Configurer l'auto-refresh (si nécessaire)
    this.setupAutoRefresh();
  }

  ngOnDestroy(): void {
    // Nettoyer les event listeners
    document.removeEventListener('keydown', this.onKeyboardShortcut.bind(this));
    
    // Sauvegarder les filtres
    this.saveFiltersToStorage();
    
    // Terminer tous les observables
    this.destroy$.next();
    this.destroy$.complete();
    
    // Nettoyer la sélection
    this.selectedUsers = [];
    this.userService.clearSelectedUser();

    // Log de debug
    if (environment.debug) {
      console.log('🧹 UsersComponent destroyed - cleanup completed');
    }
  }

  // ===== INITIALISATION =====

  private initializeForms(): void {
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

  private checkUserPermissions(): void {
    this.isAdmin = this.authService.isAdmin();
    this.canManageUsers = this.authService.hasRole('admin') || this.authService.hasRole('medecin');
  }

  private setupSearch(): void {
    this.searchForm.get('searchTerm')?.valueChanges
      .pipe(
        debounceTime(300),
        distinctUntilChanged(),
        takeUntil(this.destroy$)
      )
      .subscribe((searchTerm) => {
        this.currentPage = 1; // Reset page lors de recherche
        this.updateFilterParams({ search: searchTerm?.trim() || undefined });
      });
  }

  private setupFilters(): void {
    this.filterForm.valueChanges
      .pipe(
        debounceTime(500),
        takeUntil(this.destroy$)
      )
      .subscribe((filters) => {
        this.currentPage = 1; // Reset page lors de filtrage
        const params: UserListParams = {};

        if (filters.role && filters.role !== 'Tous') {
          params.role = filters.role;
        }

        if (filters.status && filters.status !== 'Tous') {
          params.is_active = filters.status === 'Actif';
        }

        this.updateFilterParams(params);
      });
  }

  private subscribeToServices(): void {
    // S'abonner aux utilisateurs du service
    this.userService.users$
      .pipe(takeUntil(this.destroy$))
      .subscribe(users => {
        this.allUsers = users;
        this.filteredUsers = users;
        this.calculateLocalStats(users);
        this.cdr.detectChanges();
      });

    // S'abonner au loading state
    this.userService.loading$
      .pipe(takeUntil(this.destroy$))
      .subscribe(loading => {
        this.isLoading = loading;
        this.cdr.detectChanges();
      });

    // S'abonner aux stats du service
    this.userService.userStats$
      .pipe(takeUntil(this.destroy$))
      .subscribe(stats => {
        if (stats) {
          this.userStats = { ...this.userStats, ...stats };
        }
      });
  }

  private setupAutoRefresh(): void {
    // Auto-refresh toutes les 5 minutes en développement
    if (!environment.production) {
      setInterval(() => {
        if (!this.isLoading && document.visibilityState === 'visible') {
          this.loadUsers();
        }
      }, 5 * 60 * 1000); // 5 minutes
    }
  }

  private loadInitialData(): void {
    this.loadUsers();
  }

  // ===== GESTION DES DONNÉES =====

  loadUsers(resetPage = false): void {
    if (resetPage) {
      this.currentPage = 1;
    }

    const params: UserListParams = {
      ...this.currentParams,
      page: this.currentPage,
      per_page: this.perPage
    };

    this.userService.getUsers(params)
      .pipe(
        takeUntil(this.destroy$),
        catchError(error => {
          console.error('Erreur lors du chargement des utilisateurs:', error);
          this.handleError(error, 'chargement des utilisateurs');
          return of(null);
        })
      )
      .subscribe((response: PaginatedUsersResponse | null) => {
        if (response) {
          this.updatePaginationInfo(response);
          this.calculateGlobalStats();
        }
      });
  }

  private updatePaginationInfo(response: PaginatedUsersResponse): void {
    this.totalUsers = response.total;
    this.currentPage = response.current_page;
    this.totalPages = response.last_page;
    this.paginationInfo = {
      total: response.total,
      currentPage: response.current_page,
      perPage: response.per_page,
      lastPage: response.last_page,
      from: response.users.from,
      to: response.users.to
    };
  }

  private updateFilterParams(newParams: Partial<UserListParams>): void {
    this.currentParams = { ...this.currentParams, ...newParams };
    this.loadUsers(true);
    this.saveFiltersToStorage();
  }

  private calculateLocalStats(users: User[]): void {
    if (users.length === 0) return;

    const stats = this.userService.calculateUserStats(users);
    
    // Calculer solde total (simulation)
    const totalBalance = users.reduce((sum, user) => {
      return sum + (Math.random() * 50000);
    }, 0);

    this.userStats = {
      ...stats,
      totalBalance
    };
  }

  private calculateGlobalStats(): void {
    this.userStats.total = this.totalUsers;
  }

  clearFilters(): void {
    this.filterForm.reset({
      status: 'Tous',
      role: 'Tous',
      city: 'Toutes',
      dateFrom: '',
      dateTo: ''
    });
    
    this.searchForm.reset({
      searchTerm: ''
    });
    
    this.currentParams = {};
    this.currentPage = 1;
    this.loadUsers(true);
    
    this.showNotificationSwal('Filtres effacés', 'Tous les filtres ont été réinitialisés', 'success');
  }

  // ===== GESTION DES ACTIONS UTILISATEUR =====

  onUserAction(action: UserAction): void {
    if (!this.canManageUsers && ['edit', 'activate', 'suspend', 'delete'].includes(action.type)) {
      this.showNotificationSwal('Accès refusé', 'Vous n\'avez pas les permissions nécessaires', 'warning');
      return;
    }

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
      case 'resetPassword': // Corrigé
        this.resetUserPasswordAdvanced(action.user);
        break;
      case 'changeRole': // Corrigé
        this.changeUserRoleAdvanced(action.user);
        break;
    }
  }

  onSelectionChange(selectedUsers: User[]): void {
    this.selectedUsers = selectedUsers;
  }

  onSelectAll(): void {
    // Cette méthode est gérée par UserListComponent
  }

  // ===== ACTIONS INDIVIDUELLES =====

  addUser(): void {
    if (!this.canManageUsers) {
      this.showNotificationSwal('Accès refusé', 'Vous n\'avez pas les permissions nécessaires', 'warning');
      return;
    }

    const dialogRef = this.dialog.open(UserFormComponent, {
      width: '800px',
      maxWidth: '90vw',
      maxHeight: '90vh',
      disableClose: true,
      panelClass: 'fajma-dialog',
      data: { mode: 'create' }
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        this.loadUsers(true);
        
        Swal.fire({
          title: 'Utilisateur créé !',
          html: `
            <div style="text-align: center; padding: 20px;">
              <div style="font-size: 4rem; color: #4CAF50; margin-bottom: 16px;">🎉</div>
              <p style="font-size: 1.2rem; color: #424242;">
                <strong>${result.first_name} ${result.last_name}</strong> a été ajouté avec succès !
              </p>
            </div>
          `,
          icon: undefined,
          confirmButtonText: 'Parfait !',
          customClass: {
            popup: 'fajma-swal-success',
            confirmButton: 'fajma-btn-primary fajma-swal-confirm'
          },
          timer: 4000,
          timerProgressBar: true
        });
      }
    });
  }

  viewUser(user: User): void {
    Swal.fire({
      title: 'Détails utilisateur',
      html: `
        <div style="text-align: left; padding: 20px;">
          <div style="text-align: center; margin-bottom: 20px;">
            <div style="width: 80px; height: 80px; border-radius: 50%; background: linear-gradient(135deg, #66BB6A 0%, #4CAF50 100%); color: white; display: flex; align-items: center; justify-content: center; font-size: 2rem; font-weight: bold; margin: 0 auto;">
              ${UserUtils.getInitials(user)}
            </div>
            <h3 style="margin: 12px 0 4px 0; color: #2c3e50;">${UserUtils.getFullName(user)}</h3>
            <p style="margin: 0; color: #666; font-size: 0.9rem;">${UserUtils.getRoleLabel(user.role)}</p>
          </div>
          
          <div style="background: #f8f9fa; padding: 16px; border-radius: 8px; margin-bottom: 16px;">
            <h4 style="margin: 0 0 12px 0; color: #495057;">📧 Contact</h4>
            <p style="margin: 4px 0;"><strong>Email :</strong> ${user.email}</p>
            ${user.contact_email ? `<p style="margin: 4px 0;"><strong>Email contact :</strong> ${user.contact_email}</p>` : ''}
            ${user.phone ? `<p style="margin: 4px 0;"><strong>Téléphone :</strong> ${user.phone}</p>` : ''}
          </div>
          
          <div style="background: #e8f5e9; padding: 16px; border-radius: 8px;">
            <h4 style="margin: 0 0 12px 0; color: #2e7d32;">📊 Informations</h4>
            <p style="margin: 4px 0;"><strong>Statut :</strong> <span style="color: ${user.is_active ? '#4caf50' : '#f44336'}">${UserUtils.getStatusText(user)}</span></p>
            <p style="margin: 4px 0;"><strong>Inscrit le :</strong> ${UserUtils.formatShortDate(user.created_at)}</p>
            <p style="margin: 4px 0;"><strong>Dernière MAJ :</strong> ${UserUtils.formatShortDate(user.updated_at)}</p>
            ${user.email_verified_at ? '<p style="margin: 4px 0; color: #4caf50;"><strong>✅ Email vérifié</strong></p>' : '<p style="margin: 4px 0; color: #ff9800;"><strong>⚠️ Email non vérifié</strong></p>'}
          </div>
        </div>
      `,
      icon: undefined,
      showCancelButton: this.canManageUsers,
      confirmButtonText: this.canManageUsers ? '✏️ Modifier' : 'Fermer',
      cancelButtonText: this.canManageUsers ? 'Fermer' : undefined,
      customClass: {
        popup: 'fajma-swal-popup',
        confirmButton: 'fajma-btn-primary fajma-swal-confirm',
        cancelButton: 'fajma-btn-primary fajma-swal-cancel'
      },
      width: '500px'
    }).then((result) => {
      if (result.isConfirmed && this.canManageUsers) {
        this.editUser(user);
      }
    });
  }

  editUser(user: User): void {
    const dialogRef = this.dialog.open(UserFormComponent, {
      width: '800px',
      maxWidth: '90vw',
      maxHeight: '90vh',
      disableClose: true,
      panelClass: 'fajma-dialog',
      data: { mode: 'edit', user: { ...user } }
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        this.loadUsers();
        this.showNotificationSwal('Utilisateur modifié', 'Les informations ont été mises à jour', 'success');
      }
    });
  }

  activateUser(user: User): void {
    if (user.is_active) {
      this.showNotificationSwal('Information', 'Cet utilisateur est déjà actif', 'info');
      return;
    }

    this.userService.toggleUserStatus(user.id)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (updatedUser) => {
          this.showNotificationSwal('Activé', `${UserUtils.getFullName(updatedUser)} a été activé`, 'success');
          this.loadUsers();
        },
        error: (error) => {
          this.handleError(error, 'activation de l\'utilisateur');
        }
      });
  }

  suspendUser(user: User): void {
    if (!user.is_active) {
      this.showNotificationSwal('Information', 'Cet utilisateur est déjà suspendu', 'info');
      return;
    }

    Swal.fire({
      title: 'Suspendre l\'utilisateur',
      html: `
        <div style="text-align: center; padding: 20px;">
          <div style="font-size: 4rem; color: #ff9800; margin-bottom: 16px;">🚫</div>
          <p style="font-size: 1.1rem; color: #424242;">
            Voulez-vous suspendre <strong>${UserUtils.getFullName(user)}</strong> ?
          </p>
          <div style="background: #fff3e0; padding: 12px; border-radius: 8px; margin-top: 16px;">
            <p style="font-size: 0.9rem; color: #ef6c00; margin: 0;">
              ⚠️ L'utilisateur ne pourra plus se connecter
            </p>
          </div>
        </div>
      `,
      icon: undefined,
      showCancelButton: true,
      confirmButtonText: '🚫 Suspendre',
      cancelButtonText: 'Annuler',
      customClass: {
        popup: 'fajma-swal-popup',
        confirmButton: 'fajma-btn-accent fajma-swal-confirm',
        cancelButton: 'fajma-btn-primary fajma-swal-cancel'
      }
    }).then((result) => {
      if (result.isConfirmed) {
        this.userService.toggleUserStatus(user.id)
          .pipe(takeUntil(this.destroy$))
          .subscribe({
            next: (updatedUser) => {
              this.showNotificationSwal('Suspendu', `${UserUtils.getFullName(updatedUser)} a été suspendu`, 'warning');
              this.loadUsers();
            },
            error: (error) => {
              this.handleError(error, 'suspension de l\'utilisateur');
            }
          });
      }
    });
  }

  deleteUser(user: User): void {
    Swal.fire({
      title: 'Supprimer l\'utilisateur',
      html: `
        <div style="text-align: center; padding: 20px;">
          <div style="font-size: 4rem; color: #f44336; margin-bottom: 16px;">🗑️</div>
          <p style="font-size: 1.1rem; color: #424242; margin-bottom: 8px;">
            Êtes-vous sûr de vouloir supprimer
          </p>
          <p style="font-weight: 600; color: #2c3e50; font-size: 1.2rem; margin-bottom: 16px;">
            ${UserUtils.getFullName(user)} ?
          </p>
          <div style="background: #ffebee; padding: 12px; border-radius: 8px; margin-top: 16px;">
            <p style="font-size: 0.9rem; color: #c62828; margin: 0; font-weight: 600;">
              ⚠️ Cette action archivera l'utilisateur !
            </p>
          </div>
        </div>
      `,
      icon: undefined,
      showCancelButton: true,
      confirmButtonText: '🗑️ Supprimer',
      cancelButtonText: 'Annuler',
      customClass: {
        popup: 'fajma-swal-popup',
        confirmButton: 'fajma-btn-accent fajma-swal-confirm',
        cancelButton: 'fajma-btn-primary fajma-swal-cancel'
      },
      focusCancel: true
    }).then((result) => {
      if (result.isConfirmed) {
        this.userService.deleteUser(user.id)
          .pipe(takeUntil(this.destroy$))
          .subscribe({
            next: () => {
              this.showNotificationSwal('Supprimé', `${UserUtils.getFullName(user)} a été archivé`, 'error');
              this.loadUsers();
              this.selectedUsers = this.selectedUsers.filter(u => u.id !== user.id);
            },
            error: (error) => {
              this.handleError(error, 'suppression de l\'utilisateur');
            }
          });
      }
    });
  }

  // ===== MÉTHODES AVANCÉES =====

  changeUserRoleAdvanced(user: User): void {
    // Simplifiée pour éviter les erreurs JavaScript dans SweetAlert
    this.showNotificationSwal('Fonctionnalité', 'Changement de rôle en cours de développement', 'info');
  }

  resetUserPasswordAdvanced(user: User): void {
    // Simplifiée pour éviter les erreurs JavaScript dans SweetAlert
    this.showNotificationSwal('Fonctionnalité', 'Réinitialisation de mot de passe en cours de développement', 'info');
  }

  // ===== ACTIONS EN LOT =====

  bulkActivate(): void {
    if (this.selectedUsers.length === 0) {
      this.showNoSelectionWarning();
      return;
    }

    const inactiveUsers = this.selectedUsers.filter(u => !u.is_active);
    if (inactiveUsers.length === 0) {
      this.showNotificationSwal('Information', 'Tous les utilisateurs sélectionnés sont déjà actifs', 'info');
      return;
    }

    this.executeBulkOperation('activate', inactiveUsers, 'Activation en cours...');
  }

  bulkSuspend(): void {
    if (this.selectedUsers.length === 0) {
      this.showNoSelectionWarning();
      return;
    }

    const activeUsers = this.selectedUsers.filter(u => u.is_active);
    if (activeUsers.length === 0) {
      this.showNotificationSwal('Information', 'Tous les utilisateurs sélectionnés sont déjà suspendus', 'info');
      return;
    }

    this.executeBulkOperation('suspend', activeUsers, 'Suspension en cours...');
  }

  bulkDelete(): void {
    if (this.selectedUsers.length === 0) {
      this.showNoSelectionWarning();
      return;
    }

    Swal.fire({
      title: 'Supprimer les utilisateurs',
      html: `
        <div style="text-align: center; padding: 20px;">
          <div style="font-size: 4rem; color: #f44336; margin-bottom: 16px;">🗑️</div>
          <p style="font-size: 1.1rem; color: #424242; margin-bottom: 8px;">
            Êtes-vous sûr de vouloir supprimer
          </p>
          <p style="font-weight: 600; color: #2c3e50; font-size: 1.2rem; margin-bottom: 16px;">
            ${this.selectedUsers.length} utilisateur${this.selectedUsers.length > 1 ? 's' : ''} ?
          </p>
          <div style="background: #ffebee; padding: 12px; border-radius: 8px; margin-top: 16px;">
            <p style="font-size: 0.9rem; color: #c62828; margin: 0; font-weight: 600;">
              ⚠️ Cette action archivera les utilisateurs !
            </p>
          </div>
        </div>
      `,
      icon: undefined,
      showCancelButton: true,
      confirmButtonText: '🗑️ Supprimer tout',
      cancelButtonText: 'Annuler',
      customClass: {
        popup: 'fajma-swal-popup',
        confirmButton: 'fajma-btn-accent fajma-swal-confirm',
        cancelButton: 'fajma-btn-primary fajma-swal-cancel'
      },
      focusCancel: true
    }).then((result) => {
      if (result.isConfirmed) {
        this.executeBulkOperation('delete', this.selectedUsers, 'Suppression en cours...');
      }
    });
  }

  private executeBulkOperation(operation: 'activate' | 'suspend' | 'delete', users: User[], loadingMessage: string): void {
    Swal.fire({
      title: loadingMessage,
      allowOutsideClick: false,
      showConfirmButton: false,
      didOpen: () => {
        Swal.showLoading();
      }
    });

    const operations = users.map(user => {
      switch (operation) {
        case 'activate':
        case 'suspend':
          return this.userService.toggleUserStatus(user.id);
        case 'delete':
          return this.userService.deleteUser(user.id);
        default:
          return of(null);
      }
    });

    forkJoin(operations)
      .pipe(
        takeUntil(this.destroy$),
        finalize(() => {
          Swal.close();
          this.selectedUsers = [];
          this.loadUsers();
        })
      )
      .subscribe({
        next: () => {
          const messages = {
            activate: 'activé(s)',
            suspend: 'suspendu(s)',
            delete: 'supprimé(s)'
          };
          this.showNotificationSwal(
            'Succès', 
            `${users.length} utilisateur(s) ${messages[operation]}`, 
            operation === 'delete' ? 'error' : 'success'
          );
        },
        error: (error) => {
          this.handleError(error, `opération en lot ${operation}`);
        }
      });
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
    this.showNotificationSwal(
      'Vue changée',
      `Affichage en ${this.viewMode === 'table' ? 'tableau' : 'cartes'}`,
      'info'
    );
  }

  exportUsers(): void {
    this.exportUsersToCSV();
  }

  refreshData(): void {
    this.loadUsers();
    this.showNotificationSwal('Actualisation', 'Données mises à jour', 'info');
  }

  // ===== MÉTHODES POUR LA RECHERCHE AVANCÉE =====

  searchByRole(role: string): void {
    this.filterForm.patchValue({ role });
    this.updateFilterParams({ role: role === 'Tous' ? undefined : role });
  }

  searchByStatus(status: string): void {
    this.filterForm.patchValue({ status });
    this.updateFilterParams({ 
      is_active: status === 'Tous' ? undefined : status === 'Actif' 
    });
  }

  quickSearch(term: string): void {
    this.searchForm.patchValue({ searchTerm: term });
    this.updateFilterParams({ search: term || undefined });
  }

  // ===== RACCOURCIS CLAVIER =====

  onKeyboardShortcut(event: KeyboardEvent): void {
    if (event.ctrlKey || event.metaKey) {
      switch (event.key) {
        case 'f':
        case 'F':
          event.preventDefault();
          this.focusSearchField();
          break;
        case 'n':
        case 'N':
          if (this.canManageUsers) {
            event.preventDefault();
            this.addUser();
          }
          break;
        case 'r':
        case 'R':
          event.preventDefault();
          this.refreshData();
          break;
        case 'e':
        case 'E':
          event.preventDefault();
          this.exportUsers();
          break;
      }
    }

    if (event.key === 'Escape' && this.showFilters) {
      this.toggleFilters();
    }
  }

  private focusSearchField(): void {
    const searchInput = document.querySelector('input[formControlName="searchTerm"]') as HTMLInputElement;
    if (searchInput) {
      searchInput.focus();
      searchInput.select();
    }
  }

  // ===== GESTION DES ERREURS =====

  handleError(error: any, operation: string): void {
    console.error(`Erreur lors de ${operation}:`, error);
    
    let message = 'Une erreur inattendue s\'est produite';
    
    if (error?.error?.message) {
      message = error.error.message;
    } else if (error?.message) {
      message = error.message;
    } else if (typeof error === 'string') {
      message = error;
    }

    this.showNotificationSwal('Erreur', message, 'error');
  }

  // ===== MÉTHODES UTILITAIRES AVANCÉES =====

  exportUsersToCSV(): void {
    const headers = ['Nom', 'Prénom', 'Email', 'Téléphone', 'Rôle', 'Statut', 'Date inscription'];
    const csvData = this.filteredUsers.map(user => [
      user.last_name,
      user.first_name,
      user.email,
      user.phone || '',
      user.role,
      user.is_active ? 'Actif' : 'Inactif',
      UserUtils.formatShortDate(user.created_at)
    ]);

    const csvContent = [headers, ...csvData]
      .map(row => row.map(field => `"${field}"`).join(','))
      .join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    
    link.setAttribute('href', url);
    link.setAttribute('download', `utilisateurs_fajma_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    this.showNotificationSwal('Export terminé', 'Le fichier CSV a été téléchargé', 'success');
  }

  importUsers(): void {
    this.showNotificationSwal(
      'Fonctionnalité à venir', 
      'L\'import d\'utilisateurs sera disponible prochainement', 
      'info'
    );
  }

  private saveFiltersToStorage(): void {
    if (typeof Storage !== 'undefined') {
      localStorage.setItem('fajma_users_filters', JSON.stringify(this.currentParams));
    }
  }

  private loadFiltersFromStorage(): void {
    if (typeof Storage !== 'undefined') {
      const savedFilters = localStorage.getItem('fajma_users_filters');
      if (savedFilters) {
        try {
          this.currentParams = JSON.parse(savedFilters);
          this.updateFormFromParams();
        } catch (error) {
          console.warn('Erreur lors du chargement des filtres sauvegardés:', error);
        }
      }
    }
  }

  private updateFormFromParams(): void {
    if (this.currentParams.search) {
      this.searchForm.patchValue({ searchTerm: this.currentParams.search });
    }
    
    const filterValues: any = {
      status: 'Tous',
      role: 'Tous',
      city: 'Toutes'
    };

    if (this.currentParams.is_active !== undefined) {
      filterValues.status = this.currentParams.is_active ? 'Actif' : 'Inactif';
    }

    if (this.currentParams.role) {
      filterValues.role = this.currentParams.role;
    }

    this.filterForm.patchValue(filterValues);
  }

  // ===== MÉTHODES PRIVÉES =====

  private showNoSelectionWarning(): void {
    Swal.fire({
      title: 'Aucune sélection',
      html: `
        <div style="text-align: center; padding: 20px;">
          <div style="font-size: 4rem; color: #ff9800; margin-bottom: 16px;">⚠️</div>
          <p style="font-size: 1.1rem; color: #424242;">
            Veuillez sélectionner au moins un utilisateur
          </p>
        </div>
      `,
      icon: undefined,
      confirmButtonText: 'OK',
      customClass: {
        popup: 'fajma-swal-popup',
        confirmButton: 'fajma-btn-primary fajma-swal-confirm'
      }
    });
  }

  private showNotificationSwal(title: string, message: string, type: 'success' | 'error' | 'warning' | 'info'): void {
    const icons = {
      success: '✅',
      error: '❌',
      warning: '⚠️',
      info: 'ℹ️'
    };

    const colors = {
      success: '#4CAF50',
      error: '#f44336',
      warning: '#ff9800',
      info: '#2196f3'
    };

    const Toast = Swal.mixin({
      toast: true,
      position: 'top-end',
      showConfirmButton: false,
      timer: 3000,
      timerProgressBar: true,
      customClass: {
        popup: 'fajma-swal-popup'
      }
    });

    Toast.fire({
      html: `
        <div style="display: flex; align-items: center; gap: 12px;">
          <span style="font-size: 1.5rem;">${icons[type]}</span>
          <div>
            <strong style="color: ${colors[type]};">${title}</strong>
            <br><small style="color: #666;">${message}</small>
          </div>
        </div>
      `
    });
  }

  // ===== GETTERS POUR LE TEMPLATE =====

  get hasUsers(): boolean {
    return this.filteredUsers.length > 0;
  }

  get hasSelection(): boolean {
    return this.selectedUsers.length > 0;
  }

  get isAllSelected(): boolean {
    return this.filteredUsers.length > 0 && this.selectedUsers.length === this.filteredUsers.length;
  }

  get isPartiallySelected(): boolean {
    return this.selectedUsers.length > 0 && this.selectedUsers.length < this.filteredUsers.length;
  }

  get currentUser(): User | null {
    return this.authService.getCurrentUserSync();
  }

  get sessionInfo(): any {
    return this.authService.getSessionInfo();
  }

  // Méthode pour compter les paramètres actifs
  get activeFiltersCount(): number {
    return Object.keys(this.currentParams).length;
  }

  // ===== MÉTHODES DE DEBUG =====

  debugUsers(): void {
    if (!environment.production) {
      console.group('🔍 Debug Users Component');
      console.log('📊 Stats:', this.userStats);
      console.log('👥 Users:', this.filteredUsers);
      console.log('🔍 Params:', this.currentParams);
      console.log('📄 Pagination:', this.paginationInfo);
      console.log('✅ Selected:', this.selectedUsers);
      console.log('🔐 Permissions:', { canManageUsers: this.canManageUsers, isAdmin: this.isAdmin });
      console.log('⚙️ Environment:', environment);
      console.groupEnd();
    }
  }
}