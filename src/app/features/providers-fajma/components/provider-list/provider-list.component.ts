// src/app/features/providers-fajma/components/provider-list/provider-list.component.ts
import {
  Component, Input, Output, EventEmitter, OnChanges, SimpleChanges, ViewChild
} from '@angular/core';
import { CommonModule } from '@angular/common';

import { MatCardModule } from '@angular/material/card';
import { MatTableDataSource, MatTableModule } from '@angular/material/table';
import { MatPaginator, MatPaginatorModule } from '@angular/material/paginator';
import { MatSort, MatSortModule } from '@angular/material/sort';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatChipsModule } from '@angular/material/chips';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatButtonModule } from '@angular/material/button';
import { MatDividerModule } from '@angular/material/divider';
import { MatTooltipModule } from '@angular/material/tooltip';

import {
  Provider,
  ProviderUtils
} from '../../../../core/models/provider';

// Types locaux
export type ProviderType = Provider['provider_type'];
export type ProviderStatus = Provider['status'];
export type ViewMode = 'table' | 'cards';

export type ProviderActionType =
  | 'view'
  | 'edit'
  | 'approve'
  | 'reject'
  | 'activate'
  | 'deactivate'
  | 'delete' // archiver
  | 'restore'
  | 'forceDelete';

export interface ProviderAction {
  type: ProviderActionType;
  provider: Provider;
}

@Component({
  selector: 'app-provider-list',
  standalone: true,
  imports: [
    CommonModule,
    MatCardModule,
    MatTableModule,
    MatPaginatorModule,
    MatSortModule,
    MatIconModule,
    MatMenuModule,
    MatChipsModule,
    MatCheckboxModule,
    MatButtonModule,
    MatDividerModule,
    MatTooltipModule
  ],
  templateUrl: './provider-list.component.html',
  styleUrls: ['./provider-list.component.css']
})
export class ProviderListComponent implements OnChanges {
  // ========= Inputs / Outputs =========
  @Input() providers: Provider[] = [];
  @Input() selectedProviders: Provider[] = [];
  @Input() isLoading = false;
  @Input() viewMode: ViewMode = 'cards';
  @Input() userRole: 'admin' | 'medecin' | 'agent' | 'viewer' | string = 'admin';
  @Input() canEdit = true;
  @Input() canDelete = true;
  @Input() listContext: 'active' | 'inactive' | 'archived' = 'active';

  // Outputs
  @Output() providerAction = new EventEmitter<ProviderAction>();
  @Output() selectionChange = new EventEmitter<Provider[]>();
  @Output() selectAll = new EventEmitter<void>();
  @Output() addProvider = new EventEmitter<void>();
  @Output() navigationRequest = new EventEmitter<'active' | 'inactive' | 'archived'>();

  // ========= Table & pagination =========
  displayedColumns: string[] = [
    'select',
    'logo',
    'structure_name',
    'contact',
    'type',
    'status',
    'commission',
    'created_at',
    'actions'
  ];
  dataSource = new MatTableDataSource<Provider>([]);
  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  // ========= Sélection interne =========
  private selected = new Set<number>();

  // ========= Propriétés calculées =========
  get hasProviders(): boolean {
    return (this.dataSource?.data?.length ?? 0) > 0;
  }

  get isAllSelected(): boolean {
    const total = this.dataSource.data.length;
    return total > 0 && this.selected.size === total;
  }

  get isIndeterminate(): boolean {
    const s = this.selected.size;
    const total = this.dataSource.data.length;
    return s > 0 && s < total;
  }

  // ========= Cycle de vie =========
  ngOnChanges(changes: SimpleChanges): void {
    if (changes['providers']) {
      this.dataSource = new MatTableDataSource<Provider>(this.providers ?? []);
      queueMicrotask(() => {
        if (this.paginator) this.dataSource.paginator = this.paginator;
        if (this.sort) this.dataSource.sort = this.sort;
      });
      this.rebuildSelectedSet();
    }

    if (changes['selectedProviders'] && !changes['providers']) {
      this.rebuildSelectedSet();
    }
  }

  private rebuildSelectedSet(): void {
    const visibleIds = new Set(this.dataSource.data.map(p => p.id));
    this.selected.clear();
    for (const p of this.selectedProviders || []) {
      if (visibleIds.has(p.id)) this.selected.add(p.id);
    }
  }

  // ========= Gestion des sélections =========
  onSelectAll(): void {
    this.selectAll.emit();
  }

  toggleSelection(provider: Provider): void {
    const exists = this.selected.has(provider.id);
    if (exists) this.selected.delete(provider.id);
    else this.selected.add(provider.id);

    const next = exists
      ? this.selectedProviders.filter(sp => sp.id !== provider.id)
      : [...this.selectedProviders, provider];

    this.selectionChange.emit(next);
  }

  isSelected(provider: Provider): boolean {
    return this.selected.has(provider.id);
  }

  // ========= Actions principales =========
  onProviderAction(type: ProviderActionType, provider: Provider): void {
    this.providerAction.emit({ type, provider });
  }

  // ========= Actions rapides =========
  // quickApprove(provider: Provider): void {
  //   this.onProviderAction('approve', provider);
  // }

  // quickReject(provider: Provider): void {
  //   this.onProviderAction('reject', provider);
  // }

  quickDeactivate(provider: Provider): void {
    this.onProviderAction('deactivate', provider);
  }

  quickActivate(provider: Provider): void {
    this.onProviderAction('activate', provider);
  }

  quickArchive(provider: Provider): void {
    this.onProviderAction('delete', provider);
  }

