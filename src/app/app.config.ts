// src/app/app.config.ts
import {
  ApplicationConfig,
  provideZoneChangeDetection,
  importProvidersFrom  // <-- Vous pouvez même supprimer cette ligne si plus utilisée
} from '@angular/core';
import {
  provideHttpClient,
  withFetch,
  withInterceptorsFromDi,
  HTTP_INTERCEPTORS
} from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { provideClientHydration, withEventReplay } from '@angular/platform-browser';

// ▼▼▼ IMPORTEZ CECI ▼▼▼
import { provideAnimations } from '@angular/platform-browser/animations';

import { routes } from './app.routes';
import { AuthInterceptor } from './core/interceptors/auth.interceptor';

export const appConfig: ApplicationConfig = {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideRouter(routes),
    provideClientHydration(withEventReplay()),

    provideHttpClient(
      withFetch(),
      withInterceptorsFromDi()
    ),

    // ▼▼▼ SUPPRIMEZ CETTE LIGNE ▼▼▼
    // importProvidersFrom(BrowserAnimationsModule),

    // ▼▼▼ ET REMPLACEZ-LA PAR CELLE-CI ▼▼▼
    provideAnimations(), // ✅ La méthode moderne et correcte

    {
      provide: HTTP_INTERCEPTORS,
      useClass: AuthInterceptor,
      multi: true
    }
  ]
};