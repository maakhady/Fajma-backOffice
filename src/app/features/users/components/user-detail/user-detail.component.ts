// src/app/features/users/components/user-detail/user-detail.component.ts - VERSION FAJMA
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
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';

import { User, UserUtils } from '../../../../core/models/user';

export interface UserDetailData {
  user: User;
}

export interface ActivityLog {
  id: number;
  action: string;
  description: string;
  timestamp: Date;
  ip: string;
  userAgent?: string;
  location?: string;
}

export interface Permission {
  name: string;
  granted: boolean;
  description?: string;
  category?: string;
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
    MatTooltipModule,
    MatSnackBarModule
  ],
  templateUrl: './user-detail.component.html',
  styleUrls: ['./user-detail.component.css']
})
export class UserDetailComponent implements OnInit {
  user: User;

  // Données simulées pour les onglets supplémentaires avec plus de richesse
  activityLogs: ActivityLog[] = [
    {
      id: 1,
      action: 'Connexion',
      description: 'Connexion réussie à la plateforme Fajma',
      timestamp: new Date(2025, 0, 25, 14, 30),
      ip: '192.168.1.100',
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      location: 'Dakar, Sénégal'
    },
    {
      id: 2,
      action: 'Modification profil',
      description: 'Mise à jour des informations de contact et ajout du numéro de téléphone',
      timestamp: new Date(2025, 0, 24, 10, 15),
      ip: '192.168.1.100',
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 15_0 like Mac OS X)',
      location: 'Thiès, Sénégal'
    },
    {
      id: 3,
      action: 'Connexion',
      description: 'Connexion depuis un nouvel appareil mobile',
      timestamp: new Date(2025, 0, 23, 16, 45),
      ip: '192.168.1.50',
      userAgent: 'Mozilla/5.0 (Android 12; Mobile; rv:68.0)',
      location: 'Saint-Louis, Sénégal'
    },
    {
      id: 4,
      action: 'Changement mot de passe',
      description: 'Modification du mot de passe de sécurité',
      timestamp: new Date(2025, 0, 22, 9, 20),
      ip: '192.168.1.100',
      location: 'Dakar, Sénégal'
    },
    {
      id: 5,
      action: 'Déconnexion',
      description: 'Déconnexion de la session utilisateur',
      timestamp: new Date(2025, 0, 21, 18, 30),
      ip: '192.168.1.100',
      location: 'Dakar, Sénégal'
    }
  ];

  permissions: Permission[] = [
    {
      name: 'Consulter les utilisateurs',
      granted: true,
      description: 'Voir la liste des utilisateurs',
      category: 'Lecture'
    },
    {
      name: 'Modifier les utilisateurs',
      granted: false,
      description: 'Éditer les informations utilisateur',
      category: 'Écriture'
    },
    {
      name: 'Supprimer les utilisateurs',
      granted: false,
      description: 'Supprimer définitivement un utilisateur',
      category: 'Administration'
    },
    {
      name: 'Créer des utilisateurs',
      granted: true,
      description: 'Ajouter de nouveaux utilisateurs',
      category: 'Écriture'
    },
    {
      name: 'Exporter les données',
      granted: true,
      description: 'Télécharger les données en CSV/Excel',
      category: 'Lecture'
    },
    {
      name: 'Gérer les permissions',
      granted: false,
      description: 'Modifier les droits d\'accès',
      category: 'Administration'
    },
    {
      name: 'Accéder aux rapports',
      granted: true,
      description: 'Consulter les rapports et statistiques',
      category: 'Lecture'
    },
    {
      name: 'Gérer les paiements',
      granted: false, // Sera mis à jour dans ngOnInit
      description: 'Traiter les transactions financières',
      category: 'Finance'
    }
  ];

  constructor(
    public dialogRef: MatDialogRef<UserDetailComponent>,
    @Inject(MAT_DIALOG_DATA) public data: UserDetailData,
    private snackBar: MatSnackBar
  ) {
    this.user = data.user;
  }

  ngOnInit(): void {
    // Vérifier que les données sont bien reçues
    if (!this.user) {
      console.error('UserDetailComponent: Aucune donnée utilisateur reçue');
      this.dialogRef.close();
      return;
    }

    // Trier les logs par date décroissante
    this.activityLogs.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());

    // Adapter les permissions selon le rôle (maintenant que this.user est défini)
    this.adaptPermissionsByRole();

    // Log de consultation
    this.logViewAction();
  }

  // ===== MÉTHODES UTILITAIRES DU MODÈLE USER =====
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

  // ===== ACTIONS DE LA MODAL =====
  onClose(): void {
    this.dialogRef.close();
  }

  onEdit(): void {
    this.showNotification('Ouverture du formulaire d\'édition...', 'info');
    this.dialogRef.close({ action: 'edit', user: this.user });
  }

  onDelete(): void {
    const userName = this.getFullName();

    // Dialog de confirmation plus détaillé
    const confirmed = confirm(
      `⚠️ ATTENTION - Suppression définitive\n\n` +
      `Êtes-vous sûr de vouloir supprimer l'utilisateur :\n` +
      `${userName} (${this.user.email}) ?\n\n` +
      `Cette action est irréversible et supprimera :\n` +
      `• Toutes les données personnelles\n` +
      `• L'historique des activités\n` +
      `• Les permissions associées\n\n` +
      `Tapez "SUPPRIMER" pour confirmer.`
    );

    if (confirmed) {
      this.showNotification(`Suppression de ${userName} en cours...`, 'warning');
      this.dialogRef.close({ action: 'delete', user: this.user });
    }
  }

  onActivate(): void {
    const userName = this.getFullName();
    this.showNotification(`Activation de ${userName}...`, 'success');
    this.dialogRef.close({ action: 'activate', user: this.user });
  }

  onSuspend(): void {
    const userName = this.getFullName();
    this.showNotification(`Suspension de ${userName}...`, 'warning');
    this.dialogRef.close({ action: 'suspend', user: this.user });
  }

  // ===== UTILITAIRES POUR L'AFFICHAGE =====
  getRoleIcon(): string {
    switch (this.user.role) {
      case 'admin': return 'admin_panel_settings';
      case 'medecin': return 'local_hospital';
      case 'prestataire': return 'business';
      case 'patient': return 'person';
      default: return 'person';
    }
  }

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
    switch (action.toLowerCase()) {
      case 'connexion': return 'login';
      case 'modification profil': return 'edit';
      case 'changement mot de passe': return 'lock';
      case 'déconnexion': return 'logout';
      case 'création compte': return 'person_add';
      case 'téléchargement': return 'file_download';
      case 'upload': return 'file_upload';
      case 'paiement': return 'payment';
      case 'consultation': return 'visibility';
      default: return 'info';
    }
  }

  getActionColor(action: string): string {
    switch (action.toLowerCase()) {
      case 'connexion': return 'primary';
      case 'modification profil': return 'accent';
      case 'changement mot de passe': return 'primary';
      case 'déconnexion': return 'warn';
      case 'création compte': return 'primary';
      case 'téléchargement': return 'accent';
      case 'upload': return 'accent';
      case 'paiement': return 'primary';
      case 'consultation': return 'basic';
      default: return 'basic';
    }
  }

  // ===== MÉTHODES SPÉCIFIQUES AU COMPOSANT =====
  private isFinancialRole(): boolean {
    // Vérification de sécurité pour s'assurer que this.user existe
    if (!this.user) {
      return false;
    }
    return ['admin', 'prestataire'].includes(this.user.role);
  }

  private adaptPermissionsByRole(): void {
    // Vérification de sécurité
    if (!this.user) {
      console.warn('adaptPermissionsByRole: user non défini');
      return;
    }

    // Adapter les permissions selon le rôle de l'utilisateur
    switch (this.user.role) {
      case 'admin':
        this.permissions = this.permissions.map(p => ({ ...p, granted: true }));
        break;
      case 'medecin':
        this.permissions = this.permissions.map(p => ({
          ...p,
          granted: ['Consulter les utilisateurs', 'Accéder aux rapports', 'Exporter les données'].includes(p.name)
        }));
        break;
      case 'prestataire':
        this.permissions = this.permissions.map(p => ({
          ...p,
          granted: ['Consulter les utilisateurs', 'Gérer les paiements', 'Accéder aux rapports'].includes(p.name)
        }));
        break;
      case 'patient':
        this.permissions = this.permissions.map(p => ({
          ...p,
          granted: p.name === 'Consulter les utilisateurs'
        }));
        break;
      default:
        // Rôle non reconnu, aucune permission
        this.permissions = this.permissions.map(p => ({ ...p, granted: false }));
        break;
    }
  }

  private logViewAction(): void {
    // Vérification de sécurité
    if (!this.user) {
      return;
    }

    // Ajouter un log de consultation (simulation)
    const viewLog: ActivityLog = {
      id: this.activityLogs.length + 1,
      action: 'Consultation',
      description: 'Profil consulté par un administrateur',
      timestamp: new Date(),
      ip: '192.168.1.200',
      userAgent: navigator.userAgent,
      location: 'Dakar, Sénégal'
    };

    // Ne pas ajouter en production, c'est juste pour la démo
    if (this.user.role === 'patient') {
      this.activityLogs.unshift(viewLog);
    }
  }

  // ===== FONCTIONNALITÉS AVANCÉES =====
  exportUserData(): void {
    this.showNotification('Export des données utilisateur en cours...', 'info');

    // Simulation d'export
    setTimeout(() => {
      const userData = {
        user: this.user,
        activityLogs: this.activityLogs,
        permissions: this.permissions,
        exportDate: new Date().toISOString()
      };

      // En production, ici vous feriez l'export réel
      console.log('Données exportées:', userData);
      this.showNotification('Export terminé avec succès', 'success');
    }, 2000);
  }

  sendNotificationToUser(): void {
    const userName = this.getFullName();
    this.showNotification(`Notification envoyée à ${userName}`, 'success');

    // Ajouter un log de notification
    const notificationLog: ActivityLog = {
      id: this.activityLogs.length + 1,
      action: 'Notification',
      description: 'Notification envoyée par un administrateur',
      timestamp: new Date(),
      ip: '192.168.1.200',
      location: 'Dakar, Sénégal'
    };

    this.activityLogs.unshift(notificationLog);
  }

  resetUserPassword(): void {
    const userName = this.getFullName();
    const confirmed = confirm(
      `Réinitialiser le mot de passe de ${userName} ?\n\n` +
      `Un nouveau mot de passe temporaire sera envoyé par email.`
    );

    if (confirmed) {
      this.showNotification(`Réinitialisation du mot de passe pour ${userName}...`, 'info');

      // Simulation de réinitialisation
      setTimeout(() => {
        this.showNotification('Nouveau mot de passe envoyé par email', 'success');

        // Ajouter un log de réinitialisation
        const resetLog: ActivityLog = {
          id: this.activityLogs.length + 1,
          action: 'Réinitialisation mot de passe',
          description: 'Mot de passe réinitialisé par un administrateur',
          timestamp: new Date(),
          ip: '192.168.1.200',
          location: 'Dakar, Sénégal'
        };

        this.activityLogs.unshift(resetLog);
      }, 1500);
    }
  }

  // ===== STATISTIQUES UTILISATEUR =====
  getUserStats() {
    const totalActions = this.activityLogs.length;
    const recentActions = this.activityLogs.filter(log => {
      const daysDiff = (new Date().getTime() - log.timestamp.getTime()) / (1000 * 3600 * 24);
      return daysDiff <= 7;
    }).length;

    const grantedPermissions = this.permissions.filter(p => p.granted).length;
    const totalPermissions = this.permissions.length;

    return {
      totalActions,
      recentActions,
      grantedPermissions,
      totalPermissions,
      permissionPercentage: Math.round((grantedPermissions / totalPermissions) * 100),
      accountAge: this.user.created_at ? this.calculateAccountAge() : 0,
      lastActivity: this.getLastActivityDays()
    };
  }

  private calculateAccountAge(): number {
    if (!this.user.created_at) return 0;
    const diffTime = Math.abs(new Date().getTime() - this.user.created_at.getTime());
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  }

  private getLastActivityDays(): number {
    if (this.activityLogs.length === 0) return -1;
    const lastActivity = this.activityLogs[0].timestamp;
    const diffTime = Math.abs(new Date().getTime() - lastActivity.getTime());
    return Math.floor(diffTime / (1000 * 60 * 60 * 24));
  }

  // ===== MÉTHODES DE FILTRAGE =====
  getPermissionsByCategory(category: string): Permission[] {
    return this.permissions.filter(p => p.category === category);
  }

  getUniquePermissionCategories(): string[] {
    return [...new Set(this.permissions.map(p => p.category).filter((category): category is string => Boolean(category)))];
  }

  getRecentActivityLogs(days: number = 7): ActivityLog[] {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - days);
    return this.activityLogs.filter(log => log.timestamp >= cutoffDate);
  }

  getActivityLogsByType(action: string): ActivityLog[] {
    return this.activityLogs.filter(log =>
      log.action.toLowerCase().includes(action.toLowerCase())
    );
  }

  // ===== VALIDATION ET SÉCURITÉ =====
  canUserPerformAction(action: string): boolean {
    // Vérifier si l'utilisateur peut effectuer une action
    const currentUserRole = 'admin'; // En production, récupérer depuis le service d'auth

    switch (action) {
      case 'edit':
        return currentUserRole === 'admin' || this.user.role !== 'admin';
      case 'delete':
        return currentUserRole === 'admin' && this.user.role !== 'admin';
      case 'activate':
      case 'suspend':
        return currentUserRole === 'admin';
      default:
        return false;
    }
  }

  isActionRestricted(action: string): boolean {
    return !this.canUserPerformAction(action);
  }

  // ===== NOTIFICATIONS =====
  private showNotification(message: string, type: 'success' | 'error' | 'warning' | 'info'): void {
    const config = {
      duration: 4000,
      horizontalPosition: 'end' as const,
      verticalPosition: 'top' as const,
      panelClass: [`fajma-snackbar-${type}`]
    };

    this.snackBar.open(message, 'Fermer', config);
  }

  // ===== MÉTHODES D'AFFICHAGE AVANCÉES =====
  getFormattedLastLogin(): string {
    if (!this.user.last_login_at) return 'Jamais connecté';

    const now = new Date();
    const lastLogin = this.user.last_login_at;
    const diffMs = now.getTime() - lastLogin.getTime();
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffMinutes = Math.floor(diffMs / (1000 * 60));

    if (diffDays > 0) {
      return `Il y a ${diffDays} jour${diffDays > 1 ? 's' : ''}`;
    } else if (diffHours > 0) {
      return `Il y a ${diffHours} heure${diffHours > 1 ? 's' : ''}`;
    } else if (diffMinutes > 0) {
      return `Il y a ${diffMinutes} minute${diffMinutes > 1 ? 's' : ''}`;
    } else {
      return 'À l\'instant';
    }
  }

  getAccountStatusInfo(): { status: string; color: string; icon: string; description: string } {
    if (this.user.deleted_at) {
      return {
        status: 'Supprimé',
        color: 'error',
        icon: 'delete_forever',
        description: 'Ce compte a été supprimé définitivement'
      };
    }

    if (!this.user.is_active) {
      return {
        status: 'Suspendu',
        color: 'warning',
        icon: 'block',
        description: 'Ce compte est temporairement suspendu'
      };
    }

    if (!this.user.email_verified_at) {
      return {
        status: 'Non vérifié',
        color: 'warning',
        icon: 'warning',
        description: 'L\'adresse email n\'a pas encore été vérifiée'
      };
    }

    return {
      status: 'Actif',
      color: 'success',
      icon: 'check_circle',
      description: 'Ce compte est actif et vérifié'
    };
  }

  // ===== MÉTHODES UTILITAIRES =====
  copyToClipboard(text: string, label: string): void {
    navigator.clipboard.writeText(text).then(() => {
      this.showNotification(`${label} copié dans le presse-papiers`, 'success');
    }).catch(() => {
      this.showNotification(`Erreur lors de la copie de ${label}`, 'error');
    });
  }

  openEmailClient(): void {
    const subject = encodeURIComponent(`Contact Fajma - ${this.getFullName()}`);
    const body = encodeURIComponent(`Bonjour ${this.user.first_name},\n\n`);
    window.open(`mailto:${this.user.email}?subject=${subject}&body=${body}`);
  }

  callUser(): void {
    if (this.user.phone) {
      window.open(`tel:${this.user.phone}`);
    } else {
      this.showNotification('Aucun numéro de téléphone disponible', 'warning');
    }
  }
}
