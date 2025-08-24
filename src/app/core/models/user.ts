// src/app/core/models/user.ts

export interface User {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  contact_email?: string;
  phone?: string;
  role: 'admin' | 'medecin' | 'patient' | 'prestataire';
  is_active: boolean;
  email_verified_at: Date | null;
  last_login_at: Date | null;
  created_at: Date;
  updated_at: Date;
  deleted_at: Date | null;

  // Ajoute ces propriétés si nécessaire
  avatar?: string;
  city?: string;
  country?: string;
  address?: string;
  cardNumber?: string;
  balance?: number;
  profileType?: string;
  date_of_birth?: Date;
  gender?: 'M' | 'F';
  
  // ✅ AJOUT : Propriété pour la photo de profil (compatible avec votre contrôleur Laravel)
  profile_photo?: string | null;
}

export interface UserStats {
  total: number;
  active: number;
  inactive: number;
  suspended: number;
  newThisMonth: number;
  totalBalance?: number;
}

export interface UserFilter {
  searchTerm?: string;
  status?: 'Tous' | 'Actif' | 'Inactif';
  role?: 'Tous' | 'admin' | 'medecin' | 'patient' | 'prestataire';
  city?: string;
  dateFrom?: Date;
  dateTo?: Date;
}

export class UserUtils {

  /**
   * Obtient le nom complet d'un utilisateur
   */
  static getFullName(user: User): string {
    return `${user.first_name} ${user.last_name}`.trim();
  }

  /**
   * Obtient la couleur du statut pour l'affichage
   */
  static getStatusColor(user: User): string {
    if (user.deleted_at) {
      return 'warn'; // Supprimé - Rouge
    }

    if (!user.is_active) {
      return 'accent'; // Inactif - Orange
    }

    if (!user.email_verified_at) {
      return 'basic'; // Non vérifié - Gris
    }

    return 'primary'; // Actif - Vert/Bleu
  }

  /**
   * Obtient le texte du statut
   */
  static getStatusText(user: User): string {
    if (user.deleted_at) {
      return 'Supprimé';
    }

    if (!user.is_active) {
      return 'Inactif';
    }

    if (!user.email_verified_at) {
      return 'Non vérifié';
    }

    return 'Actif';
  }

  /**
   * Obtient la couleur du rôle
   */
  static getRoleColor(role: string): string {
    switch (role) {
      case 'admin':
        return 'warn';
      case 'medecin':
        return 'primary';
      case 'prestataire':
        return 'accent';
      case 'patient':
        return 'basic';
      default:
        return 'basic';
    }
  }

  /**
   * Obtient le libellé du rôle en français
   */
  static getRoleLabel(role: string): string {
    switch (role) {
      case 'admin':
        return 'Administrateur';
      case 'medecin':
        return 'Médecin';
      case 'prestataire':
        return 'Prestataire';
      case 'patient':
        return 'Patient';
      default:
        return role;
    }
  }

  /**
   * Formate la dernière connexion
   */
  static getLastLoginText(user: User): string {
    if (!user.last_login_at) {
      return 'Jamais connecté';
    }

    const now = new Date();
    const lastLogin = new Date(user.last_login_at);
    const diffInMs = now.getTime() - lastLogin.getTime();
    const diffInDays = Math.floor(diffInMs / (1000 * 60 * 60 * 24));
    const diffInHours = Math.floor(diffInMs / (1000 * 60 * 60));
    const diffInMinutes = Math.floor(diffInMs / (1000 * 60));

    if (diffInDays > 0) {
      return `Il y a ${diffInDays} jour${diffInDays > 1 ? 's' : ''}`;
    } else if (diffInHours > 0) {
      return `Il y a ${diffInHours} heure${diffInHours > 1 ? 's' : ''}`;
    } else if (diffInMinutes > 0) {
      return `Il y a ${diffInMinutes} minute${diffInMinutes > 1 ? 's' : ''}`;
    } else {
      return 'À l\'instant';
    }
  }

  /**
   * Vérifie si un utilisateur est en ligne (dernière connexion < 5 minutes)
   */
  static isOnline(user: User): boolean {
    if (!user.last_login_at) {
      return false;
    }

    const now = new Date();
    const lastLogin = new Date(user.last_login_at);
    const diffInMs = now.getTime() - lastLogin.getTime();
    const diffInMinutes = Math.floor(diffInMs / (1000 * 60));

    return diffInMinutes < 5;
  }

