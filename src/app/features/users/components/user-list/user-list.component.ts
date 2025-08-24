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
import { MatSnackBar } from '@angular/material/snack-bar';
import Swal from 'sweetalert2';
import { Subject, takeUntil } from 'rxjs';

import { User, UserUtils } from '../../../../core/models/user';
import { UserService, UserListParams } from '../../services/user.service';

export type ViewMode = 'table' | 'cards';

export interface UserAction {
  type: 'view' | 'edit' | 'activate' | 'suspend' | 'delete' | 'resetPassword' | 'changeRole';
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
    MatProgressBarModule
  ],
  templateUrl: './user-list.component.html',
  styleUrls: ['./user-list.component.css']
})
export class UserListComponent implements OnInit, AfterViewInit, OnChanges, OnDestroy {
  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  // Inputs - Maintenant optionnels car on peut charger via le service
  @Input() users: User[] = [];
  @Input() selectedUsers: User[] = [];
  @Input() viewMode: ViewMode = 'table';
  @Input() isLoading = false;
  @Input() autoLoad = true; // Nouveau : charge automatiquement les données
  @Input() filterParams: UserListParams = {}; // Nouveau : paramètres de filtrage

  // Outputs
  @Output() userAction = new EventEmitter<UserAction>();
  @Output() selectionChange = new EventEmitter<User[]>();
  @Output() selectAll = new EventEmitter<void>();
  @Output() usersLoaded = new EventEmitter<User[]>(); // Nouveau : notifie quand les données sont chargées
  @Output() loadError = new EventEmitter<string>(); // Nouveau : notifie les erreurs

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
    // Charger automatiquement les utilisateurs si autoLoad est activé
    if (this.autoLoad && this.users.length === 0) {
      this.loadUsers();
    }

    // S'abonner aux changements du service (optionnel)
    this.userService.users$
      .pipe(takeUntil(this.destroy$))
      .subscribe(users => {
        if (users.length > 0 && this.autoLoad) {
          this.dataSource.data = users;
          this.usersLoaded.emit(users);
        }
      });

