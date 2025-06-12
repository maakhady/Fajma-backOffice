// src/app/shared/components/access-denied/access-denied.component.ts

import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { Router, ActivatedRoute } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';

// Services
import { AuthService } from '../../../core/services/auth.service';
import { User } from '../../../core/models/user';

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
      this.returnToLogin();
      return;
    }

    // ⚠️ RESTRICTION: Seuls les admins peuvent accéder au dashboard
    if (this.userRole !== 'admin') {
      alert('🚫 Accès refusé. Seuls les administrateurs peuvent accéder au tableau de bord.');
      return;
    }

    // Redirection vers dashboard pour les admins uniquement
    this.router.navigate(['/dashboard']);
  }

  /**
   * Retourner à la page précédente (avec restriction admin)
   */
  goBack(): void {
    // ⚠️ RESTRICTION: Vérifier si l'utilisateur est admin
    if (!this.isLoggedIn) {
      this.returnToLogin();
      return;
    }

    if (this.userRole !== 'admin') {
      alert('🚫 Accès refusé. Privilèges administrateur requis.');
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
        this.router.navigateByUrl('/login', { replaceUrl: true });
      },
      error: () => {
        // Même en cas d'erreur, forcer la redirection
        this.router.navigateByUrl('/login', { replaceUrl: true });
      }
    });
  }

  // ========================
  // ACTIONS DE CONTACT (SIMPLIFIÉES)
  // ========================

  /**
   * Contacter l'administrateur (version simplifiée)
   */
  contactAdmin(): void {
    const sessionInfo = this.getSessionInfo();
    const confirmed = confirm(`📞 Contacter l'Administrateur\n\nEmail: admin@fajma.sn\nTéléphone: +221 XX XXX XX XX\n\n${sessionInfo}\n\nVoulez-vous envoyer un email?`);
    
    if (confirmed) {
      this.sendEmailToAdmin();
    }
  }

  /**
   * Copier les informations de session dans le presse-papier
   */
  copySessionInfo(): void {
    const sessionInfo = this.getSessionInfo();
    
    navigator.clipboard.writeText(sessionInfo).then(() => {
      alert('✅ Informations copiées dans le presse-papier');
    }).catch(() => {
      // Fallback pour les navigateurs qui ne supportent pas clipboard API
      this.fallbackCopyToClipboard(sessionInfo);
    });
  }

  // ========================
  // MÉTHODES UTILITAIRES
  // ========================

  /**
   * Obtenir les informations de session formatées
   */
  private getSessionInfo(): string {
    return `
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
      alert('✅ Informations copiées dans le presse-papier');
    } catch (err) {
      console.error('Erreur lors de la copie:', err);
      alert('❌ Erreur lors de la copie');
    }
    
    document.body.removeChild(textArea);
  }
}