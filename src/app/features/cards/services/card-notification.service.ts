// src/app/features/cards/services/card-notification.service.ts

import { Injectable } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatDialog } from '@angular/material/dialog';
import { Observable, Subject } from 'rxjs';
import { Card } from '../../../core/models/card';

export interface CardNotification {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  message: string;
  card?: Card;
  timestamp: Date;
  duration?: number;
  action?: string;
}

export interface ConfirmationDialog {
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  type?: 'warning' | 'danger' | 'info';
}

@Injectable({
  providedIn: 'root'
})
export class CardNotificationService {
  private notificationSubject = new Subject<CardNotification>();
  public notifications$ = this.notificationSubject.asObservable();

  constructor(
    private snackBar: MatSnackBar,
    private dialog: MatDialog
  ) {}

  // ========== MÉTHODES DE NOTIFICATION ==========

  /**
   * Affiche un message de succès
   */
  showSuccess(message: string, card?: Card, duration: number = 5000): void {
    const notification: CardNotification = {
      id: this.generateId(),
      type: 'success',
      message,
      card,
      timestamp: new Date(),
      duration
    };

    this.showSnackBar(notification);
    this.notificationSubject.next(notification);
  }

  /**
   * Affiche un message d'erreur
   */
  showError(message: string, card?: Card, duration: number = 8000): void {
    const notification: CardNotification = {
      id: this.generateId(),
      type: 'error',
      message,
      card,
      timestamp: new Date(),
      duration
    };

    this.showSnackBar(notification);
    this.notificationSubject.next(notification);
  }

  /**
   * Affiche un message d'avertissement
   */
  showWarning(message: string, card?: Card, duration: number = 6000): void {
    const notification: CardNotification = {
      id: this.generateId(),
      type: 'warning',
      message,
      card,
      timestamp: new Date(),
      duration
    };

    this.showSnackBar(notification);
    this.notificationSubject.next(notification);
  }

  /**
   * Affiche un message d'information
   */
  showInfo(message: string, card?: Card, duration: number = 4000): void {
    const notification: CardNotification = {
      id: this.generateId(),
      type: 'info',
      message,
      card,
      timestamp: new Date(),
      duration
    };

    this.showSnackBar(notification);
    this.notificationSubject.next(notification);
  }

  // ========== NOTIFICATIONS SPÉCIFIQUES AUX CARTES ==========

  /**
   * Notification de carte bloquée
   */
  notifyCardBlocked(card: Card, reason?: string): void {
    const message = reason 
      ? `Carte ${card.card_number} bloquée: ${reason}`
      : `Carte ${card.card_number} bloquée avec succès`;
    
    this.showWarning(message, card);
  }

  /**
   * Notification de carte débloquée
   */
  notifyCardUnblocked(card: Card): void {
    this.showSuccess(`Carte ${card.card_number} débloquée avec succès`, card);
  }

  /**
   * Notification de carte expirée
   */
  notifyCardExpired(card: Card): void {
    this.showError(`Carte ${card.card_number} expirée`, card);
  }

  /**
   * Notification de carte expirant bientôt
   */
  notifyCardExpiringSoon(card: Card, daysLeft: number): void {
    const message = `Carte ${card.card_number} expire dans ${daysLeft} jour${daysLeft > 1 ? 's' : ''}`;
    this.showWarning(message, card);
  }

  /**
   * Notification de solde faible
   */
  notifyLowBalance(card: Card, threshold: number = 10000): void {
    if (card.balance < threshold) {
      this.showWarning(`Solde faible sur la carte ${card.card_number}: ${card.balance} FCFA`, card);
    }
  }

  /**
   * Notification de transaction réussie
   */
  notifyTransactionSuccess(card: Card, amount: number, type: 'credit' | 'debit'): void {
    const operation = type === 'credit' ? 'Crédit' : 'Débit';
    const message = `${operation} de ${amount} FCFA effectué sur la carte ${card.card_number}`;
    this.showSuccess(message, card);
  }

  /**
   * Notification d'erreur de transaction
   */
  notifyTransactionError(card: Card, error: string): void {
    this.showError(`Erreur de transaction sur la carte ${card.card_number}: ${error}`, card);
  }

  // ========== DIALOGS DE CONFIRMATION ==========

  /**
   * Affiche une dialog de confirmation
   */
  showConfirmationDialog(config: ConfirmationDialog): Observable<boolean> {
    // Ici vous devriez importer et utiliser votre composant de dialog personnalisé
    // Pour l'exemple, j'utilise window.confirm
    return new Observable(observer => {
      const result = window.confirm(`${config.title}\n\n${config.message}`);
      observer.next(result);
      observer.complete();
    });
  }

