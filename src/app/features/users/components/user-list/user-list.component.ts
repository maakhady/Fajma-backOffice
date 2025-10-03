// src/app/features/users/components/user-list/user-list.component.ts
import { Component, Input, Output, EventEmitter, ViewChild, AfterViewInit, OnChanges, SimpleChanges, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatTableModule, MatTableDataSource } from '@angular/material/table';
import { MatPaginatorModule, MatPaginator, PageEvent } from '@angular/material/paginator';
import { MatSortModule, MatSort } from '@angular/material/sort';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatChipsModule } from '@angular/material/chips';
import { MatMenuModule } from '@angular/material/menu';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatDividerModule } from '@angular/material/divider';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatSnackBar } from '@angular/material/snack-bar';
import Swal from 'sweetalert2';
import { Subject, takeUntil } from 'rxjs';

import { User, UserUtils } from '../../../../core/models/user';
import { UserService, UserListParams } from '../../services/user.service';

export type ViewMode = 'table' | 'cards';

// ✅ TYPES D'ACTIONS ÉTENDUS
export type UserActionType =
  | 'view'
  | 'edit'
  | 'activate'
  | 'suspend'
  | 'delete'
  | 'restore'        // ✅ AJOUTÉ
  | 'forceDelete'    // ✅ AJOUTÉ
  | 'viewLogs'       // ✅ AJOUTÉ
  | 'resetPassword'
  | 'changeRole';

export interface UserAction {
  type: UserActionType;
  user: User;
}

@Component({
  selector: 'app-user-list',
  standalone: true,
  imports: [
    CommonModule,
    MatTableModule,
    MatPaginatorModule,
    MatSortModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatChipsModule,
    MatMenuModule,
    MatCheckboxModule,
    MatDividerModule,
    MatProgressBarModule,
    MatTooltipModule
  ],
  templateUrl: './user-list.component.html',
  styleUrls: ['./user-list.component.css']
})
export class UserListComponent implements OnInit, AfterViewInit, OnChanges, OnDestroy {
  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  // Inputs
  @Input() users: User[] = [];
  @Input() selectedUsers: User[] = [];
  @Input() viewMode: ViewMode = 'table';
  @Input() isLoading = false;
  @Input() autoLoad = true;
  @Input() filterParams: UserListParams = {};
  @Input() listContext: 'active' | 'inactive' | 'archived' | 'deleted' = 'active'; // ✅ AJOUTÉ

  // Outputs
  @Output() userAction = new EventEmitter<UserAction>();
  @Output() selectionChange = new EventEmitter<User[]>();
  @Output() selectAll = new EventEmitter<void>();
  @Output() usersLoaded = new EventEmitter<User[]>();
  @Output() loadError = new EventEmitter<string>();
  @Output() addUser = new EventEmitter<void>(); // ✅ AJOUTÉ
  @Output() navigationRequest = new EventEmitter<'active' | 'inactive' | 'archived' | 'deleted'>(); // ✅ AJOUTÉ

  // Configuration du tableau
  displayedColumns: string[] = [
    'select',
    'avatar', 
    'name',
    'email',
    'phone',
    'role',
    'status',
    'actions'
  ];

  // Source de données
  dataSource = new MatTableDataSource<User>();
  
  // Pagination côté serveur
  totalUsers = 0;
  currentPage = 1;
  pageSize = 20;

  // Sujet pour la destruction du composant
  private destroy$ = new Subject<void>();

  // État de chargement interne
  private internalLoading = false;

  constructor(
    private userService: UserService,
    private snackBar: MatSnackBar
  ) {}

  ngOnInit(): void {
    if (this.autoLoad && this.users.length === 0) {
      this.loadUsers();
    }

    this.userService.users$
      .pipe(takeUntil(this.destroy$))
      .subscribe(users => {
        if (users.length > 0 && this.autoLoad) {
          this.dataSource.data = users;
          this.usersLoaded.emit(users);
        }
      });

    this.userService.loading$
      .pipe(takeUntil(this.destroy$))
      .subscribe(loading => {
        this.internalLoading = loading;
      });
  }

