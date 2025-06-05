// src/app/features/cards/components/card-form/card-form.component.ts 

import { Component, Inject, OnInit, Optional } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef, MatDialogModule } from '@angular/material/dialog';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { Observable, of } from 'rxjs';
import { startWith, map } from 'rxjs/operators';

// Importation des modèles locaux
import { Card } from '../../../../core/models/card';

// Types locaux pour éviter les dépendances externes
export type CardType = 'physical' | 'virtual' | 'prepaid';
export type CardStatus = 'pending' | 'activated' | 'blocked' | 'expired' | 'cancelled';

export interface User {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  avatar?: string;
}

export interface CardFormData {
  card?: Card;
  mode: 'create' | 'edit' | 'duplicate';
  users?: User[];
}

@Component({
  selector: 'app-card-form',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatDialogModule,
    MatButtonModule,
    MatIconModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatCheckboxModule,
    MatDatepickerModule,
    MatNativeDateModule,
    MatAutocompleteModule,
    MatProgressSpinnerModule,
    MatProgressBarModule,
    MatSnackBarModule
  ],
  templateUrl: './card-form.component.html',
  styleUrls: ['./card-form.component.css']
})
export class CardFormComponent implements OnInit {
  cardForm!: FormGroup;
  isLoading = false;
  isSubmitting = false;

  // Données du formulaire
  users: User[] = [];
  filteredUsers!: Observable<User[]>;

  // Options pour les sélecteurs
  cardTypes: { value: CardType; label: string; icon: string }[] = [
    { value: 'physical', label: 'Carte physique', icon: 'credit_card' },
    { value: 'virtual', label: 'Carte virtuelle', icon: 'smartphone' },
    { value: 'prepaid', label: 'Carte prépayée', icon: 'account_balance_wallet' }
  ];

  cardStatuses: { value: CardStatus; label: string; icon: string; color: string }[] = [
    { value: 'pending', label: 'En attente', icon: 'hourglass_empty', color: 'warn' },
    { value: 'activated', label: 'Activée', icon: 'check_circle', color: 'primary' },
    { value: 'blocked', label: 'Bloquée', icon: 'block', color: 'accent' },
    { value: 'expired', label: 'Expirée', icon: 'schedule', color: 'warn' },
    { value: 'cancelled', label: 'Annulée', icon: 'cancel', color: 'warn' }
  ];

  // Configuration du formulaire
  formConfig = {
    create: {
      title: 'Créer une nouvelle carte',
      subtitle: 'Remplissez les informations pour créer une carte',
      submitText: 'Créer la carte',
      icon: 'add_card'
    },
    edit: {
      title: 'Modifier la carte',
      subtitle: 'Modifiez les informations de la carte',
      submitText: 'Sauvegarder',
      icon: 'edit'
    },
    duplicate: {
      title: 'Dupliquer la carte',
      subtitle: 'Créez une copie de cette carte avec de nouvelles informations',
      submitText: 'Dupliquer',
      icon: 'content_copy'
    }
  };

  constructor(
    private fb: FormBuilder,
    private snackBar: MatSnackBar,
    @Optional() public dialogRef: MatDialogRef<CardFormComponent>,
    @Optional() @Inject(MAT_DIALOG_DATA) public data: CardFormData
  ) {
    this.data = this.data || { mode: 'create' };
    this.loadMockUsers(); // Chargement des utilisateurs fictifs
  }

  ngOnInit(): void {
    this.initializeForm();
    this.setupUserAutocomplete();
  }

