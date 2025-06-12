// src/app/shared/components/access-denied/access-denied.component.ts

import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { Router, ActivatedRoute } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';

// Services
import { AuthService } from '../../../core/services/auth.service';
import { User } from '../../../core/models/user';

// SweetAlert pour les notifications
import Swal from 'sweetalert2';

@Component({
  selector: 'app-access-denied',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './access-denied.component.html',
  styleUrls: ['./access-denied.component.css']
})
export class AccessDeniedComponent implements OnInit, OnDestroy {

  // ========================
  // PROPRIÉTÉS
  // ========================

  private destroy$ = new Subject<void>();
  
  currentUser: User | null = null;
  userRole: string = '';
  requestedPath: string = '';
  sessionId: string = '';
  currentTime: Date = new Date();

  // ========================
  // LABELS POUR LES RÔLES
  // ========================

  private roleLabels: { [key: string]: string } = {
    'admin': 'Administrateur',
    'medecin': 'Médecin',
    'patient': 'Patient',
    'prestataire': 'Prestataire de Santé'
  };

  constructor(
    private router: Router,
    private location: Location,
    private route: ActivatedRoute,
    private authService: AuthService
  ) {
    // Mettre à jour l'heure chaque seconde
    setInterval(() => {
      this.currentTime = new Date();
    }, 1000);
  }

  // ========================
  // CYCLE DE VIE
  // ========================

