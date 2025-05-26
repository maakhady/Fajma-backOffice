// src/app/features/users/components/user-list/user-list.component.ts
import { Component, Input, Output, EventEmitter, ViewChild, AfterViewInit, OnChanges, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatTableModule, MatTableDataSource } from '@angular/material/table';
import { MatPaginatorModule, MatPaginator } from '@angular/material/paginator';
import { MatSortModule, MatSort } from '@angular/material/sort';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatChipsModule } from '@angular/material/chips';
import { MatMenuModule } from '@angular/material/menu';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatDividerModule } from '@angular/material/divider';

import { User, UserUtils } from '../../../../core/models/user';

export type ViewMode = 'table' | 'cards';

export interface UserAction {
  type: 'view' | 'edit' | 'activate' | 'suspend' | 'delete';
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
    MatDividerModule
  ],
  templateUrl: './user-list.component.html',
  styleUrls: ['./user-list.component.css']
})
export class UserListComponent implements AfterViewInit, OnChanges {
  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  // Inputs
  @Input() users: User[] = [];
  @Input() selectedUsers: User[] = [];
  @Input() viewMode: ViewMode = 'table';
  @Input() isLoading = false;

  // Outputs
  @Output() userAction = new EventEmitter<UserAction>();
  @Output() selectionChange = new EventEmitter<User[]>();
  @Output() selectAll = new EventEmitter<void>();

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

  ngAfterViewInit(): void {
    this.dataSource.paginator = this.paginator;
    this.dataSource.sort = this.sort;
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['users']) {
      this.dataSource.data = this.users;
    }
  }

  // Gestion de la sélection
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

  // Actions sur les utilisateurs
  onUserAction(type: UserAction['type'], user: User): void {
    this.userAction.emit({ type, user });
  }

  // Méthodes utilitaires du modèle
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

  // Vérification des états
  get isAllSelected(): boolean {
    return this.selectedUsers.length === this.dataSource.data.length && this.dataSource.data.length > 0;
  }

  get isIndeterminate(): boolean {
    return this.selectedUsers.length > 0 && this.selectedUsers.length < this.dataSource.data.length;
  }

  get hasUsers(): boolean {
    return this.dataSource.data.length > 0;
  }
}