  private initializeForm(): void {
    const card = this.data.card;
    const isEdit = this.data.mode === 'edit';
    const isDuplicate = this.data.mode === 'duplicate';

    this.cardForm = this.fb.group({
      // Informations utilisateur
      user_id: [
        card?.user_id || null,
        [Validators.required]
      ],
      user_search: [''], // Champ pour l'autocomplete

      // Informations de la carte
      card_number: [
        isDuplicate ? this.generateCardNumber() : card?.card_number || this.generateCardNumber(),
        [Validators.required, Validators.pattern(/^FAJMA\d{6}$/)]
      ],
      type_card: [
        card?.type_card || 'virtual',
        [Validators.required]
      ],
      status: [
        isDuplicate ? 'pending' : card?.status || 'pending',
        [Validators.required]
      ],

      // Informations financières
      balance: [
        isDuplicate ? 0 : card?.balance || 0,
        [Validators.required, Validators.min(0)]
      ],
      credit_limit: [
        card?.credit_limit || 1000,
        [Validators.required, Validators.min(0)]
      ],
      daily_limit: [
        card?.daily_limit || 500,
        [Validators.required, Validators.min(0)]
      ],

      // Dates
      expires_at: [
        card?.expires_at || this.getDefaultExpiryDate(),
        [Validators.required]
      ],
      issued_at: [
        { value: card?.issued_at || new Date().toISOString().split('T')[0], disabled: isEdit },
        [Validators.required]
      ],

      // Options supplémentaires
      notes: [card?.notes || ''],
      is_contactless: [card?.is_contactless ?? true],
      is_international: [card?.is_international ?? false],
      pin_enabled: [card?.pin_enabled ?? true],
      notifications_enabled: [card?.notifications_enabled ?? true]
    });

    // Si on a un utilisateur sélectionné, on met à jour le champ de recherche
    if (card?.user) {
      this.cardForm.patchValue({
        user_search: this.getUserDisplayName(card.user)
      });
    }
  }

  private loadMockUsers(): void {
    // Données utilisateurs fictives pour éviter l'appel au service
    this.users = [
      {
        id: 1,
        first_name: 'Amadou',
        last_name: 'Diallo',
        email: 'amadou.diallo@example.com',
        avatar: 'https://i.pravatar.cc/150?img=1'
      },
      {
        id: 2,
        first_name: 'Fatou',
        last_name: 'Sow',
        email: 'fatou.sow@example.com',
        avatar: 'https://i.pravatar.cc/150?img=2'
      },
      {
        id: 3,
        first_name: 'Ousmane',
        last_name: 'Ba',
        email: 'ousmane.ba@example.com',
        avatar: 'https://i.pravatar.cc/150?img=3'
      },
      {
        id: 4,
        first_name: 'Aïcha',
        last_name: 'Ndoye',
        email: 'aicha.ndoye@example.com',
        avatar: 'https://i.pravatar.cc/150?img=4'
      },
      {
        id: 5,
        first_name: 'Moussa',
        last_name: 'Thiam',
        email: 'moussa.thiam@example.com',
        avatar: 'https://i.pravatar.cc/150?img=5'
      },
      {
        id: 6,
        first_name: 'Mariama',
        last_name: 'Fall',
        email: 'mariama.fall@example.com',
        avatar: 'https://i.pravatar.cc/150?img=6'
      },
      {
        id: 7,
        first_name: 'Ibrahima',
        last_name: 'Sarr',
        email: 'ibrahima.sarr@example.com',
        avatar: 'https://i.pravatar.cc/150?img=7'
      },
      {
        id: 8,
        first_name: 'Khadija',
        last_name: 'Cissé',
        email: 'khadija.cisse@example.com',
        avatar: 'https://i.pravatar.cc/150?img=8'
      }
    ];
    this.isLoading = false;
  }

  private setupUserAutocomplete(): void {
    this.filteredUsers = this.cardForm.get('user_search')!.valueChanges.pipe(
      startWith(''),
      map(value => this.filterUsers(value || ''))
    );
  }

  private filterUsers(value: string): User[] {
    if (!value || typeof value !== 'string') {
      return this.users.slice(0, 10); // Limiter à 10 résultats
    }

    const filterValue = value.toLowerCase();
    return this.users.filter(user =>
      this.getUserDisplayName(user).toLowerCase().includes(filterValue) ||
      user.email.toLowerCase().includes(filterValue)
    ).slice(0, 10);
  }