    // S'abonner à l'état de chargement du service
    this.userService.loading$
      .pipe(takeUntil(this.destroy$))
      .subscribe(loading => {
        this.internalLoading = loading;
      });
  }

  ngAfterViewInit(): void {
    this.dataSource.paginator = this.paginator;
    this.dataSource.sort = this.sort;

    // Configuration de la pagination côté serveur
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
      this.currentPage = 1; // Reset à la première page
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

  /**
   * Charger les utilisateurs depuis le service
   */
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
          
          // Mettre à jour le paginator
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

  /**
   * Rafraîchir la liste
   */
  refreshUsers(): void {
    this.loadUsers();
  }

  /**
   * Rechercher des utilisateurs
   */
  searchUsers(searchTerm: string): void {
    this.filterParams = { ...this.filterParams, search: searchTerm };
    this.currentPage = 1;
    this.loadUsers();
  }

  /**
   * Filtrer par rôle
   */
  filterByRole(role: string): void {
    this.filterParams = { ...this.filterParams, role: role === 'tous' ? undefined : role };
    this.currentPage = 1;
    this.loadUsers();
  }

  /**
   * Filtrer par statut
   */
  filterByStatus(isActive: boolean | undefined): void {
    this.filterParams = { ...this.filterParams, is_active: isActive };
    this.currentPage = 1;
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
    if (this.isAllSelected) {
      // Désélectionner tous
      this.selectionChange.emit([]);
    } else {
      // Sélectionner tous les utilisateurs visibles
      this.selectionChange.emit([...this.dataSource.data]);
    }
  }

  // ========================
  // ACTIONS SUR LES UTILISATEURS
  // ========================

  onUserAction(type: UserAction['type'], user: User): void {
    // Actions qui peuvent être gérées directement par le composant
    switch (type) {
      case 'activate':
      case 'suspend':
        this.toggleUserStatus(user);
        break;
      case 'delete':
        this.confirmDeleteUser(user);
        break;
      default:
        // Émettre l'action pour les autres cas (view, edit, etc.)
        this.userAction.emit({ type, user });
    }
  }

  /**
   * Activer/Désactiver un utilisateur avec SweetAlert
   */
  private toggleUserStatus(user: User): void {
    const action = user.is_active ? 'désactiver' : 'activer';
    const actionCapitalized = user.is_active ? 'Désactiver' : 'Activer';
    const emoji = user.is_active ? '🚫' : '✅';
    
    Swal.fire({
      title: `${actionCapitalized} l'utilisateur`,
      html: `
        <div style="text-align: center; padding: 20px;">
          <div style="font-size: 4rem; margin-bottom: 16px;">${emoji}</div>
          <p style="font-size: 1.1rem; color: #424242; margin-bottom: 8px;">
            Voulez-vous ${action} l'utilisateur
          </p>
          <p style="font-weight: 600; color: #2c3e50; font-size: 1.2rem;">
            ${UserUtils.getFullName(user)} ?
          </p>
        </div>
      `,
      icon: undefined,
      showCancelButton: true,
      confirmButtonText: `${emoji} ${actionCapitalized}`,
      cancelButtonText: 'Annuler',
      buttonsStyling: false,
      customClass: {
        popup: 'fajma-swal-popup',
        title: 'fajma-swal-title',
        confirmButton: user.is_active ? 'fajma-btn-accent fajma-swal-confirm' : 'fajma-btn-primary fajma-swal-confirm',
        cancelButton: 'fajma-btn-primary fajma-swal-cancel'
      }
    }).then((result) => {
      if (result.isConfirmed) {
        this.executeToggleUserStatus(user, action);
      }
    });
  }

  /**
   * Exécuter le changement de statut avec feedback
   */
  private executeToggleUserStatus(user: User, action: string): void {
    this.userService.toggleUserStatus(user.id)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (updatedUser) => {
          this.updateUserInList(updatedUser);
          
          const successEmoji = updatedUser.is_active ? '✅' : '🚫';
          const statusText = updatedUser.is_active ? 'activé' : 'désactivé';
          
          Swal.fire({
            title: 'Succès !',
            html: `
              <div style="text-align: center; padding: 20px;">
                <div style="font-size: 4rem; color: #4CAF50; margin-bottom: 16px;">
                  ${successEmoji}
                </div>
                <p style="font-size: 1.1rem; color: #424242;">
                  L'utilisateur <strong>${UserUtils.getFullName(updatedUser)}</strong> a été ${statusText} avec succès.
                </p>
              </div>
            `,
            icon: undefined,
            confirmButtonText: 'OK',
            customClass: {
              popup: 'fajma-swal-success',
              confirmButton: 'fajma-btn-primary fajma-swal-confirm'
            },
            timer: 2500,
            timerProgressBar: true
          });
        },
        error: (error) => {
          Swal.fire({
            title: 'Erreur !',
            html: `
              <div style="text-align: center; padding: 20px;">
                <div style="font-size: 4rem; color: #f44336; margin-bottom: 16px;">
                  ❌
                </div>
                <p style="font-size: 1.1rem; color: #424242; margin-bottom: 8px;">
                  Erreur lors de la ${action}tion
                </p>
                <p style="font-size: 0.9rem; color: #666;">
                  ${error.message}
                </p>
              </div>
            `,
            icon: undefined,
            confirmButtonText: 'Fermer',
            customClass: {
              popup: 'fajma-swal-popup',
              confirmButton: 'fajma-btn-primary fajma-swal-confirm'
            }
          });
        }
      });
  }

  /**
   * Confirmer et supprimer un utilisateur avec SweetAlert
   */
  private confirmDeleteUser(user: User): void {
    Swal.fire({
      title: 'Confirmer la suppression',
      html: `
        <div style="text-align: center; padding: 20px;">
          <div style="font-size: 4rem; color: #f44336; margin-bottom: 16px;">
            🗑️
          </div>
          <p style="font-size: 1.1rem; color: #424242; margin-bottom: 8px;">
            Êtes-vous sûr de vouloir supprimer l'utilisateur
          </p>
          <p style="font-weight: 600; color: #2c3e50; font-size: 1.2rem;">
            ${UserUtils.getFullName(user)} ?
          </p>
          <p style="font-size: 0.9rem; color: #666; margin-top: 16px;">
            Cette action est irréversible.
          </p>
        </div>
      `,
      icon: undefined, // On utilise notre emoji personnalisé
      showCancelButton: true,
      confirmButtonText: '🗑️ Supprimer',
      cancelButtonText: 'Annuler',
      buttonsStyling: false,
      customClass: {
        popup: 'fajma-swal-popup',
        title: 'fajma-swal-title',
        confirmButton: 'fajma-btn-accent fajma-swal-confirm',
        cancelButton: 'fajma-btn-primary fajma-swal-cancel'
      },
      focusCancel: true
    }).then((result) => {
      if (result.isConfirmed) {
        this.deleteUser(user);
      }
    });
  }

  /**
   * Supprimer un utilisateur avec SweetAlert pour le feedback
   */
  private deleteUser(user: User): void {
    // Afficher un loader pendant la suppression
    Swal.fire({
      title: 'Suppression en cours...',
      html: `
        <div style="text-align: center; padding: 20px;">
          <div style="font-size: 3rem; margin-bottom: 16px;">⏳</div>
          <p>Suppression de ${UserUtils.getFullName(user)}</p>
        </div>
      `,
      allowOutsideClick: false,
      showConfirmButton: false,
      customClass: {
        popup: 'fajma-swal-loading'
      }
    });

    this.userService.deleteUser(user.id)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: () => {
          this.removeUserFromList(user.id);
          
          // Afficher le succès
          Swal.fire({
            title: 'Supprimé !',
            html: `
              <div style="text-align: center; padding: 20px;">
                <div style="font-size: 4rem; color: #4CAF50; margin-bottom: 16px;">
                  ✅
                </div>
                <p style="font-size: 1.1rem; color: #424242;">
                  L'utilisateur <strong>${UserUtils.getFullName(user)}</strong> a été supprimé avec succès.
                </p>
              </div>
            `,
            icon: undefined,
            confirmButtonText: 'OK',
            customClass: {
              popup: 'fajma-swal-success',
              confirmButton: 'fajma-btn-primary fajma-swal-confirm'
            },
            timer: 3000,
            timerProgressBar: true
          });
        },
        error: (error) => {
          // Afficher l'erreur
          Swal.fire({
            title: 'Erreur !',
            html: `
              <div style="text-align: center; padding: 20px;">
                <div style="font-size: 4rem; color: #f44336; margin-bottom: 16px;">
                  ❌
                </div>
                <p style="font-size: 1.1rem; color: #424242; margin-bottom: 8px;">
                  Erreur lors de la suppression
                </p>
                <p style="font-size: 0.9rem; color: #666;">
                  ${error.message}
                </p>
              </div>
            `,
            icon: undefined,
            confirmButtonText: 'Fermer',
            customClass: {
              popup: 'fajma-swal-popup',
              confirmButton: 'fajma-btn-primary fajma-swal-confirm'
            }
          });
        }
      });
  }

  /**
   * Réinitialiser le mot de passe d'un utilisateur avec SweetAlert
   */
  resetUserPassword(user: User): void {
    Swal.fire({
      title: 'Réinitialiser le mot de passe',
      html: `
        <div style="text-align: center; padding: 20px;">
          <div style="font-size: 4rem; color: #2196F3; margin-bottom: 16px;">
            🔑
          </div>
          <p style="font-size: 1.1rem; color: #424242; margin-bottom: 8px;">
            Voulez-vous réinitialiser le mot de passe de
          </p>
          <p style="font-weight: 600; color: #2c3e50; font-size: 1.2rem; margin-bottom: 16px;">
            ${UserUtils.getFullName(user)} ?
          </p>
          <div style="background: #e3f2fd; padding: 12px; border-radius: 8px; margin-top: 16px;">
            <p style="font-size: 0.9rem; color: #1565c0; margin: 0;">
              💡 Un nouveau mot de passe temporaire sera généré et envoyé par email
            </p>
          </div>
        </div>
      `,
      icon: undefined,
      showCancelButton: true,
      confirmButtonText: '🔑 Réinitialiser',
      cancelButtonText: 'Annuler',
      buttonsStyling: false,
      customClass: {
        popup: 'fajma-swal-popup',
        title: 'fajma-swal-title',
        confirmButton: 'fajma-btn-primary fajma-swal-confirm',
        cancelButton: 'fajma-btn-primary fajma-swal-cancel'
      }
    }).then((result) => {
      if (result.isConfirmed) {
        // Pour l'instant, on émet juste l'événement vers le parent
        // car la réinitialisation nécessite un formulaire pour le nouveau mot de passe
        this.userAction.emit({ type: 'resetPassword', user });
        
        // Afficher une notification temporaire
        Swal.fire({
          title: 'Fonctionnalité en développement',
          html: `
            <div style="text-align: center; padding: 20px;">
              <div style="font-size: 4rem; color: #ff9800; margin-bottom: 16px;">
                🚧
              </div>
              <p style="font-size: 1.1rem; color: #424242;">
                La réinitialisation de mot de passe sera bientôt disponible
              </p>
            </div>
          `,
          icon: undefined,
          confirmButtonText: 'OK',
          customClass: {
            popup: 'fajma-swal-popup',
            confirmButton: 'fajma-btn-primary fajma-swal-confirm'
          },
          timer: 3000
        });
      }
    });
  }

  /**
   * Changer le rôle d'un utilisateur avec SweetAlert
   */
  changeUserRole(user: User): void {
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

    Swal.fire({
      title: 'Changer le rôle',
      html: `
        <div style="text-align: center; padding: 20px;">
          <div style="font-size: 4rem; color: #9c27b0; margin-bottom: 16px;">
            👑
          </div>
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
      icon: undefined,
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
      preConfirm: () => {
        const newRole = (document.getElementById('newRole') as HTMLInputElement)?.value;
        if (!newRole) {
          Swal.showValidationMessage('Veuillez sélectionner un nouveau rôle');
          return false;
        }
        return newRole;
      }
    }).then((result) => {
      if (result.isConfirmed) {
        // Pour l'instant, on émet juste l'événement vers le parent
        this.userAction.emit({ type: 'changeRole', user });
        
        // Afficher une notification temporaire
        Swal.fire({
          title: 'Fonctionnalité en développement',
          html: `
            <div style="text-align: center; padding: 20px;">
              <div style="font-size: 4rem; color: #ff9800; margin-bottom: 16px;">
                🚧
              </div>
              <p style="font-size: 1.1rem; color: #424242;">
                Le changement de rôle sera bientôt disponible
              </p>
            </div>
          `,
          icon: undefined,
          confirmButtonText: 'OK',
          customClass: {
            popup: 'fajma-swal-popup',
            confirmButton: 'fajma-btn-primary fajma-swal-confirm'
          },
          timer: 3000
        });
      }
    });
  }

  // ========================
  // MÉTHODES UTILITAIRES
  // ========================

  /**
   * Mettre à jour un utilisateur dans la liste
   */
  private updateUserInList(updatedUser: User): void {
    const data = [...this.dataSource.data];
    const index = data.findIndex(u => u.id === updatedUser.id);
    
    if (index !== -1) {
      data[index] = updatedUser;
      this.dataSource.data = data;
    }
  }

  /**
   * Supprimer un utilisateur de la liste
   */
  private removeUserFromList(userId: number): void {
    const data = this.dataSource.data.filter(u => u.id !== userId);
    this.dataSource.data = data;
    this.totalUsers--;
    
    // Mettre à jour le paginator
    if (this.paginator) {
      this.paginator.length = this.totalUsers;
    }
  }

  /**
   * Afficher un message de succès
   */
  private showSuccess(message: string): void {
    this.snackBar.open(message, 'Fermer', {
      duration: 5000,
      panelClass: ['success-snackbar']
    });
  }

  /**
   * Afficher un message d'erreur
   */
  private showError(message: string): void {
    this.snackBar.open(message, 'Fermer', {
      duration: 8000,
      panelClass: ['error-snackbar']
    });
  }

  // ========================
  // MÉTHODES UTILITAIRES DU MODÈLE (inchangées)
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

  formatDate(date: Date | null): string {
    return UserUtils.formatDate(date);
  }

  getUserInitials(user: User): string {
    return UserUtils.getInitials(user);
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

  /**
   * TrackBy function pour optimiser le rendu des listes
   */
  trackByUserId(index: number, user: User): number {
    return user.id;
  }
}