  quickRestore(provider: Provider): void {
    this.onProviderAction('restore', provider);
  }

  quickForceDelete(provider: Provider): void {
    this.onProviderAction('forceDelete', provider);
  }

  // ========= Méthodes de dates =========
  getDateColumnLabel(): string {
    switch(this.listContext) {
      case 'archived': return 'Date d\'archivage';
      case 'inactive': return 'Date de désactivation';
      default: return 'Date de création';
    }
  }

  getDateValue(provider: Provider): Date | string {
    switch(this.listContext) {
      case 'archived': return provider.deleted_at || provider.created_at || new Date();
      case 'inactive': return provider.updated_at || provider.created_at || new Date();
      default: return provider.created_at || new Date();
    }
  }

  getDateLabel(): string {
    switch(this.listContext) {
      case 'archived': return 'Archivé';
      case 'inactive': return 'Inactif';
      default: return 'Créé';
    }
  }

  // ========= Classes CSS dynamiques =========
  getRowClass(provider: Provider): string {
    const baseClass = 'provider-row';
    const statusClass = `status-${provider.status}`;
    const contextClass = `context-${this.listContext}`;
    return `${baseClass} ${statusClass} ${contextClass}`;
  }

  getProviderCardClass(provider: Provider): string {
    const baseClass = 'fajma-provider-card';
    const typeClass = provider.provider_type === 'prestataire_sante' ? 'health-provider' : 'financial-provider';
    const statusClass = `card-${provider.status}`;
    const contextClass = `context-${this.listContext}`;
    return `${baseClass} ${typeClass} ${statusClass} ${contextClass}`;
  }

  getProviderAvatarClass(provider: Provider): string {
    const typeClass = provider.provider_type === 'prestataire_sante' ? 'health' : 'financial';
    const sizeClass = this.viewMode === 'table' ? 'provider-avatar' : 'provider-avatar-large';
    return `${sizeClass} ${typeClass} ${provider.status}`;
  }

  // ========= Logique contextuelle =========
  isContextSpecificAction(provider: Provider): boolean {
    switch(this.listContext) {
      case 'archived': return true;
      case 'inactive': return provider.status === 'inactive';
      case 'active': return provider.status === 'active' || provider.status === 'pending';
      default: return false;
    }
  }

  // ========= États de chargement et vides =========
  getLoadingMessage(): string {
    switch(this.listContext) {
      case 'archived': return 'Chargement des prestataires archivés...';
      case 'inactive': return 'Chargement des prestataires inactifs...';
      default: return 'Chargement des prestataires...';
    }
  }

  getEmptyIconClass(): string {
    switch(this.listContext) {
      case 'archived': return 'empty-archived';
      case 'inactive': return 'empty-inactive';
      default: return 'empty-active';
    }
  }

  getEmptyIcon(): string {
    switch(this.listContext) {
      case 'archived': return 'archive';
      case 'inactive': return 'pause';
      default: return 'business';
    }
  }

  getEmptyTitle(): string {
    switch(this.listContext) {
      case 'archived': return 'Aucun prestataire archivé';
      case 'inactive': return 'Aucun prestataire inactif';
      default: return 'Aucun prestataire trouvé';
    }
  }

  getEmptyMessage(): string {
    switch(this.listContext) {
      case 'archived': return 'Il n\'y a aucun prestataire dans les archives pour le moment.';
      case 'inactive': return 'Tous vos prestataires sont actuellement actifs.';
      default: return 'Commencez par ajouter votre premier prestataire.';
    }
  }

  // ========= Méthodes de navigation =========
  onAddProvider(): void {
    this.addProvider.emit();
  }

  navigateToActive(): void {
    this.navigationRequest.emit('active');
  }

  navigateToInactive(): void {
    this.navigationRequest.emit('inactive');
  }

  // ========= Permissions =========
  canEditProvider(provider: Provider): boolean {
    return this.canEdit && provider.status !== 'pending';
  }

  canDeleteProvider(_provider: Provider): boolean {
    return this.canDelete;
  }

  // ========= Helpers de formatage =========
  getTypeLabel(type: ProviderType | string): string {
    return ProviderUtils.getTypeLabel(String(type));
  }

  getTypeIcon(type: ProviderType | string): string {
    return ProviderUtils.getTypeIcon(String(type));
  }

  getStatusText(status: ProviderStatus | string): string {
    return ProviderUtils.getStatusText(String(status));
  }

  getStatusIcon(status: ProviderStatus | string): string {
    return ProviderUtils.getStatusIcon(String(status));
  }

  formatCommissionRate(rate: number | null | undefined): string {
    return ProviderUtils.formatCommissionRate(rate);
  }

  formatDate(date: Date | string | null | undefined): string {
    return ProviderUtils.formatDate(date ?? null);
  }

  formatShortDate(date: Date | string | null | undefined): string {
    if (!date) return '—';
    const d = typeof date === 'string' ? new Date(date) : date;
    return new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: '2-digit' }).format(d);
  }

  formatCurrency(amount?: number | null): string {
    if (amount == null) return '—';
    return new Intl.NumberFormat('fr-FR', {
      style: 'currency',
      currency: 'XOF',
      maximumFractionDigits: 0
    }).format(amount);
  }

  truncateDescription(desc?: string | null, max = 180): string {
    if (!desc) return '';
    return desc.length > max ? desc.slice(0, max - 1) + '…' : desc;
  }

  getProviderInitials(provider: Provider): string {
    return ProviderUtils.getInitials(provider);
  }

  // ========= Utilitaires internes =========
  private inTable(): boolean {
    return this.viewMode === 'table';
  }
}