  /**
   * Obtient l'initiale pour l'avatar
   */
  static getInitials(user: User): string {
    const firstInitial = user.first_name.charAt(0).toUpperCase();
    const lastInitial = user.last_name.charAt(0).toUpperCase();
    return `${firstInitial}${lastInitial}`;
  }

  /**
   * Formate une date en français
   */
  static formatDate(date: Date | null): string {
    if (!date) return 'Non défini';

    return new Intl.DateTimeFormat('fr-FR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(new Date(date));
  }

  /**
   * Formate une date courte
   */
  static formatShortDate(date: Date | null): string {
    if (!date) return 'N/A';

    return new Intl.DateTimeFormat('fr-FR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    }).format(new Date(date));
  }

  /**
   * Valide un email
   */
  static isValidEmail(email: string): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }

  /**
   * Valide un numéro de téléphone sénégalais
   */
  static isValidSenegalPhone(phone: string): boolean {
    // Format: +221 XX XXX XX XX ou 77 123 45 67
    const phoneRegex = /^(\+221\s?)?[7][0-8]\s?\d{3}\s?\d{2}\s?\d{2}$/;
    return phoneRegex.test(phone.replace(/\s/g, ''));
  }

  /**
   * Formate un numéro de téléphone
   */
  static formatPhone(phone: string): string {
    if (!phone) return '';

    // Supprime tous les espaces et caractères spéciaux
    const cleaned = phone.replace(/\D/g, '');

    // Si le numéro commence par 221, on ajoute le +
    if (cleaned.startsWith('221') && cleaned.length === 12) {
      return `+221 ${cleaned.slice(3, 5)} ${cleaned.slice(5, 8)} ${cleaned.slice(8, 10)} ${cleaned.slice(10, 12)}`;
    }

    // Si c'est un numéro local (9 chiffres commençant par 7)
    if (cleaned.length === 9 && cleaned.startsWith('7')) {
      return `+221 ${cleaned.slice(0, 2)} ${cleaned.slice(2, 5)} ${cleaned.slice(5, 7)} ${cleaned.slice(7, 9)}`;
    }

    return phone; // Retourne le numéro original si pas de format reconnu
  }

  /**
   * Génère un mot de passe temporaire
   */
  static generateTempPassword(length: number = 8): string {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    let result = '';
    for (let i = 0; i < length; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
  }

  /**
   * Calcule l'âge à partir de la date de naissance
   */
  static calculateAge(birthDate: Date): number {
    const today = new Date();
    const birth = new Date(birthDate);
    let age = today.getFullYear() - birth.getFullYear();
    const monthDiff = today.getMonth() - birth.getMonth();

    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
      age--;
    }

    return age;
  }

  // ✅ NOUVELLES MÉTHODES pour la gestion des photos de profil

  /**
   * Obtenir l'URL de la photo de profil ou l'avatar par défaut
   */
  static getProfilePhotoUrl(user: User): string | null {
    return user.profile_photo || user.avatar || null;
  }

  /**
   * Vérifier si l'utilisateur a une photo de profil
   */
  static hasProfilePhoto(user: User): boolean {
    return !!(user.profile_photo || user.avatar);
  }

  /**
   * Filtre les utilisateurs selon les critères
   */
  static filterUsers(users: User[], filter: UserFilter): User[] {
    return users.filter(user => {
      // Filtre par terme de recherche
      if (filter.searchTerm) {
        const searchTerm = filter.searchTerm.toLowerCase();
        const fullName = this.getFullName(user).toLowerCase();
        const email = user.email.toLowerCase();
        const phone = user.phone?.toLowerCase() || '';

        if (!fullName.includes(searchTerm) &&
            !email.includes(searchTerm) &&
            !phone.includes(searchTerm)) {
          return false;
        }
      }

      // Filtre par statut
      if (filter.status && filter.status !== 'Tous') {
        if (filter.status === 'Actif' && !user.is_active) return false;
        if (filter.status === 'Inactif' && user.is_active) return false;
      }

      // Filtre par rôle
      if (filter.role && filter.role !== 'Tous' && user.role !== filter.role) {
        return false;
      }

      // Filtre par ville
      if (filter.city && filter.city !== 'Toutes' && user.city !== filter.city) {
        return false;
      }

      // Filtre par date de création
      if (filter.dateFrom && user.created_at < filter.dateFrom) {
        return false;
      }

      if (filter.dateTo && user.created_at > filter.dateTo) {
        return false;
      }

      return true;
    });
  }
}