  /**
   * Confirmation de blocage de carte
   */
  confirmBlockCard(card: Card): Observable<boolean> {
    return this.showConfirmationDialog({
      title: 'Bloquer la carte',
      message: `Êtes-vous sûr de vouloir bloquer la carte ${card.card_number} ?`,
      confirmText: 'Bloquer',
      cancelText: 'Annuler',
      type: 'warning'
    });
  }

  /**
   * Confirmation de déblocage de carte
   */
  confirmUnblockCard(card: Card): Observable<boolean> {
    return this.showConfirmationDialog({
      title: 'Débloquer la carte',
      message: `Êtes-vous sûr de vouloir débloquer la carte ${card.card_number} ?`,
      confirmText: 'Débloquer',
      cancelText: 'Annuler',
      type: 'info'
    });
  }

  /**
   * Confirmation de suppression de carte
   */
  confirmDeleteCard(card: Card): Observable<boolean> {
    return this.showConfirmationDialog({
      title: 'Supprimer la carte',
      message: `Attention ! Cette action est irréversible.\n\nÊtes-vous sûr de vouloir supprimer définitivement la carte ${card.card_number} ?`,
      confirmText: 'Supprimer',
      cancelText: 'Annuler',
      type: 'danger'
    });
  }

  // ========== MÉTHODES PRIVÉES ==========

  /**
   * Affiche la snackbar
   */
  private showSnackBar(notification: CardNotification): void {
    const config = {
      duration: notification.duration,
      horizontalPosition: 'end' as const,
      verticalPosition: 'top' as const,
      panelClass: [`snackbar-${notification.type}`]
    };

    let action = 'Fermer';
    if (notification.action) {
      action = notification.action;
    }

    const snackBarRef = this.snackBar.open(notification.message, action, config);

    // Gestion du clic sur l'action
    snackBarRef.onAction().subscribe(() => {
      if (notification.card && notification.type === 'warning') {
        // Par exemple, rediriger vers les détails de la carte
        console.log('Redirection vers la carte:', notification.card.id);
      }
    });
  }

  /**
   * Génère un ID unique pour la notification
   */
  private generateId(): string {
    return `notification_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  // ========== NETTOYAGE ==========

  /**
   * Nettoie les ressources
   */
  ngOnDestroy(): void {
    this.notificationSubject.complete();
  }
}

// Service utilitaire pour la gestion des erreurs
@Injectable({
  providedIn: 'root'
})
export class CardErrorHandlerService {
  
  constructor(private notificationService: CardNotificationService) {}

  /**
   * Gère les erreurs liées aux cartes
   */
  handleCardError(error: any, card?: Card): void {
    let message = 'Une erreur est survenue';
    
    // Extraction du message d'erreur
    if (error?.error?.error) {
      message = error.error.error;
    } else if (error?.error?.message) {
      message = error.error.message;
    } else if (error?.message) {
      message = error.message;
    }

    // Gestion des erreurs spécifiques
    if (error.status === 401) {
      message = 'Accès non autorisé. Veuillez vous reconnecter.';
    } else if (error.status === 403) {
      message = 'Vous n\'avez pas les permissions nécessaires pour cette action.';
    } else if (error.status === 404) {
      message = 'Carte non trouvée.';
    } else if (error.status === 422) {
      message = 'Données invalides. Veuillez vérifier les informations saisies.';
    } else if (error.status === 500) {
      message = 'Erreur serveur. Veuillez réessayer plus tard.';
    }

    // Affichage de la notification d'erreur
    this.notificationService.showError(message, card);

    // Log pour le débogage
    console.error('Erreur carte:', error);
  }

  /**
   * Gère les erreurs de validation
   */
  handleValidationError(errors: any): void {
    if (typeof errors === 'object') {
      Object.keys(errors).forEach(field => {
        const fieldErrors = errors[field];
        if (Array.isArray(fieldErrors)) {
          fieldErrors.forEach(errorMsg => {
            this.notificationService.showError(`${field}: ${errorMsg}`);
          });
        } else {
          this.notificationService.showError(`${field}: ${fieldErrors}`);
        }
      });
    } else {
      this.notificationService.showError('Erreur de validation');
    }
  }

  /**
   * Gère les erreurs de réseau
   */
  handleNetworkError(): void {
    this.notificationService.showError(
      'Problème de connexion. Vérifiez votre connexion internet et réessayez.'
    );
  }
}