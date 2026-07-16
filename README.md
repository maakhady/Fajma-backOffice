# Fajma Back-office — Interface d'administration (Angular)

Interface d'administration du portefeuille électronique Fajma Wallet, permettant la gestion des utilisateurs, des cartes, des transactions et des moyens de paiement. Elle consomme l'API du backend Laravel ([fajma_wallet](https://github.com/maakhady/fajma_wallet)).

> Version de travail personnelle développée dans le cadre de mon stage chez Faj'ma ESANTÉ. La version en production est distincte et propriété de l'entreprise ; ce dépôt ne contient aucune donnée réelle ni identifiant.

## Caractéristiques techniques

- **Angular 19** (TypeScript ~5.7) avec architecture en **composants autonomes** (standalone components)
- **Routage par chargement paresseux** (lazy loading) pour optimiser le temps de chargement initial
- **Server-Side Rendering (SSR)** via Angular Universal et Express
- Trois environnements de build configurés : `development`, `staging`, `production`

## Sécurité et routage

Le routage met en œuvre une protection par gardes à deux niveaux :

| Niveau | Garde | Périmètre |
|---|---|---|
| Authentification | `AuthGuard` | Toutes les routes du layout principal (dashboard, paramètres) |
| Autorisation | `AdminGuard` | Fonctionnalités sensibles : utilisateurs, cartes, transactions, fournisseurs, types et moyens de paiement, rapports |

Routes publiques : connexion, mot de passe oublié, vérification OTP, réinitialisation, scan de carte, et **callbacks de paiement Wave** (`/payment/success`, `/payment/error`). Les chemins inconnus sont interceptés et redirigés, avec une page dédiée d'accès refusé.

## Organisation des services

- **Services du cœur** (`core/services`, injectés à la racine) : `AuthService`, `NotificationService`, `WebsocketService` (temps réel), `PaymentMeanService`
- **Services de fonctionnalités** : chaque module (utilisateurs, cartes, transactions, fournisseurs, rapports, dashboard) encapsule sa logique métier et ses appels API dans un service dédié

## Fonctionnalités

- Tableau de bord avec graphiques (ApexCharts, Chart.js)
- Gestion complète des entités avec états multiples (actif, inactif, archivé, bloqué, expiré, supprimé)
- Export de données (xlsx), génération de QR codes, notifications (SweetAlert2)
- Communication temps réel via WebSocket

## Stack technique

| Couche | Technologies |
|---|---|
| Framework | Angular 19, TypeScript |
| UI | Angular Material, PrimeNG |
| Graphiques | ApexCharts, Chart.js |
| SSR | Angular Universal, Express |

## Lancement local

```bash
npm install
ng serve
# Application disponible sur http://localhost:4200/
```

Build de production : `ng build` (artefacts dans `dist/fajma-backoffice/`). Serveur SSR : `npm run serve:ssr:fajma-backoffice`.

## Auteur

**Mame Khady Laye DIAW** — Développeuse Full-Stack, Dakar
[GitHub](https://github.com/maakhady) · [LinkedIn](https://linkedin.com/in/mamekhady)