  private generateCardNumber(): string {
    // Génère un numéro de carte Fajma
    const prefix = 'FAJMA';
    let number = prefix;

    for (let i = 0; i < 6; i++) {
      number += Math.floor(Math.random() * 10);
    }

    return number;
  }

  private getDefaultExpiryDate(): string {
    const date = new Date();
    date.setFullYear(date.getFullYear() + 3); // 3 ans dans le futur
    return date.toISOString().split('T')[0];
  }

  // Méthodes pour l'interface utilisateur
  get formTitle(): string {
    return this.formConfig[this.data.mode].title;
  }

  get formSubtitle(): string {
    return this.formConfig[this.data.mode].subtitle;
  }

  get submitButtonText(): string {
    return this.formConfig[this.data.mode].submitText;
  }

  get formIcon(): string {
    return this.formConfig[this.data.mode].icon;
  }

  get isCreateMode(): boolean {
    return this.data.mode === 'create';
  }

  get isEditMode(): boolean {
    return this.data.mode === 'edit';
  }

  get isDuplicateMode(): boolean {
    return this.data.mode === 'duplicate';
  }

  getUserDisplayName(user: User): string {
    return `${user.first_name} ${user.last_name}`;
  }

  onUserSelected(user: User): void {
    this.cardForm.patchValue({
      user_id: user.id,
      user_search: this.getUserDisplayName(user)
    });
  }

  generateNewCardNumber(): void {
    const newNumber = this.generateCardNumber();
    this.cardForm.patchValue({ card_number: newNumber });
    this.snackBar.open('Nouveau numéro de carte généré', 'Fermer', {
      duration: 2000,
      panelClass: ['success-snackbar']
    });
  }

  setDefaultLimits(): void {
    const cardType = this.cardForm.get('type_card')?.value;
    let defaults: any = {};

    switch (cardType) {
      case 'physical':
        defaults = {
          credit_limit: 2000,
          daily_limit: 1000
        };
        break;
      case 'virtual':
        defaults = {
          credit_limit: 1000,
          daily_limit: 500
        };
        break;
      case 'prepaid':
        defaults = {
          credit_limit: 500,
          daily_limit: 200
        };
        break;
    }

    this.cardForm.patchValue(defaults);
  }

  onCardTypeChange(): void {
    // Ajuster automatiquement certaines options selon le type
    const cardType = this.cardForm.get('type_card')?.value;

    if (cardType === 'virtual') {
      this.cardForm.patchValue({
        is_contactless: false
      });
    } else {
      this.cardForm.patchValue({
        is_contactless: true
      });
    }
  }

  validateCardNumber(): boolean {
    const cardNumber = this.cardForm.get('card_number')?.value;
    if (!cardNumber || cardNumber.length !== 11) {
      return false;
    }

    // Vérification du format FAJMA + 6 chiffres
    return /^FAJMA\d{6}$/.test(cardNumber);
  }

  onSubmit(): void {
    if (this.cardForm.invalid) {
      this.markFormGroupTouched();
      this.snackBar.open('Veuillez corriger les erreurs dans le formulaire', 'Fermer', {
        duration: 3000,
        panelClass: ['error-snackbar']
      });
      return;
    }

    if (!this.validateCardNumber()) {
      this.snackBar.open('Numéro de carte invalide', 'Fermer', {
        duration: 3000,
        panelClass: ['error-snackbar']
      });
      return;
    }

    this.isSubmitting = true;
    const formData = this.prepareFormData();

    // Simulation de l'appel API
    setTimeout(() => {
      const message = this.isEditMode
        ? 'Carte modifiée avec succès'
        : 'Carte créée avec succès';

      this.snackBar.open(message, 'Fermer', {
        duration: 3000,
        panelClass: ['success-snackbar']
      });

      this.isSubmitting = false;
      this.isSubmitting = false;
      this.onSuccess(formData as Card);
    }, 2000);
  }

