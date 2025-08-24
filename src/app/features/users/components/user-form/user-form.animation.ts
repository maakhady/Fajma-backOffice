// src/app/features/users/components/user-form/user-form.animations.ts
import { trigger, state, style, transition, animate, query, stagger, keyframes } from '@angular/animations';

export const userFormAnimations = [
  // Animation pour l'entrée des sections
  trigger('slideInUp', [
    transition(':enter', [
      style({ 
        opacity: 0, 
        transform: 'translateY(30px)' 
      }),
      animate('0.6s cubic-bezier(0.25, 0.46, 0.45, 0.94)', 
        style({ 
          opacity: 1, 
          transform: 'translateY(0)' 
        })
      )
    ])
  ]),

  // Animation pour l'indicateur de force du mot de passe
  trigger('slideIn', [
    transition(':enter', [
      style({ 
        opacity: 0, 
        transform: 'translateX(-20px)' 
      }),
      animate('0.3s ease-out', 
        style({ 
          opacity: 1, 
          transform: 'translateX(0)' 
        })
      )
    ]),
    transition(':leave', [
      animate('0.3s ease-in', 
        style({ 
          opacity: 0, 
          transform: 'translateX(-20px)' 
        })
      )
    ])
  ]),

  // Animation pour les critères de mot de passe
  trigger('criteriaAnimation', [
    transition('* => *', [
      query('.criterion', [
        style({ opacity: 0, transform: 'scale(0.8)' }),
        stagger(50, [
          animate('0.3s ease-out', 
            style({ opacity: 1, transform: 'scale(1)' })
          )
        ])
      ], { optional: true })
    ])
  ]),

  // Animation pour les champs de formulaire
  trigger('fieldAnimation', [
    transition(':enter', [
      style({ 
        opacity: 0, 
        transform: 'translateY(10px)' 
      }),
      animate('0.4s ease-out', 
        style({ 
          opacity: 1, 
          transform: 'translateY(0)' 
        })
      )
    ])
  ]),

  // Animation pour les boutons
  trigger('buttonHover', [
    state('normal', style({ transform: 'translateY(0)' })),
    state('hovered', style({ transform: 'translateY(-2px)' })),
    transition('normal <=> hovered', animate('0.2s ease-out'))
  ]),

  // Animation pour la photo de profil
  trigger('photoAnimation', [
    transition(':enter', [
      style({ 
        opacity: 0, 
        transform: 'scale(0.8) rotate(-5deg)' 
      }),
      animate('0.5s cubic-bezier(0.34, 1.56, 0.64, 1)', 
        style({ 
          opacity: 1, 
          transform: 'scale(1) rotate(0deg)' 
        })
      )
    ])
  ]),

  // Animation pour les erreurs
  trigger('errorAnimation', [
    transition(':enter', [
      animate('0.3s ease-out', keyframes([
        style({ opacity: 0, transform: 'translateX(-10px)', offset: 0 }),
        style({ opacity: 1, transform: 'translateX(5px)', offset: 0.3 }),
        style({ opacity: 1, transform: 'translateX(0)', offset: 1 })
      ]))
    ])
  ]),

  // Animation pour le loader
  trigger('loadingAnimation', [
    transition(':enter', [
      style({ opacity: 0 }),
      animate('0.2s ease-out', style({ opacity: 1 }))
    ]),
    transition(':leave', [
      animate('0.2s ease-in', style({ opacity: 0 }))
    ])
  ]),

  // Animation pour les sections qui apparaissent en cascade
  trigger('cascadeAnimation', [
    transition('* => *', [
      query('.form-section', [
        style({ opacity: 0, transform: 'translateY(20px)' }),
        stagger(100, [
          animate('0.6s cubic-bezier(0.25, 0.46, 0.45, 0.94)', 
            style({ opacity: 1, transform: 'translateY(0)' })
          )
        ])
      ], { optional: true })
    ])
  ])
];

// État pour les animations de hover
export interface AnimationState {
  buttonState: 'normal' | 'hovered';
  showPasswordStrength: boolean;
}