  ngOnInit(): void {
    this.loadUserInfo();
    this.extractRouteInfo();
    this.generateSessionId();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  // ========================
  // INITIALISATION
  // ========================

  /**
   * Charger les informations de l'utilisateur actuel
   */
  private loadUserInfo(): void {
    this.authService.currentUser$
      .pipe(takeUntil(this.destroy$))
      .subscribe(user => {
        this.currentUser = user;
        this.userRole = user?.role || 'Non défini';
      });
  }

  /**
   * Extraire les informations de la route demandée
   */
  private extractRouteInfo(): void {
    // Récupérer le chemin depuis les query params
    this.route.queryParams
      .pipe(takeUntil(this.destroy$))
      .subscribe(params => {
        this.requestedPath = params['returnUrl'] || params['path'] || 'Inconnue';
      });

    // Si pas de paramètre, essayer de récupérer depuis l'état du router
    if (!this.requestedPath || this.requestedPath === 'Inconnue') {
      const navigation = this.router.getCurrentNavigation();
      if (navigation?.extras?.state?.['requestedPath']) {
        this.requestedPath = navigation.extras.state['requestedPath'];
      }
    }
  }

  /**
   * Générer un ID de session simple
   */
  private generateSessionId(): void {
    this.sessionId = 'SES-' + Math.random().toString(36).substr(2, 9).toUpperCase();
  }

  // ========================
  // GETTERS
  // ========================

  /**
   * Obtenir le label du rôle utilisateur
   */
  getUserRoleLabel(): string {
    if (!this.currentUser?.role) return 'Non défini';
    return this.roleLabels[this.currentUser.role] || this.currentUser.role;
  }

  /**
   * Vérifier si l'utilisateur est connecté
   */
  get isLoggedIn(): boolean {
    return this.authService.isAuthenticated();
  }

  /**
   * Obtenir le nom d'affichage de l'utilisateur
   */
  get displayName(): string {
    if (!this.currentUser) return 'Utilisateur non connecté';
    
    return this.currentUser.first_name && this.currentUser.last_name 
      ? `${this.currentUser.first_name} ${this.currentUser.last_name}`
      : this.currentUser.email;
  }

  // ========================
  // ACTIONS DE NAVIGATION PUBLIQUES
  // ========================

  /**
   * Retourner au tableau de bord SEULEMENT pour les admins
   */
  goToDashboard(): void {
    if (!this.isLoggedIn) {
      this.showLoginMessage();
      return;
    }

    // ⚠️ RESTRICTION: Seuls les admins peuvent accéder au dashboard
    if (this.userRole !== 'admin') {
      this.showAccessRestrictedMessage();
      return;
    }

    // Redirection vers dashboard pour les admins uniquement
    this.router.navigate(['/dashboard']).then(() => {
      this.showSuccessMessage('Redirection vers le tableau de bord administrateur');
    });
  }

  /**
   * Retourner à la page précédente (avec restriction admin)
   */
  goBack(): void {
    // ⚠️ RESTRICTION: Vérifier si l'utilisateur est admin
    if (!this.isLoggedIn) {
      this.showLoginMessage();
      return;
    }

    if (this.userRole !== 'admin') {
      this.showAccessRestrictedMessage();
      return;
    }

    // Pour les admins, retour normal
    if (window.history.length > 1) {
      this.location.back();
    } else {
      this.goToDashboard();
    }
  }

  /**
   * Aller à la page de connexion sans returnUrl pour éviter les boucles
   */
  goToLogin(): void {
    // Redirection sans returnUrl pour éviter les boucles infinies
    this.router.navigateByUrl('/login', { replaceUrl: true });
  }

  /**
   * Rafraîchir la page
   */
  refreshPage(): void {
    window.location.reload();
  }

  /**
   * Retour interface connexion (accessible publiquement depuis le template)
   */
  returnToLogin(): void {
    // Déconnexion forcée puis redirection
    this.authService.logout().subscribe({
      next: () => {
        // Redirection directe vers login sans query params qui causent la boucle
        this.router.navigate(['/login']).then(() => {
          Swal.fire({
            title: '🔓 Déconnexion réussie',
            text: 'Vous pouvez maintenant vous connecter avec un autre compte',
            icon: 'success',
            timer: 2000,
            showConfirmButton: false,
            toast: true,
            position: 'top-end'
          });
        });
      },
      error: () => {
        // Même en cas d'erreur, forcer la redirection
        this.router.navigateByUrl('/login', { replaceUrl: true });
      }
    });
  }

  // ========================
  // ACTIONS DE CONTACT
  // ========================

  /**
   * Contacter l'administrateur
   */
  contactAdmin(): void {
    Swal.fire({
      title: '📞 Contacter l\'Administrateur',
      html: `
        <div style="text-align: left; padding: 20px;">
          <p><strong>📧 Email :</strong> admin@fajma.sn</p>
          <p><strong>📱 Téléphone :</strong> +221 XX XXX XX XX</p>
          <p><strong>🕐 Horaires :</strong> Lun-Ven 8h-18h</p>
          <hr style="margin: 15px 0;">
          <p><strong>Informations à fournir :</strong></p>
          <ul style="margin-left: 20px;">
            <li>Votre email de contact : <code>${this.currentUser?.contact_email || 'N/A'}</code></li>
            <li>Email FAJMA : <code>${this.currentUser?.email || 'N/A'}</code></li>
            <li>Page demandée : <code>${this.requestedPath}</code></li>
            <li>ID Session : <code>${this.sessionId}</code></li>
            <li>Heure : <code>${this.currentTime.toLocaleString()}</code></li>
          </ul>
        </div>
      `,
      icon: 'info',
      iconColor: '#4CAF50',
      confirmButtonText: '✉️ Envoyer un Email',
      cancelButtonText: 'Fermer',
      showCancelButton: true,
      confirmButtonColor: '#4CAF50',
      cancelButtonColor: '#95a5a6'
    }).then((result) => {
      if (result.isConfirmed) {
        this.sendEmailToAdmin();
      }
    });
  }

  /**
   * Copier les informations de session dans le presse-papier
   */
  copySessionInfo(): void {
    const sessionInfo = `
FAJMA WALLET - Informations de Session
=====================================
Utilisateur: ${this.displayName}
Email de contact: ${this.currentUser?.contact_email || 'N/A'}
Email FAJMA: ${this.currentUser?.email || 'N/A'}
Rôle: ${this.getUserRoleLabel()}
Page demandée: ${this.requestedPath}
ID Session: ${this.sessionId}
Date/Heure: ${this.currentTime.toLocaleString()}
=====================================
    `.trim();

    navigator.clipboard.writeText(sessionInfo).then(() => {
      Swal.fire({
        title: 'Copié !',
        text: 'Les informations ont été copiées dans le presse-papier',
        icon: 'success',
        timer: 2000,
        showConfirmButton: false,
        toast: true,
        position: 'top-end'
      });
    }).catch(() => {
      // Fallback pour les navigateurs qui ne supportent pas clipboard API
      this.fallbackCopyToClipboard(sessionInfo);
    });
  }

  // ========================
  // MÉTHODES PRIVÉES
  // ========================

  /**
   * Afficher message de connexion requis
   */
  private showLoginMessage(): void {
    Swal.fire({
      title: '🔐 Accès Administrateur Requis',
      html: `
        <div style="text-align: center; padding: 20px;">
          <div style="font-size: 48px; margin-bottom: 20px;">🏛️</div>
          <p style="font-size: 18px; color: #2c3e50; margin-bottom: 15px;">
            <strong>FAJMA Wallet Administration</strong>
          </p>
          <div style="background: linear-gradient(135deg, #e74c3c, #c0392b); padding: 15px; border-radius: 8px; color: white; margin-bottom: 20px;">
            ⚠️ Cette plateforme est réservée exclusivement aux <strong>ADMINISTRATEURS</strong>
          </div>
          <p style="color: #7f8c8d; font-size: 14px;">
            Vous devez vous connecter avec un compte administrateur pour accéder à cette application.
          </p>
        </div>
      `,
      icon: 'warning',
      iconColor: '#e74c3c',
      confirmButtonColor: '#4CAF50',
      confirmButtonText: '🔑 Aller à la Connexion',
      allowOutsideClick: false,
      allowEscapeKey: false
    }).then(() => {
      // Redirection sans returnUrl pour éviter la boucle
      this.router.navigateByUrl('/login', { replaceUrl: true });
    });
  }

  /**
   * Afficher message de restriction d'accès
   */
  private showAccessRestrictedMessage(): void {
    Swal.fire({
      title: '🚫 Accès Refusé',
      html: `
        <div style="text-align: center; padding: 20px;">
          <div style="font-size: 48px; margin-bottom: 20px;">🔒</div>
          <p style="font-size: 18px; color: #e74c3c; margin-bottom: 15px;">
            <strong>Privilèges Administrateur Requis</strong>
          </p>
          <div style="background: #fff3cd; padding: 15px; border-radius: 8px; color: #856404; margin-bottom: 20px;">
            <strong>Votre rôle actuel :</strong> ${this.getUserRoleLabel()}<br>
            <strong>Rôle requis :</strong> Administrateur
          </div>
          <p style="color: #7f8c8d; font-size: 14px;">
            Seuls les administrateurs peuvent accéder à cette plateforme de gestion des wallets.
          </p>
          <hr style="margin: 20px 0;">
          <p style="color: #2c3e50; font-size: 14px;">
            <strong>Options disponibles :</strong>
          </p>
          <ul style="text-align: left; margin-left: 20px; color: #7f8c8d;">
            <li>Se déconnecter et utiliser un compte administrateur</li>
            <li>Contacter l'équipe technique pour une promotion de compte</li>
          </ul>
        </div>
      `,
      icon: 'error',
      iconColor: '#e74c3c',
      showCancelButton: true,
      confirmButtonColor: '#e74c3c',
      cancelButtonColor: '#4CAF50',
      confirmButtonText: '🚪 Se Déconnecter',
      cancelButtonText: '📞 Contacter Support',
      allowOutsideClick: false
    }).then((result) => {
      if (result.isConfirmed) {
        // Déconnexion avec redirection vers login
        this.logout();
      } else if (result.dismiss === Swal.DismissReason.cancel) {
        // Contacter le support
        this.contactAdmin();
      }
    });
  }

  /**
   * Déconnexion de l'utilisateur
   */
  private logout(): void {
    this.authService.logout().subscribe({
      next: () => {
        Swal.fire({
          title: 'Déconnexion réussie',
          text: 'Vous pouvez maintenant vous connecter avec un compte administrateur',
          icon: 'success',
          timer: 500,
          showConfirmButton: false
        });
      },
      error: () => {
        // Même en cas d'erreur, rediriger vers login
        this.router.navigate(['/login']);
      }
    });
  }

  /**
   * Envoyer un email à l'admin (ouvre le client email)
   */
  private sendEmailToAdmin(): void {
    const subject = encodeURIComponent('Demande d\'accès - FAJMA Wallet');
    const body = encodeURIComponent(`
Bonjour,

Je souhaite demander l'accès à une page de l'administration FAJMA Wallet.

INFORMATIONS :
- Utilisateur : ${this.displayName}
- Email de contact : ${this.currentUser?.contact_email || 'N/A'}
- Email FAJMA : ${this.currentUser?.email || 'N/A'}
- Rôle actuel : ${this.getUserRoleLabel()}
- Page demandée : ${this.requestedPath}
- ID Session : ${this.sessionId}
- Date/Heure : ${this.currentTime.toLocaleString()}

Merci de m'indiquer les démarches à suivre pour obtenir les autorisations nécessaires.

Cordialement,
${this.displayName}
    `);

    const mailtoUrl = `mailto:admin@fajma.sn?subject=${subject}&body=${body}`;
    window.open(mailtoUrl);
  }

  /**
   * Afficher un message de succès
   */
  private showSuccessMessage(message: string): void {
    Swal.fire({
      title: 'Navigation',
      text: message,
      icon: 'success',
      timer: 2000,
      showConfirmButton: false,
      toast: true,
      position: 'top-end'
    });
  }

  /**
   * Méthode de fallback pour copier dans le presse-papier
   */
  private fallbackCopyToClipboard(text: string): void {
    const textArea = document.createElement('textarea');
    textArea.value = text;
    document.body.appendChild(textArea);
    textArea.focus();
    textArea.select();
    
    try {
      document.execCommand('copy');
      this.showSuccessMessage('Informations copiées dans le presse-papier');
    } catch (err) {
      console.error('Erreur lors de la copie:', err);
    }
    
    document.body.removeChild(textArea);
  }
}