  private prepareFormData(): Partial<Card> {
    const formValue = this.cardForm.value;

    // Enlever les champs qui ne font pas partie du modèle Card
    const { user_search, ...cardData } = formValue;

    // Trouver l'utilisateur sélectionné
    const selectedUser = this.users.find(u => u.id === formValue.user_id);

    return {
      ...cardData,
      // Convertir les dates au bon format si nécessaire
      expires_at: new Date(formValue.expires_at),
      issued_at: new Date(formValue.issued_at),
      created_at: this.isCreateMode ? new Date() : undefined,
      updated_at: new Date(),
      user: selectedUser
    };
  }

  private markFormGroupTouched(): void {
    Object.keys(this.cardForm.controls).forEach(key => {
      const control = this.cardForm.get(key);
      control?.markAsTouched();
    });
  }

  private onSuccess(card: Card): void {
    if (this.dialogRef) {
      this.dialogRef.close({ success: true, card });
    }
  }

  onCancel(): void {
    if (this.dialogRef) {
      this.dialogRef.close({ success: false });
    }
  }

  // Méthodes utilitaires pour les validations
  getErrorMessage(fieldName: string): string {
    const control = this.cardForm.get(fieldName);
    if (!control || !control.errors) return '';

    const errors = control.errors;

    if (errors['required']) return `${this.getFieldLabel(fieldName)} est requis`;
    if (errors['email']) return 'Email invalide';
    if (errors['min']) return `Valeur minimale: ${errors['min'].min}`;
    if (errors['max']) return `Valeur maximale: ${errors['max'].max}`;
    if (errors['pattern']) return `Format invalide`;

    return 'Champ invalide';
  }

  private getFieldLabel(fieldName: string): string {
    const labels: { [key: string]: string } = {
      user_id: 'Utilisateur',
      card_number: 'Numéro de carte',
      type_card: 'Type de carte',
      status: 'Statut',
      balance: 'Solde',
      credit_limit: 'Limite de crédit',
      daily_limit: 'Limite journalière',
      expires_at: 'Date d\'expiration',
      issued_at: 'Date d\'émission'
    };

    return labels[fieldName] || fieldName;
  }

  hasError(fieldName: string): boolean {
    const control = this.cardForm.get(fieldName);
    return !!(control && control.invalid && (control.dirty || control.touched));
  }

  // ===== MÉTHODES POUR LE TEMPLATE =====

  /**
   * Obtient l'icône du type de carte sélectionné
   */
  getSelectedCardTypeIcon(): string {
    const typeValue = this.cardForm.get('type_card')?.value;
    const selectedType = this.cardTypes.find(t => t.value === typeValue);
    return selectedType ? selectedType.icon : 'credit_card';
  }

  /**
   * Obtient le label du type de carte sélectionné
   */
  getSelectedCardTypeLabel(): string {
    const typeValue = this.cardForm.get('type_card')?.value;
    const selectedType = this.cardTypes.find(t => t.value === typeValue);
    return selectedType ? selectedType.label : '';
  }

  /**
   * Vérifie si le type de carte est physique
   */
  isPhysicalCard(): boolean {
    return this.cardForm.get('type_card')?.value === 'physical';
  }

  /**
   * Obtient la valeur du numéro de carte
   */
  getCardNumber(): string {
    return this.cardForm.get('card_number')?.value || '';
  }

  /**
   * Obtient la valeur de la recherche utilisateur
   */
  getUserSearchValue(): string {
    return this.cardForm.get('user_search')?.value || '';
  }

  /**
   * Obtient la valeur de la date d'expiration
   */
  getExpiresAtValue(): string {
    return this.cardForm.get('expires_at')?.value || '';
  }

  /**
   * Formate le numéro de carte pour l'aperçu
   */
  formatCardNumberForPreview(cardNumber: string): string {
    if (!cardNumber || cardNumber.length < 4) return cardNumber;

    // Divise le numéro en groupes de 4
    const groups = [];
    for (let i = 0; i < cardNumber.length; i += 4) {
      groups.push(cardNumber.slice(i, i + 4));
    }

    return groups.join(' ');
  }
}
