// src/app/features/users/components/user-detail/user-detail.component.ts
import { Component, Inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatDialogModule, MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatCardModule } from '@angular/material/card';
import { MatChipsModule } from '@angular/material/chips';
import { MatDividerModule } from '@angular/material/divider';
import { MatTabsModule } from '@angular/material/tabs';
import { MatListModule } from '@angular/material/list';
import { MatBadgeModule } from '@angular/material/badge';
import { MatTooltipModule } from '@angular/material/tooltip';

import { User, UserUtils } from '../../../../core/models/user';

export interface UserDetailData {
  user: User;
}

@Component({
  selector: 'app-user-detail',
  standalone: true,
  imports: [
    CommonModule,
    MatDialogModule,
    MatButtonModule,
    MatIconModule,
    MatCardModule,
    MatChipsModule,
    MatDividerModule,
    MatTabsModule,
    MatListModule,
    MatBadgeModule,
    MatTooltipModule
  ],
  templateUrl: './user-detail.component.html',
  styleUrls: ['./user-detail.component.css']
})
export class UserDetailComponent implements OnInit {
  user: User;

  // Données simulées pour les onglets supplémentaires
  activityLogs = [
    {
      id: 1,
      action: 'Connexion',
      description: 'Connexion à la plateforme',
      timestamp: new Date(2025, 0, 25, 14, 30),
      ip: '192.168.1.100'
    },
    {
      id: 2,
      action: 'Modification profil',
      description: 'Mise à jour des informations de contact',
      timestamp: new Date(2025, 0, 24, 10, 15),
      ip: '192.168.1.100'
    },
    {
      id: 3,
      action: 'Connexion',
      description: 'Connexion à la plateforme',
      timestamp: new Date(2025, 0, 23, 16, 45),
      ip: '192.168.1.50'
    }
  ];

  permissions = [
    { name: 'Lire les utilisateurs', granted: true },
    { name: 'Modifier les utilisateurs', granted: false },
    { name: 'Supprimer les utilisateurs', granted: false },
    { name: 'Créer des utilisateurs', granted: true },
    { name: 'Exporter les données', granted: true }
  ];

  constructor(
    public dialogRef: MatDialogRef<UserDetailComponent>,
    @Inject(MAT_DIALOG_DATA) public data: UserDetailData
  ) {
    this.user = data.user;
  }

  ngOnInit(): void {
    // Initialisation si nécessaire
  }

  // Méthodes utilitaires du modèle User
  getFullName(): string {
    return UserUtils.getFullName(this.user);
  }

  getStatusColor(): string {
    return UserUtils.getStatusColor(this.user);
  }

  getStatusText(): string {
    return UserUtils.getStatusText(this.user);
  }

  getRoleColor(): string {
    return UserUtils.getRoleColor(this.user.role);
  }

  getRoleLabel(): string {
    return UserUtils.getRoleLabel(this.user.role);
  }

  getLastLoginText(): string {
    return UserUtils.getLastLoginText(this.user);
  }

  formatDate(date: Date | null): string {
    return UserUtils.formatDate(date);
  }

  formatShortDate(date: Date | null): string {
    return UserUtils.formatShortDate(date);
  }

  getUserInitials(): string {
    return UserUtils.getInitials(this.user);
  }

  isUserOnline(): boolean {
    return UserUtils.isOnline(this.user);
  }

  formatPhone(): string {
    return UserUtils.formatPhone(this.user.phone || '');
  }

  calculateAge(): number | null {
    return this.user.date_of_birth ? UserUtils.calculateAge(this.user.date_of_birth) : null;
  }

  // Actions
  onClose(): void {
    this.dialogRef.close();
  }

  onEdit(): void {
    this.dialogRef.close({ action: 'edit', user: this.user });
  }

  onDelete(): void {
    if (confirm('Êtes-vous sûr de vouloir supprimer cet utilisateur ?')) {
      this.dialogRef.close({ action: 'delete', user: this.user });
    }
  }

  onActivate(): void {
    this.dialogRef.close({ action: 'activate', user: this.user });
  }

  onSuspend(): void {
    this.dialogRef.close({ action: 'suspend', user: this.user });
  }

  // Utilitaires pour l'affichage
  getGenderIcon(): string {
    switch (this.user.gender) {
      case 'M': return 'male';
      case 'F': return 'female';
      default: return 'person';
    }
  }

  getGenderText(): string {
    switch (this.user.gender) {
      case 'M': return 'Masculin';
      case 'F': return 'Féminin';
      default: return 'Non spécifié';
    }
  }

  getActionIcon(action: string): string {
    switch (action) {
      case 'Connexion': return 'login';
      case 'Modification profil': return 'edit';
      case 'Déconnexion': return 'logout';
      default: return 'info';
    }
  }

  getActionColor(action: string): string {
    switch (action) {
      case 'Connexion': return 'primary';
      case 'Modification profil': return 'accent';
      case 'Déconnexion': return 'warn';
      default: return 'basic';
    }
  }
}