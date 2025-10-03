// src/app/features/users/users.component.ts 
import { Component, Input, OnInit, OnDestroy, ChangeDetectorRef, AfterViewInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, FormGroup } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';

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

import { Subject, forkJoin, of, firstValueFrom } from 'rxjs';
import { takeUntil, debounceTime, distinctUntilChanged, finalize, catchError } from 'rxjs/operators';

import Swal from 'sweetalert2';

// Modèles
import { User, UserStats, UserUtils } from '../../core/models/user';

// Services
import {
  UserService,
  UserListParams,
  PaginatedUsersResponse,
  ArchivedUsersResponse,
  AnonymizedUsersResponse,
  ChangeRoleRequest,
  ResetPasswordRequest
} from './services/user.service';
import { AuthService } from '../../core/services/auth.service';

// Composants
import { UserDetailComponent } from './components/user-detail/user-detail.component';
import { UserFormComponent } from './components/user-form/user-form.component';
import { UserListComponent, ViewMode, UserAction } from './components/user-list/user-list.component';

// Env
import { environment } from '../../../environments/environment';

export type UserMode = 'active' | 'inactive' | 'archived' | 'deleted';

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
  @Input() mode: UserMode = 'active';
  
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
  totalUsers = 0;
  totalPages = 0;

  // Data
  selectedUsers: User[] = [];
  filteredUsers: User[] = [];
  allUsers: User[] = [];
  paginationInfo: any = {};

  // Query params
  currentParams: UserListParams = {};

  // Stats
  userStats: UserStats = {
    total: 0,
    active: 0,
    inactive: 0,
    suspended: 0,
    newThisMonth: 0,
    totalBalance: 0
  };

  // Options
  statusOptions = ['Tous', 'Actif', 'Inactif'];
  roleOptions = ['Tous', 'patient', 'admin', 'medecin', 'prestataire'];
  cityOptions = ['Toutes', 'Dakar', 'Thiès', 'Saint-Louis', 'Kaolack', 'Ziguinchor'];

  // Permissions
  canManageUsers = false;
  isAdmin = false;

  Object = Object;

  constructor(
    private fb: FormBuilder,
    public router: Router,
    private route: ActivatedRoute,
    private dialog: MatDialog,
    private snackBar: MatSnackBar,
    private userService: UserService,
    private authService: AuthService,
    private cdr: ChangeDetectorRef
  ) {
    this.initializeForms();
    this.checkUserPermissions();
  }

  // ===== LIFECYCLE =====
  ngOnInit(): void {
    this.detectModeFromRoute();
    this.setupSearch();
    this.setupFilters();
    this.subscribeToServices();
    this.loadFiltersFromStorage();
    this.loadUsersBasedOnMode();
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
    this.selectedUsers = [];
    this.userService.clearSelectedUser?.();

    if (environment.debug) {
      console.log('UsersComponent destroyed - cleanup completed');
    }
  }

  // ===== INIT =====
  private initializeForms(): void {
    this.searchForm = this.fb.group({ searchTerm: [''] });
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
        const params: UserListParams = {};
        if (filters.role && filters.role !== 'Tous') params.role = filters.role;
        if (filters.status && filters.status !== 'Tous') params.is_active = filters.status === 'Actif';
        this.updateFilterParams(params);
      });
  }

  private subscribeToServices(): void {
    this.userService.users$
      .pipe(takeUntil(this.destroy$))
      .subscribe(users => {
        this.allUsers = users;
        this.filteredUsers = users;
        this.calculateLocalStats(users);
        this.cdr.detectChanges();
      });

    this.userService.loading$
      .pipe(takeUntil(this.destroy$))
      .subscribe(loading => {
        this.isLoading = loading;
        this.cdr.detectChanges();
      });

    this.userService.userStats$
      .pipe(takeUntil(this.destroy$))
      .subscribe(stats => {
        if (stats) this.userStats = { ...this.userStats, ...stats };
      });
  }

  private setupAutoRefresh(): void {
    if (!environment.production) {
      setInterval(() => {
        if (!this.isLoading && document.visibilityState === 'visible') {
          this.loadUsersBasedOnMode();
        }
      }, 5 * 60 * 1000);
    }
  }

  // ===== DÉTECTION MODE DEPUIS ROUTE =====
  private detectModeFromRoute(): void {
    const url = this.router.url;
    
    if (url.includes('/users/inactive')) {
      this.mode = 'inactive';
    } else if (url.includes('/users/archived')) {
      this.mode = 'archived';
    } else if (url.includes('/users/deleted')) {
      this.mode = 'deleted';
    } else {
      this.mode = 'active';
    }

    console.log('Mode détecté:', this.mode, 'pour URL:', url);
  }

  // ===== CHARGEMENT DONNÉES SELON MODE =====
  private loadUsersBasedOnMode(): void {
    switch(this.mode) {
      case 'inactive': this.loadInactiveUsers(); break;
      case 'archived': this.loadArchivedUsers(); break;
      case 'deleted': this.loadDeletedUsers(); break;
      default: this.loadUsers(); break;
    }
  }

  // ===== CHARGEMENT MODE ACTIVE (utilisateurs actifs uniquement) =====
  loadUsers(resetPage = false): void {
    if (resetPage) this.currentPage = 1;

    const params: UserListParams = {
      ...this.currentParams,
      is_active: true, // UNIQUEMENT LES ACTIFS
      page: this.currentPage,
      per_page: this.perPage
    };

    this.userService.getUsers(params)
      .pipe(
        takeUntil(this.destroy$),
        catchError(error => {
          console.error('Erreur chargement utilisateurs actifs:', error);
          this.handleError(error, 'chargement des utilisateurs');
          return of(null);
        })
      )
      .subscribe((response: PaginatedUsersResponse | null) => {
        if (response) {
          this.updatePaginationInfo(response);
          this.calculateGlobalStats();
          this.showNotificationSwal('Succès', 'Utilisateurs actifs chargés', 'success');
        }
      });
  }

  // ===== CHARGEMENT MODE INACTIVE =====
  private loadInactiveUsers(): void {
  this.isLoading = true;
  const params: UserListParams = {
    is_active: false,
    page: this.currentPage,
    per_page: this.perPage
  };

  this.userService.getUsers(params)
    .pipe(
      takeUntil(this.destroy$),
      catchError(error => {
        console.error('Erreur chargement utilisateurs inactifs:', error);
        this.handleError(error, 'chargement des utilisateurs inactifs');
        return of(null); // ✅ CORRECT
      }),
      finalize(() => { this.isLoading = false; })
    )
    .subscribe((response) => { // ✅ SANS TYPAGE EXPLICITE
      if (response) {
        this.allUsers = response.users.data;
        this.filteredUsers = [...this.allUsers];
        this.totalUsers = response.total;
        this.currentPage = response.current_page;
        this.totalPages = response.last_page;
        this.calculateLocalStats(this.allUsers);
        this.showNotificationSwal('Succès', 'Utilisateurs inactifs chargés', 'success');
      }
    });
}
  // ===== CHARGEMENT MODE ARCHIVED =====
  private loadArchivedUsers(): void {
    this.isLoading = true;
    this.userService.getArchivedUsers(this.currentPage, this.perPage)
      .pipe(
        takeUntil(this.destroy$),
        catchError(error => {
          console.error('Erreur chargement utilisateurs archivés:', error);
          this.handleError(error, 'chargement des utilisateurs archivés');
          return of(null);
        }),
        finalize(() => { this.isLoading = false; })
      )
      .subscribe((response: ArchivedUsersResponse | null) => {
        if (response) {
          this.allUsers = response.archived_users.data;
          this.filteredUsers = [...this.allUsers];
          this.totalUsers = response.total;
          this.currentPage = response.current_page;
          this.totalPages = response.last_page;
          this.calculateLocalStats(this.allUsers);
          this.showNotificationSwal('Succès', 'Utilisateurs archivés chargés', 'success');
        }
      });
  }

  // ===== CHARGEMENT MODE DELETED (anonymisés) =====
  private loadDeletedUsers(): void {
    this.isLoading = true;
    this.userService.getAnonymizedUsers(this.currentPage, this.perPage)
      .pipe(
        takeUntil(this.destroy$),
        catchError(error => {
          console.error('Erreur chargement utilisateurs supprimés:', error);
          this.handleError(error, 'chargement des utilisateurs supprimés');
          return of(null);
        }),
        finalize(() => { this.isLoading = false; })
      )
      .subscribe((response: AnonymizedUsersResponse | null) => {
        if (response) {
          this.allUsers = response.data.data;
          this.filteredUsers = [...this.allUsers];
          this.totalUsers = response.data.total;
          this.currentPage = response.data.current_page;
          this.totalPages = response.data.last_page;
          this.calculateLocalStats(this.allUsers);
          this.showNotificationSwal('Succès', 'Utilisateurs supprimés chargés', 'success');
        }
      });
  }

  // ===== DATA MANAGEMENT =====
  private updatePaginationInfo(response: PaginatedUsersResponse): void {
    this.totalUsers = response.total;
    this.currentPage = response.current_page;
    this.totalPages = response.last_page;
    this.paginationInfo = {
      total: response.total,
      currentPage: response.current_page,
      perPage: response.per_page,
      lastPage: response.last_page,
      from: (response as any).users?.from,
      to: (response as any).users?.to
    };
  }

  private updateFilterParams(newParams: Partial<UserListParams>): void {
    this.currentParams = { ...this.currentParams, ...newParams };
    this.loadUsersBasedOnMode();
    this.saveFiltersToStorage();
  }

  private calculateLocalStats(users: User[]): void {
    if (users.length === 0) return;
    const stats = this.userService.calculateUserStats(users);
    const totalBalance = users.reduce((sum) => sum + (Math.random() * 50000), 0);
    this.userStats = { ...stats, totalBalance };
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
    this.searchForm.reset({ searchTerm: '' });
    this.currentParams = {};
    this.currentPage = 1;
    this.loadUsersBasedOnMode();
    this.showNotificationSwal('Filtres effacés', 'Tous les filtres ont été réinitialisés', 'success');
  }

  // ===== NAVIGATION ENTRE MODES =====
  getTrashed(): void {
    this.router.navigate(['/users/archived']);
  }

  getInactive(): void {
    this.router.navigate(['/users/inactive']);
  }

  getDeleted(): void {
    this.router.navigate(['/users/deleted']);
  }

  refreshData(): void {
    this.selectedUsers = [];
    this.loadUsersBasedOnMode();
    this.showNotificationSwal('Actualisation', 'Données mises à jour', 'info');
  }

  // ===== GETTERS POUR TEMPLATE =====
  get pageTitle(): string {
    switch(this.mode) {
      case 'archived': return 'Utilisateurs Archivés';
      case 'inactive': return 'Utilisateurs Inactifs';
      case 'deleted': return 'Utilisateurs Supprimés';
      default: return 'Gestion des Utilisateurs';
    }
  }

  get pageSubtitle(): string {
    switch(this.mode) {
      case 'archived': return 'Gérez les utilisateurs archivés (restaurer ou supprimer définitivement)';
      case 'inactive': return 'Gérez les utilisateurs inactifs/suspendus (activer ou archiver)';
      case 'deleted': return 'Consultez les utilisateurs supprimés définitivement (lecture seule avec logs)';
      default: return 'Gérez efficacement les utilisateurs actifs de votre plateforme Fajma';
    }
  }

  getEmptyIcon(): string {
    switch(this.mode) {
      case 'archived': return 'archive';
      case 'inactive': return 'pause';
      case 'deleted': return 'delete_forever';
      default: return 'people_outline';
    }
  }

  getEmptyIconClass(): string {
    switch(this.mode) {
      case 'archived': return 'empty-archived';
      case 'inactive': return 'empty-inactive';
      case 'deleted': return 'empty-deleted';
      default: return 'empty-active';
    }
  }

  getEmptyTitle(): string {
    switch(this.mode) {
      case 'archived': return 'Aucun utilisateur archivé';
      case 'inactive': return 'Aucun utilisateur inactif';
      case 'deleted': return 'Aucun utilisateur supprimé';
      default: return 'Aucun utilisateur trouvé';
    }
  }

  getEmptyMessage(): string {
    switch(this.mode) {
      case 'archived': return 'Il n\'y a aucun utilisateur dans les archives pour le moment.';
      case 'inactive': return 'Tous vos utilisateurs sont actuellement actifs.';
      case 'deleted': return 'Aucun utilisateur n\'a été supprimé définitivement.';
      default: return this.activeFiltersCount > 0 
        ? 'Aucun utilisateur ne correspond à vos critères de recherche.'
        : 'Il n\'y a pas encore d\'utilisateurs. Commencez par créer votre premier utilisateur.';
    }
  }

  getLoadingMessage(): string {
    switch(this.mode) {
      case 'archived': return 'Chargement des utilisateurs archivés...';
      case 'inactive': return 'Chargement des utilisateurs inactifs...';
      case 'deleted': return 'Chargement des utilisateurs supprimés...';
      default: return 'Chargement des utilisateurs...';
    }
  }

  getDateFilterLabel(type: 'from' | 'to'): string {
    switch(this.mode) {
      case 'archived': return type === 'from' ? 'Archivé depuis' : 'Archivé jusqu\'à';
      case 'inactive': return type === 'from' ? 'Inactif depuis' : 'Inactif jusqu\'à';
      case 'deleted': return type === 'from' ? 'Supprimé depuis' : 'Supprimé jusqu\'à';
      default: return type === 'from' ? 'Créé depuis' : 'Créé jusqu\'à';
    }
  }


  // ===== ACTIONS UTILISATEUR =====
  onUserAction(action: UserAction): void {
    if (!this.canManageUsers && ['edit', 'activate', 'suspend', 'delete'].includes(action.type)) {
      this.showNotificationSwal('Accès refusé', 'Vous n\'avez pas les permissions nécessaires', 'warning');
      return;
    }
    switch (action.type) {
      case 'view': this.viewUser(action.user); break;
      case 'edit': this.editUser(action.user); break;
      case 'activate': this.activateUser(action.user); break;
      case 'suspend': this.suspendUser(action.user); break;
      case 'delete': this.deleteUser(action.user); break;
      case 'restore': this.restoreUser(action.user); break;
      case 'forceDelete': this.forceDeleteUser(action.user); break;
      case 'viewLogs': this.viewUserLogs(action.user); break;
      case 'resetPassword': this.resetUserPasswordAdvanced(action.user); break;
      case 'changeRole': this.changeUserRoleAdvanced(action.user); break;
    }
  }

  onSelectionChange(selectedUsers: User[]): void {
    this.selectedUsers = selectedUsers;
  }

  onSelectAll(): void {
    // géré par UserListComponent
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
        this.loadUsersBasedOnMode();
        Swal.fire({
          title: 'Utilisateur créé !',
          html: `<div style="text-align: center; padding: 20px;">
            <div style="font-size: 4rem; color: #4CAF50; margin-bottom: 16px;">🎉</div>
            <p style="font-size: 1.2rem; color: #424242;">
              <strong>${result.first_name} ${result.last_name}</strong> a été ajouté avec succès !
            </p></div>`,
          confirmButtonText: 'Parfait !',
          buttonsStyling: false,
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
    const dialogRef = this.dialog.open(UserDetailComponent, {
      width: '900px',
      maxWidth: '95vw',
      maxHeight: '90vh',
      panelClass: 'fajma-dialog',
      data: { user , context: this.mode }
    });

    dialogRef.afterClosed().subscribe(action => {
      if (action) {
        switch (action.type) {
          case 'edit': this.editUser(user); break;
          case 'delete': this.deleteUser(user); break;
          case 'activate': this.activateUser(user); break;
          case 'suspend': this.suspendUser(user); break;
          case 'restore': this.restoreUser(user);break;
          case 'forceDelete': this.forceDeleteUser(user);break;
          case 'viewLogs': this.viewUserLogs(user);break;
        }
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
        this.loadUsersBasedOnMode();
        this.showNotificationSwal('Utilisateur modifié', 'Les informations ont été mises à jour', 'success');
      }
    });
  }

  private async activateUser(user: User): Promise<void> {
    if (user.is_active) {
      this.showNotificationSwal('Information', 'Cet utilisateur est déjà actif', 'info');
      return;
    }

    const result = await Swal.fire({
      title: 'Activer l\'utilisateur',
      html: `<div style="text-align:center;padding:10px 0;">
        <div style="font-size:3rem;margin-bottom:10px;">✅</div>
        <p>Activer <strong>${UserUtils.getFullName(user)}</strong> ?</p></div>`,
      confirmButtonText: 'Activer',
      cancelButtonText: 'Annuler',
      showCancelButton: true,
      focusCancel: false,
      icon: 'question',
      buttonsStyling: false,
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
          const updatedUser = await firstValueFrom(
            this.userService.toggleUserStatus(user.id).pipe(
              takeUntil(this.destroy$),
              catchError(error => {
                console.error('Erreur:', error);
                Swal.showValidationMessage(`Erreur: ${error.message || 'Impossible d\'activer'}`);
                return of(null);
              })
            )
          );
          return updatedUser;
        } catch (error) {
          Swal.showValidationMessage('Erreur lors de l\'activation');
          return null;
        }
      }
    });

    if (result.isConfirmed && result.value) {
      this.showNotificationSwal('Activé', `${UserUtils.getFullName(result.value)} a été activé`, 'success');
      this.loadUsersBasedOnMode();
    }
  }

  private async suspendUser(user: User): Promise<void> {
    if (!user.is_active) {
      this.showNotificationSwal('Information', 'Cet utilisateur est déjà suspendu', 'info');
      return;
    }

    const result = await Swal.fire({
      title: 'Suspendre l\'utilisateur',
      html: `<div style="text-align:center;padding:10px 0;">
        <div style="font-size:3rem;margin-bottom:10px;color:#ff9800;">🚫</div>
        <p>Suspendre <strong>${UserUtils.getFullName(user)}</strong> ?</p>
        <div style="background:#fff3e0;padding:10px;border-radius:8px;margin-top:10px;">
          <small>L'utilisateur ne pourra plus se connecter</small>
        </div></div>`,
      confirmButtonText: 'Suspendre',
      cancelButtonText: 'Annuler',
      showCancelButton: true,
      focusCancel: true,
      icon: 'warning',
      buttonsStyling: false,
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
          const updatedUser = await firstValueFrom(
            this.userService.toggleUserStatus(user.id).pipe(
              takeUntil(this.destroy$),
              catchError(error => {
                console.error('Erreur:', error);
                Swal.showValidationMessage(`Erreur: ${error.message || 'Impossible de suspendre'}`);
                return of(null);
              })
            )
          );
          return updatedUser;
        } catch (error) {
          Swal.showValidationMessage('Erreur lors de la suspension');
          return null;
        }
      }
    });

    if (result.isConfirmed && result.value) {
      this.showNotificationSwal('Suspendu', `${UserUtils.getFullName(result.value)} a été suspendu`, 'warning');
      this.loadUsersBasedOnMode();
    }
  }

  private async deleteUser(user: User): Promise<void> {
    const result = await Swal.fire({
      title: 'Archiver l\'utilisateur',
      html: `<div style="text-align:center;padding:10px 0;">
        <div style="font-size:3rem;margin-bottom:10px;color:#ff9800;">📦</div>
        <p>Archiver <strong>${UserUtils.getFullName(user)}</strong> ?</p>
        <div style="background:#fff3e0;padding:10px;border-radius:8px;margin-top:10px;">
          <small>L'utilisateur sera déplacé dans les archives</small>
        </div></div>`,
      confirmButtonText: 'Archiver',
      cancelButtonText: 'Annuler',
      showCancelButton: true,
      focusCancel: true,
      icon: 'warning',
      buttonsStyling: false,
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
          await firstValueFrom(
            this.userService.deleteUser(user.id).pipe(
              takeUntil(this.destroy$),
              catchError(error => {
                console.error('Erreur:', error);
                Swal.showValidationMessage(`Erreur: ${error.message || 'Impossible d\'archiver'}`);
                return of(null);
              })
            )
          );
          return true;
        } catch (error) {
          Swal.showValidationMessage('Erreur lors de l\'archivage');
          return null;
        }
      }
    });

    if (result.isConfirmed && result.value) {
      this.showNotificationSwal('Archivé', `${UserUtils.getFullName(user)} a été archivé`, 'success');
      this.loadUsersBasedOnMode();
      this.selectedUsers = this.selectedUsers.filter(u => u.id !== user.id);
    }
  }

  private async restoreUser(user: User): Promise<void> {
    const result = await Swal.fire({
      title: 'Restaurer l\'utilisateur',
      html: `<div style="text-align:center;padding:10px 0;">
        <div style="font-size:3rem;margin-bottom:10px;">♻️</div>
        <p>Restaurer <strong>${UserUtils.getFullName(user)}</strong> ?</p>
        <div style="background:#e8f5e9;padding:10px;border-radius:8px;margin-top:10px;">
          <small>L'utilisateur redeviendra actif.</small>
        </div></div>`,
      confirmButtonText: 'Restaurer',
      cancelButtonText: 'Annuler',
      showCancelButton: true,
      focusCancel: false,
      icon: 'question',
      buttonsStyling: false,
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
          const restored = await firstValueFrom(
            this.userService.restoreUser(user.id).pipe(
              takeUntil(this.destroy$),
              catchError(error => {
                console.error('Erreur:', error);
                Swal.showValidationMessage(`Erreur: ${error.message || 'Impossible de restaurer'}`);
                return of(null);
              })
            )
          );
          return restored;
        } catch (error) {
          Swal.showValidationMessage('Erreur lors de la restauration');
          return null;
        }
      }
    });

    if (result.isConfirmed && result.value) {
      this.showNotificationSwal('Restauré', `${UserUtils.getFullName(user)} a été restauré`, 'success');
      this.loadUsersBasedOnMode();
    }
  }

  private async forceDeleteUser(user: User): Promise<void> {
    const result = await Swal.fire({
      title: 'Suppression définitive',
      html: `<div style="text-align:center;padding:10px 0;">
        <div style="font-size:3rem;margin-bottom:10px;color:#f44336;">⚠️</div>
        <p>Supprimer définitivement <strong>${UserUtils.getFullName(user)}</strong> ?</p>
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
      buttonsStyling: false,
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
          const response = await firstValueFrom(
            this.userService.forceDeleteUser(user.id).pipe(
              takeUntil(this.destroy$),
              catchError(error => {
                console.error('Erreur:', error);
                Swal.showValidationMessage(`Erreur: ${error.message || 'Impossible de supprimer'}`);
                return of(null);
              })
            )
          );
          return response;
        } catch (error) {
          Swal.showValidationMessage('Erreur lors de la suppression définitive');
          return null;
        }
      }
    });

    if (result.isConfirmed && result.value) {
      this.showNotificationSwal('Suppression définitive', `${UserUtils.getFullName(user)} a été supprimé définitivement`, 'error');
      this.loadUsersBasedOnMode();
    }
  }

  private async viewUserLogs(user: User): Promise<void> {
    this.isLoading = true;
    
    try {
      const details = await firstValueFrom(
        this.userService.getAnonymizedUserDetails(user.id).pipe(
          takeUntil(this.destroy$),
          catchError(error => {
            console.error('Erreur logs:', error);
            this.handleError(error, 'récupération des logs');
            return of(null);
          })
        )
      );

      this.isLoading = false;

      if (!details) return;

      const logsHtml = details.data.logs.length > 0
        ? details.data.logs.map(log => `
            <div style="padding:8px;border-left:3px solid #2196f3;margin:8px 0;background:#f5f5f5;">
              <strong>${log.action}</strong><br>
              <small>${log.description || 'Aucune description'}</small><br>
              <small style="color:#666;">${new Date(log.created_at).toLocaleString('fr-FR')}</small>
            </div>
          `).join('')
        : '<p style="text-align:center;color:#999;">Aucun log disponible</p>';

      await Swal.fire({
        title: `Logs de ${UserUtils.getFullName(user)}`,
        html: `
          <div style="max-height:400px;overflow-y:auto;text-align:left;">
            <div style="background:#e3f2fd;padding:12px;border-radius:8px;margin-bottom:16px;">
              <p><strong>Total transactions:</strong> ${details.data.statistics.total_transactions}</p>
              <p><strong>Montant total:</strong> ${details.data.statistics.total_amount} FCFA</p>
              <p><strong>Total cartes:</strong> ${details.data.statistics.total_cards}</p>
            </div>
            <h4>Historique des actions</h4>
            ${logsHtml}
          </div>
        `,
        width: '700px',
        confirmButtonText: 'Fermer',
        buttonsStyling: false,
        customClass: {
          popup: 'fajma-swal-popup',
          confirmButton: 'fajma-btn-primary fajma-swal-confirm'
        }
      });
    } catch (error) {
      this.isLoading = false;
      this.handleError(error, 'récupération des logs');
    }
  }

  private async changeUserRoleAdvanced(user: User): Promise<void> {
    const roles = [
      { value: 'patient', label: '👤 Patient', color: '#4caf50' },
      { value: 'medecin', label: '👨‍⚕️ Médecin', color: '#2196f3' },
      { value: 'prestataire', label: '🏥 Prestataire', color: '#ff9800' },
      { value: 'admin', label: '👑 Administrateur', color: '#f44336' }
    ];

    const roleOptions = roles
      .filter(role => role.value !== user.role)
      .map(role => `
        <div style="margin: 8px 0; padding: 12px; border-radius: 8px; border: 2px solid #e0e0e0; cursor: pointer; transition: all 0.2s ease;"
             onmouseover="this.style.borderColor='${role.color}'; this.style.backgroundColor='${role.color}15';"
             onmouseout="this.style.borderColor='#e0e0e0'; this.style.backgroundColor='transparent';"
             onclick="document.getElementById('newRole').value='${role.value}'; document.querySelectorAll('.role-option').forEach(el => el.style.backgroundColor='transparent'); this.style.backgroundColor='${role.color}20';"
             class="role-option">
          <span style="font-size: 1.1rem; color: ${role.color};">${role.label}</span>
        </div>
      `).join('');

    const result = await Swal.fire({
      title: 'Changer le rôle',
      html: `
        <div style="text-align: center; padding: 20px;">
          <div style="font-size: 4rem; color: #9c27b0; margin-bottom: 16px;">👑</div>
          <p style="font-size: 1.1rem; color: #424242; margin-bottom: 8px;">
            Changer le rôle de
          </p>
          <p style="font-weight: 600; color: #2c3e50; font-size: 1.2rem; margin-bottom: 16px;">
            ${UserUtils.getFullName(user)}
          </p>
          <p style="font-size: 0.9rem; color: #666; margin-bottom: 16px;">
            Rôle actuel: <strong>${UserUtils.getRoleLabel(user.role)}</strong>
          </p>
          <div style="text-align: left;">
            <p style="font-weight: 600; margin-bottom: 12px; color: #424242;">Nouveau rôle :</p>
            ${roleOptions}
          </div>
          <input type="hidden" id="newRole" value="">
        </div>
      `,
      showCancelButton: true,
      confirmButtonText: '👑 Changer',
      cancelButtonText: 'Annuler',
      buttonsStyling: false,
      customClass: {
        popup: 'fajma-swal-popup',
        title: 'fajma-swal-title',
        confirmButton: 'fajma-btn-primary fajma-swal-confirm',
        cancelButton: 'fajma-btn-primary fajma-swal-cancel'
      },
      showLoaderOnConfirm: true,
      allowOutsideClick: () => !Swal.isLoading(),
      preConfirm: async () => {
        const newRole = (document.getElementById('newRole') as HTMLInputElement)?.value;
        if (!newRole) {
          Swal.showValidationMessage('Veuillez sélectionner un nouveau rôle');
          return false;
        }

        try {
          const roleData: ChangeRoleRequest = { role: newRole as any };
          const updatedUser = await firstValueFrom(
            this.userService.changeUserRole(user.id, roleData).pipe(
              takeUntil(this.destroy$),
              catchError(error => {
                console.error('Erreur:', error);
                Swal.showValidationMessage(`Erreur: ${error.error?.message || error.message || 'Impossible de changer le rôle'}`);
                return of(null);
              })
            )
          );
          return updatedUser;
        } catch (error) {
          Swal.showValidationMessage('Erreur lors du changement de rôle');
          return null;
        }
      }
    });

    if (result.isConfirmed && result.value) {
      const updatedUser = result.value;
      this.loadUsersBasedOnMode();
      this.showNotificationSwal(
        'Rôle modifié',
        `Le rôle de ${UserUtils.getFullName(updatedUser)} a été modifié en ${UserUtils.getRoleLabel(updatedUser.role)}`,
        'success'
      );
    }
  }

  private async resetUserPasswordAdvanced(user: User): Promise<void> {
    const result = await Swal.fire({
      title: 'Réinitialiser le mot de passe',
      html: `
        <div style="text-align: center; padding: 20px;">
          <div style="font-size: 4rem; color: #2196F3; margin-bottom: 16px;">🔑</div>
          <p style="font-size: 1.1rem; color: #424242; margin-bottom: 8px;">
            Réinitialiser le mot de passe de
          </p>
          <p style="font-weight: 600; color: #2c3e50; font-size: 1.2rem; margin-bottom: 16px;">
            ${UserUtils.getFullName(user)} ?
          </p>
          <div style="background: #e3f2fd; padding: 12px; border-radius: 8px; margin-top: 16px;">
            <p style="font-size: 0.9rem; color: #1565c0; margin: 0;">
              💡 Vous devrez définir un nouveau mot de passe
            </p>
          </div>
          <div style="margin-top: 20px;">
            <input type="password" id="newPassword" class="swal2-input" placeholder="Nouveau mot de passe" style="width: 80%;">
            <input type="password" id="confirmPassword" class="swal2-input" placeholder="Confirmer mot de passe" style="width: 80%;">
          </div>
        </div>
      `,
      showCancelButton: true,
      confirmButtonText: '🔑 Réinitialiser',
      cancelButtonText: 'Annuler',
      buttonsStyling: false,
      customClass: {
        popup: 'fajma-swal-popup',
        title: 'fajma-swal-title',
        confirmButton: 'fajma-btn-primary fajma-swal-confirm',
        cancelButton: 'fajma-btn-primary fajma-swal-cancel'
      },
      showLoaderOnConfirm: true,
      allowOutsideClick: () => !Swal.isLoading(),
      preConfirm: async () => {
        const password = (document.getElementById('newPassword') as HTMLInputElement)?.value;
        const confirm = (document.getElementById('confirmPassword') as HTMLInputElement)?.value;

        if (!password || !confirm) {
          Swal.showValidationMessage('Veuillez remplir tous les champs');
          return false;
        }

        if (password.length < 8) {
          Swal.showValidationMessage('Le mot de passe doit contenir au moins 8 caractères');
          return false;
        }

        if (password !== confirm) {
          Swal.showValidationMessage('Les mots de passe ne correspondent pas');
          return false;
        }

        try {
          const passwordData: ResetPasswordRequest = { password, password_confirmation: confirm };
          const response = await firstValueFrom(
            this.userService.resetUserPassword(user.id, passwordData).pipe(
              takeUntil(this.destroy$),
              catchError(error => {
                console.error('Erreur:', error);
                Swal.showValidationMessage(`Erreur: ${error.error?.message || error.message || 'Impossible de réinitialiser le mot de passe'}`);
                return of(null);
              })
            )
          );
          return response;
        } catch (error) {
          Swal.showValidationMessage('Erreur lors de la réinitialisation du mot de passe');
          return null;
        }
      }
    });

    if (result.isConfirmed && result.value) {
      const response = result.value;
      let message = `Le mot de passe de ${UserUtils.getFullName(user)} a été réinitialisé`;
      if (response.verification_code) {
        message += `\nCode de vérification: ${response.verification_code}`;
      }
      this.showNotificationSwal('Mot de passe réinitialisé', message, 'success');
    }
  }

  // ===== ACTIONS EN LOT =====
  bulkActivate(): void {
    if (this.selectedUsers.length === 0) return this.showNoSelectionWarning();
    const inactiveUsers = this.selectedUsers.filter(u => !u.is_active);
    if (inactiveUsers.length === 0) {
      this.showNotificationSwal('Information', 'Tous les utilisateurs sélectionnés sont déjà actifs', 'info');
      return;
    }
    this.executeBulkOperation('activate', inactiveUsers, 'Activation en cours...');
  }

  bulkSuspend(): void {
    if (this.selectedUsers.length === 0) return this.showNoSelectionWarning();
    const activeUsers = this.selectedUsers.filter(u => u.is_active);
    if (activeUsers.length === 0) {
      this.showNotificationSwal('Information', 'Tous les utilisateurs sélectionnés sont déjà suspendus', 'info');
      return;
    }
    this.executeBulkOperation('suspend', activeUsers, 'Suspension en cours...');
  }

  bulkDelete(): void {
    if (this.selectedUsers.length === 0) return this.showNoSelectionWarning();
    this.executeBulkOperation('delete', this.selectedUsers, 'Archivage en cours...');
  }

  async bulkRestore(): Promise<void> {
    if (this.mode !== 'archived') {
      this.showNotificationSwal('Action non disponible', 'Restauration uniquement pour les archives', 'warning');
      return;
    }
    if (this.selectedUsers.length === 0) {
      this.showNoSelectionWarning();
      return;
    }

    const result = await Swal.fire({
      title: 'Restaurer les utilisateurs',
      html: `<div style="text-align:center;padding:10px 0;">
        <div style="font-size:3rem;margin-bottom:10px;">♻️</div>
        <p>Restaurer <strong>${this.selectedUsers.length}</strong> utilisateur(s) ?</p>
        <div style="background:#e8f5e9;padding:10px;border-radius:8px;margin-top:10px;">
          <small>Ils redeviendront actifs.</small>
        </div></div>`,
      confirmButtonText: 'Restaurer',
      cancelButtonText: 'Annuler',
      showCancelButton: true,
      focusCancel: false,
      icon: 'question',
      buttonsStyling: false,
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
          const restoreRequests = this.selectedUsers.map(u => this.userService.restoreUser(u.id));
          const results = await firstValueFrom(
            forkJoin(restoreRequests).pipe(
              takeUntil(this.destroy$),
              catchError(error => {
                console.error('Erreur:', error);
                Swal.showValidationMessage(`Erreur: ${error.message || 'Impossible de restaurer'}`);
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
      const idsToRemove = this.selectedUsers.map(u => u.id);
      this.allUsers = this.allUsers.filter(u => !idsToRemove.includes(u.id));
      this.filteredUsers = [...this.allUsers];
      this.selectedUsers = [];
      this.showNotificationSwal('Restaurés', `${idsToRemove.length} utilisateur(s) restauré(s)`, 'success');
    }
  }

  async bulkForceDelete(): Promise<void> {
    if (this.mode !== 'archived') {
      this.showNotificationSwal('Action non disponible', 'Suppression définitive uniquement pour les archives', 'warning');
      return;
    }
    if (this.selectedUsers.length === 0) {
      this.showNoSelectionWarning();
      return;
    }

    const result = await Swal.fire({
      title: 'Suppression définitive',
      html: `<div style="text-align:center;padding:10px 0;">
        <div style="font-size:3rem;margin-bottom:10px;color:#f44336;">⚠️</div>
        <p>Supprimer définitivement <strong>${this.selectedUsers.length}</strong> utilisateur(s) ?</p>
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
      buttonsStyling: false,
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
          const deleteRequests = this.selectedUsers.map(u => this.userService.forceDeleteUser(u.id));
          const results = await firstValueFrom(
            forkJoin(deleteRequests).pipe(
              takeUntil(this.destroy$),
              catchError(error => {
                console.error('Erreur:', error);
                Swal.showValidationMessage(`Erreur: ${error.message || 'Impossible de supprimer'}`);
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
      const idsToRemove = this.selectedUsers.map(u => u.id);
      this.allUsers = this.allUsers.filter(u => !idsToRemove.includes(u.id));
      this.filteredUsers = [...this.allUsers];
      this.selectedUsers = [];
      this.showNotificationSwal('Suppression définitive', `${idsToRemove.length} utilisateur(s) supprimé(s)`, 'error');
    }
  }

  private async executeBulkOperation(
    operation: 'activate' | 'suspend' | 'delete',
    users: User[],
    loadingMessage: string
  ): Promise<void> {
    const labels = {
      activate: { action: 'Activer', emoji: '✅', color: '#4CAF50' },
      suspend: { action: 'Suspendre', emoji: '🚫', color: '#ff9800' },
      delete: { action: 'Archiver', emoji: '📦', color: '#f44336' }
    };

    const label = labels[operation];

    const result = await Swal.fire({
      title: `${label.action} les utilisateurs`,
      html: `<div style="text-align:center;padding:10px 0;">
        <div style="font-size:3rem;margin-bottom:10px;color:${label.color};">${label.emoji}</div>
        <p>${label.action} <strong>${users.length}</strong> utilisateur(s) ?</p>
      </div>`,
      confirmButtonText: `${label.emoji} ${label.action}`,
      cancelButtonText: 'Annuler',
      showCancelButton: true,
      focusCancel: operation === 'delete',
      icon: 'warning',
      buttonsStyling: false,
      customClass: {
        popup: 'fajma-swal-popup',
        title: 'fajma-swal-title',
        confirmButton: operation === 'delete' ? 'fajma-btn-accent fajma-swal-confirm' : 'fajma-btn-primary fajma-swal-confirm',
        cancelButton: 'fajma-btn-primary fajma-swal-cancel'
      },
      showLoaderOnConfirm: true,
      allowOutsideClick: () => !Swal.isLoading(),
      preConfirm: async () => {
        try {
          const ops = users.map(user => {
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

          const results = await firstValueFrom(
            forkJoin(ops).pipe(
              takeUntil(this.destroy$),
              catchError(error => {
                console.error('Erreur:', error);
                Swal.showValidationMessage(`Erreur: ${error.message || 'Impossible de terminer l\'opération'}`);
                return of(null);
              })
            )
          );

          return results;
        } catch (error) {
          Swal.showValidationMessage('Erreur lors de l\'opération en lot');
          return null;
        }
      }
    });

    if (result.isConfirmed && result.value) {
      this.selectedUsers = [];
      this.loadUsersBasedOnMode();
      
      const successLabels = {
        activate: 'activé(s)',
        suspend: 'suspendu(s)',
        delete: 'archivé(s)'
      };
      
      this.showNotificationSwal('Succès', `${users.length} utilisateur(s) ${successLabels[operation]}`, 'success');
    }
  }

  // ===== UTILS =====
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
    this.showNotificationSwal('Vue changée', `Affichage en ${this.viewMode === 'table' ? 'tableau' : 'cartes'}`, 'info');
  }

  exportUsers(): void {
    this.exportUsersToCSV();
  }

  searchByRole(role: string): void {
    this.filterForm.patchValue({ role });
    this.updateFilterParams({ role: role === 'Tous' ? undefined : role });
  }

  searchByStatus(status: string): void {
    this.filterForm.patchValue({ status });
    this.updateFilterParams({ is_active: status === 'Tous' ? undefined : status === 'Actif' });
  }

  quickSearch(term: string): void {
    this.searchForm.patchValue({ searchTerm: term });
    this.updateFilterParams({ search: term || undefined });
  }

  // ===== RACCOURCIS CLAVIER =====
  onKeyboardShortcut(event: KeyboardEvent): void {
    if (event.ctrlKey || event.metaKey) {
      switch (event.key) {
        case 'f': case 'F': event.preventDefault(); this.focusSearchField(); break;
        case 'n': case 'N': if (this.canManageUsers && this.mode === 'active') { event.preventDefault(); this.addUser(); } break;
        case 'r': case 'R': event.preventDefault(); this.refreshData(); break;
        case 'e': case 'E': event.preventDefault(); this.exportUsers(); break;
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

  // ===== GESTION DES ERREURS =====
  handleError(error: any, operation: string): void {
    console.error(`Erreur lors de ${operation}:`, error);
    let message = 'Une erreur inattendue s\'est produite';
    if (error?.error?.message) message = error.error.message;
    else if (error?.message) message = error.message;
    else if (typeof error === 'string') message = error;

    Swal.fire({
      title: 'Erreur',
      html: `
        <div style="text-align: center; padding: 20px;">
          <div style="font-size: 4rem; color: #f44336; margin-bottom: 16px;">❌</div>
          <p style="font-size: 1.1rem; color: #424242; margin-bottom: 8px;">
            Erreur lors de ${operation}
          </p>
          <p style="font-size: 0.9rem; color: #666;">
            ${message}
          </p>
        </div>
      `,
      confirmButtonText: 'Fermer',
      buttonsStyling: false,
      customClass: {
        popup: 'fajma-swal-popup',
        confirmButton: 'fajma-btn-primary fajma-swal-confirm'
      }
    });
  }

  // ===== NOTIFICATIONS TOAST =====
  private swalToast = Swal.mixin({
    toast: true,
    position: 'top-end',
    showConfirmButton: false,
    timer: 3000,
    timerProgressBar: true,
    customClass: { popup: 'fajma-swal-popup' }
  });

  private showNotificationSwal(
    title: string,
    message: string,
    type: 'success' | 'error' | 'warning' | 'info'
  ): void {
    const icons = { success: '✅', error: '❌', warning: '⚠️', info: 'ℹ️' };
    const colors = { success: '#4CAF50', error: '#f44336', warning: '#ff9800', info: '#2196f3' };
    
    this.swalToast.fire({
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

  // ===== PERSISTENCE DES FILTRES =====
  private saveFiltersToStorage(): void {
    try {
      if (typeof Storage !== 'undefined') {
        localStorage.setItem('fajma_users_filters', JSON.stringify(this.currentParams));
      }
    } catch (e) {
      console.warn('Impossible de sauvegarder les filtres:', e);
    }
  }

  private loadFiltersFromStorage(): void {
    try {
      if (typeof Storage !== 'undefined') {
        const saved = localStorage.getItem('fajma_users_filters');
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
    } else {
      this.searchForm.patchValue({ searchTerm: '' }, { emitEvent: false });
    }

    const values: any = {
      status: 'Tous',
      role: 'Tous',
      city: 'Toutes',
      dateFrom: '',
      dateTo: ''
    };

    if (this.currentParams.is_active !== undefined) {
      values.status = this.currentParams.is_active ? 'Actif' : 'Inactif';
    }
    if (this.currentParams.role) {
      values.role = this.currentParams.role;
    }

    this.filterForm.patchValue(values, { emitEvent: false });
  }

  // ===== AVERTISSEMENTS =====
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
      showConfirmButton: true,
      confirmButtonText: 'OK',
      buttonsStyling: false,
      customClass: {
        popup: 'fajma-swal-popup',
        confirmButton: 'fajma-btn-primary fajma-swal-confirm'
      }
    });
  }

  // ===== EXPORT CSV =====
  private exportUsersToCSV(): void {
    const headers = ['Nom', 'Prénom', 'Email', 'Téléphone', 'Rôle', 'Statut', 'Date inscription'];
    const csvData = this.filteredUsers.map(u => [
      u.last_name,
      u.first_name,
      u.email,
      u.phone || '',
      UserUtils.getRoleLabel(u.role),
      u.is_active ? 'Actif' : 'Inactif',
      UserUtils.formatShortDate(u.created_at)
    ]);
    const csvContent = [headers, ...csvData]
      .map(row => row.map(field => `"${(field ?? '').toString().replace(/"/g, '""')}"`).join(','))
      .join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    
    const modeLabel = this.mode === 'archived' ? 'archives' 
                    : this.mode === 'inactive' ? 'inactifs' 
                    : this.mode === 'deleted' ? 'supprimes'
                    : 'actifs';
    
    a.download = `utilisateurs_${modeLabel}_fajma_${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    this.showNotificationSwal('Export terminé', 'Le fichier CSV a été téléchargé', 'success');
  }

  // ===== GETTERS =====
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
  
  get activeFiltersCount(): number { 
    return Object.keys(this.currentParams).length; 
  }

  // ===== MÉTHODES SWAL PRIVÉES =====
  private async confirmSwal(opts: {
    title: string;
    html?: string;
    confirmText?: string;
    cancelText?: string;
    icon?: 'warning' | 'question' | 'info' | 'error';
  }): Promise<boolean> {
    const res = await Swal.fire({
      title: opts.title,
      html: opts.html ?? '',
      icon: opts.icon ?? 'question',
      showCancelButton: true,
      confirmButtonText: opts.confirmText ?? 'Confirmer',
      cancelButtonText: opts.cancelText ?? 'Annuler',
      focusCancel: true,
      buttonsStyling: false,
      customClass: {
        popup: 'fajma-swal-popup',
        title: 'fajma-swal-title',
        confirmButton: 'fajma-btn-primary fajma-swal-confirm',
        cancelButton: 'fajma-btn-primary fajma-swal-cancel'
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