  ngAfterViewInit(): void {
    this.dataSource.paginator = this.paginator;
    this.dataSource.sort = this.sort;

    if (this.autoLoad) {
      this.paginator.page
        .pipe(takeUntil(this.destroy$))
        .subscribe((event: PageEvent) => {
          this.currentPage = event.pageIndex + 1;
          this.pageSize = event.pageSize;
          this.loadUsers();
        });
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['users'] && changes['users'].currentValue) {
      this.dataSource.data = this.users;
    }

    if (changes['filterParams'] && this.autoLoad) {
      this.currentPage = 1;
      this.loadUsers();
    }
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  // ========================
  // MÉTHODES DE CHARGEMENT
  // ========================

  loadUsers(): void {
    const params: UserListParams = {
      page: this.currentPage,
      per_page: this.pageSize,
      ...this.filterParams
    };

    this.userService.getUsers(params)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          this.dataSource.data = response.users.data;
          this.totalUsers = response.total;
          
          if (this.paginator) {
            this.paginator.length = this.totalUsers;
            this.paginator.pageIndex = this.currentPage - 1;
            this.paginator.pageSize = this.pageSize;
          }

          this.usersLoaded.emit(response.users.data);
        },
        error: (error) => {
          const errorMessage = error.message || 'Erreur lors du chargement des utilisateurs';
          this.showError(errorMessage);
          this.loadError.emit(errorMessage);
        }
      });
  }

  refreshUsers(): void {
    this.loadUsers();
  }

  // ========================
  // GESTION DE LA SÉLECTION
  // ========================

  toggleSelection(user: User): void {
    const updatedSelection = [...this.selectedUsers];
    const index = updatedSelection.findIndex(u => u.id === user.id);
    
    if (index > -1) {
      updatedSelection.splice(index, 1);
    } else {
      updatedSelection.push(user);
    }
    
    this.selectionChange.emit(updatedSelection);
  }

  isSelected(user: User): boolean {
    return this.selectedUsers.some(u => u.id === user.id);
  }

  onSelectAll(): void {
    this.selectAll.emit();
  }

  // ========================
  // ACTIONS SUR LES UTILISATEURS
  // ========================

  onUserAction(type: UserActionType, user: User): void {
    this.userAction.emit({ type, user });
  }

  // ========================
  // ✅ MÉTHODES ADAPTATIVES SELON CONTEXTE
  // ========================

  getRowClass(user: User): string {
    const classes = ['user-row'];
    
    if (!user.is_active) classes.push('row-inactive');
    if (this.listContext === 'archived') classes.push('row-archived');
    if (this.listContext === 'deleted') classes.push('row-deleted');
    
    return classes.join(' ');
  }

  getUserCardClass(user: User): string {
    const classes = ['fajma-user-card'];
    
    if (!user.is_active) classes.push('inactive');
    if (user.role) classes.push(`role-${user.role}`);
    if (this.listContext === 'archived') classes.push('card-archived');
    if (this.listContext === 'deleted') classes.push('card-deleted');
    
    return classes.join(' ');
  }

  getDateLabel(): string {
    switch(this.listContext) {
      case 'archived': return 'Archivé';
      case 'inactive': return 'Inactif';
      case 'deleted': return 'Supprimé';
      default: return 'Inscrit';
    }
  }

  getLoadingMessage(): string {
    switch(this.listContext) {
      case 'archived': return 'Chargement des utilisateurs archivés...';
      case 'inactive': return 'Chargement des utilisateurs inactifs...';
      case 'deleted': return 'Chargement des utilisateurs supprimés...';
      default: return 'Chargement des utilisateurs...';
    }
  }

  getEmptyIcon(): string {
    switch(this.listContext) {
      case 'archived': return 'archive';
      case 'inactive': return 'pause';
      case 'deleted': return 'delete_forever';
      default: return 'people_outline';
    }
  }

  getEmptyIconClass(): string {
    switch(this.listContext) {
      case 'archived': return 'empty-archived';
      case 'inactive': return 'empty-inactive';
      case 'deleted': return 'empty-deleted';
      default: return 'empty-active';
    }
  }

  getEmptyTitle(): string {
    switch(this.listContext) {
      case 'archived': return 'Aucun utilisateur archivé';
      case 'inactive': return 'Aucun utilisateur inactif';
      case 'deleted': return 'Aucun utilisateur supprimé';
      default: return 'Aucun utilisateur trouvé';
    }
  }

  getEmptyMessage(): string {
    switch(this.listContext) {
      case 'archived': return 'Il n\'y a aucun utilisateur dans les archives.';
      case 'inactive': return 'Tous vos utilisateurs sont actuellement actifs.';
      case 'deleted': return 'Aucun utilisateur n\'a été supprimé définitivement.';
      default: return 'Il n\'y a actuellement aucun utilisateur dans le système.';
    }
  }

  // ========================
  // NAVIGATION
  // ========================

  onAddUser(): void {
    this.addUser.emit();
  }

  navigateToActive(): void {
    this.navigationRequest.emit('active');
  }

  navigateToInactive(): void {
    this.navigationRequest.emit('inactive');
  }

  navigateToArchived(): void {
    this.navigationRequest.emit('archived');
  }

  // ========================
  // MÉTHODES UTILITAIRES
  // ========================

  private updateUserInList(updatedUser: User): void {
    const data = [...this.dataSource.data];
    const index = data.findIndex(u => u.id === updatedUser.id);
    
    if (index !== -1) {
      data[index] = updatedUser;
      this.dataSource.data = data;
    }
  }

  private removeUserFromList(userId: number): void {
    const data = this.dataSource.data.filter(u => u.id !== userId);
    this.dataSource.data = data;
    this.totalUsers--;
    
    if (this.paginator) {
      this.paginator.length = this.totalUsers;
    }
  }

  private showSuccess(message: string): void {
    this.snackBar.open(message, 'Fermer', {
      duration: 5000,
      panelClass: ['success-snackbar']
    });
  }

  private showError(message: string): void {
    this.snackBar.open(message, 'Fermer', {
      duration: 8000,
      panelClass: ['error-snackbar']
    });
  }

  // ========================
  // MÉTHODES D'AFFICHAGE
  // ========================

  getFullName(user: User): string {
    return UserUtils.getFullName(user);
  }

  getStatusColor(user: User): string {
    return UserUtils.getStatusColor(user);
  }

  getStatusText(user: User): string {
    return UserUtils.getStatusText(user);
  }

  getRoleColor(role: string): string {
    return UserUtils.getRoleColor(role);
  }

  getLastLoginText(user: User): string {
    return UserUtils.getLastLoginText(user);
  }

  getUserInitials(user: User): string {
    return UserUtils.getInitials(user);
  }

  getRoleIcon(role: string): string {
    const icons: { [key: string]: string } = {
      'admin': 'admin_panel_settings',
      'medecin': 'medical_services',
      'patient': 'person',
      'prestataire': 'business'
    };
    return icons[role] || 'person';
  }

  formatShortDate(date: Date | string | null): string {
    if (!date) return 'N/A';
    const d = new Date(date);
    return d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' });
  }

  formatDate(date: Date | string | null): string {
    if (!date) return 'N/A';
    const d = new Date(date);
    return d.toLocaleDateString('fr-FR');
  }

  formatPhone(user: User): string {
    return UserUtils.formatPhone(user.phone || '');
  }

  // ========================
  // GETTERS POUR L'ÉTAT
  // ========================

  get isAllSelected(): boolean {
    return this.selectedUsers.length === this.dataSource.data.length && this.dataSource.data.length > 0;
  }

  get isIndeterminate(): boolean {
    return this.selectedUsers.length > 0 && this.selectedUsers.length < this.dataSource.data.length;
  }

  get hasUsers(): boolean {
    return this.dataSource.data.length > 0;
  }

  get isLoadingState(): boolean {
    return this.isLoading || this.internalLoading;
  }

  trackByUserId(index: number, user: User): number {
    return user.id;
  }
}