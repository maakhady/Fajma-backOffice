# FajmaBackoffice

This project was generated using [Angular CLI](https://github.com/angular/angular-cli) version 19.2.13.

## Development server

To start a local development server, run:

```bash
ng serve
```

Once the server is running, open your browser and navigate to `http://localhost:4200/`. The application will automatically reload whenever you modify any of the source files.

## Code scaffolding

Angular CLI includes powerful code scaffolding tools. To generate a new component, run:

```bash
ng generate component component-name
```

For a complete list of available schematics (such as `components`, `directives`, or `pipes`), run:

```bash
ng generate --help
```

## Building

To build the project run:

```bash
ng build
```

This will compile your project and store the build artifacts in the `dist/` directory. By default, the production build optimizes your application for performance and speed.

## Running unit tests

To execute unit tests with the [Karma](https://karma-runner.github.io) test runner, use the following command:

```bash
ng test
```

## Running end-to-end tests

For end-to-end (e2e) testing, run:

```bash
ng e2e
```

Angular CLI does not come with an end-to-end testing framework by default. You can choose one that suits your needs.

## Additional Resources

For more information on using the Angular CLI, including detailed command references, visit the [Angular CLI Overview and Command Reference](https://angular.dev/tools/cli) page.


-----

# Fajma-backoffice

## À propos du projet

Ce projet est l'interface utilisateur du back-office pour **Fajma Wallet**. Il permet de gérer les opérations et les données de l'application.

## Technologies utilisées

Le projet est développé avec [Angular](https://angular.io/) et utilise les technologies suivantes :

  * **Framework** : Angular (^19.2.0)
  * **Styling** : Le projet utilise du **CSS** standard pour la gestion des styles. Il n'utilise pas de préprocesseur comme SCSS ou SASS.
  * **UI Components** :
      * Angular Material (^19.2.17)
      * PrimeNG (^19.1.3)
      * PrimeIcons (^7.0.0)
  * **Graphiques** :
      * Chart.js (^4.4.9)
      * ApexCharts (^4.7.0)
      * ng-apexcharts (^1.15.0)
      * ng2-charts (^8.0.0)
  * **Librairies Utilitaires** :
      * RxJS (\~7.8.0)
      * date-fns (^4.1.0)
      * SweetAlert2 (^11.22.0)
      * xlsx (^0.18.5) (pour la manipulation de fichiers Excel)
  * **Développement et Build** :
      * Angular CLI (^19.2.13)
      * TypeScript (\~5.7.2)
  * **Tests** :
      * Jasmine Core (\~5.6.0)
      * Karma (\~6.4.0)

## Démarrage du projet

Suivez ces étapes pour configurer et lancer le projet en local.

### Prérequis

Assurez-vous d'avoir Node.js et npm (ou un autre gestionnaire de paquets) installés sur votre machine.

### Installation

1.  Clonez le dépôt sur votre machine locale.
2.  Ouvrez un terminal à la racine du projet.
3.  Installez les dépendances du projet avec la commande :
    ```sh
    npm install
    ```

### Lancement de l'application

Pour démarrer le serveur de développement, exécutez la commande suivante :

```sh
npm start
```

ou

```sh
ng serve
```

L'application sera alors accessible à l'adresse `http://localhost:4200/`. Le rechargement automatique est activé, donc les modifications du code source seront prises en compte instantanément.

## Scripts disponibles

Dans le fichier `package.json`, vous trouverez les scripts suivants :

  * `npm start` : Démarre le serveur de développement.
  * `npm run build` : Compile le projet pour la production. Les fichiers compilés seront dans le répertoire `dist/`.
  * `npm run watch` : Compile le projet en mode développement et surveille les changements de fichiers.
  * `npm test` : Lance les tests unitaires via Karma.
  * `npm run serve:ssr:fajma-backoffice`: Démarre le serveur pour le rendu côté serveur (SSR).
