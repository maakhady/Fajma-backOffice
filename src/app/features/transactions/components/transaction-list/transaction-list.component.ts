// src/app/features/transactions/components/transaction-list/transaction-list.component.ts
import { Component, Input, Output, EventEmitter, ViewChild, AfterViewInit, OnChanges, SimpleChanges, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatTableModule, MatTableDataSource } from '@angular/material/table';
import { MatPaginatorModule, MatPaginator } from '@angular/material/paginator';
import { MatSortModule, MatSort } from '@angular/material/sort';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatChipsModule } from '@angular/material/chips';
import { MatMenuModule } from '@angular/material/menu';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatDividerModule } from '@angular/material/divider';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatDialog } from '@angular/material/dialog';
import { Subject } from 'rxjs';

import { Transaction, TransactionUtils } from '../../../../core/models/transaction';
import { TransactionDetailComponent } from '../transaction-detail/transaction-detail.component';

export type ViewMode = 'table' | 'cards';

// ✅ MISE À JOUR : Définir tous les types d'action possibles, y compris 'archive'
export type ActionType = 'view' | 'receipt' | 'cancel' | 'archive' | 'restore' | 'forceDelete';

export interface TransactionAction {
  type: ActionType;
  transaction: Transaction;
}

@Component({
  selector: 'app-transaction-list',
  standalone: true,
  imports: [
    CommonModule,
    MatTableModule,
    MatPaginatorModule,
    MatSortModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatChipsModule,
    MatMenuModule,
    MatCheckboxModule,
    MatDividerModule,
    MatProgressBarModule,
    MatTooltipModule
  ],
  templateUrl: './transaction-list.component.html',
  styleUrls: ['./transaction-list.component.css']
})
export class TransactionListComponent implements AfterViewInit, OnChanges, OnDestroy {
  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  @Input() transactions: Transaction[] = [];
  @Input() selectedTransactions: Transaction[] = [];
  @Input() viewMode: ViewMode = 'table';
  @Input() isLoading = false;
  @Input() isAdmin = false;

  // ✅ RENOMMAGE : Nouvel Input pour savoir si on est en mode archive
  @Input() isArchiveView = false;

  @Output() transactionAction = new EventEmitter<TransactionAction>();
  @Output() selectionChange = new EventEmitter<Transaction[]>();
  @Output() selectAll = new EventEmitter<void>();

  displayedColumns: string[] = [
    'select',
    'type',
    'user',
    'reference',
    'date',
    'amount',
    'status',
    'actions'
  ];

  dataSource = new MatTableDataSource<Transaction>();

  private destroy$ = new Subject<void>();

  constructor(private dialog: MatDialog) {}

  ngAfterViewInit(): void {
    this.dataSource.paginator = this.paginator;
    this.dataSource.sort = this.sort;
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['transactions']) {
      this.dataSource.data = this.transactions;
    }
     // ✨ AJOUT : Masquer/Afficher la colonne statut dans les archives
    if (changes['isArchiveView']) {
      if (this.isArchiveView) {
        // En mode archive, le statut est moins pertinent, on peut le cacher
        this.displayedColumns = this.displayedColumns.filter(c => c !== 'status');
      } else {
        // S'assurer que la colonne est là en mode normal
        if (!this.displayedColumns.includes('status')) {
            this.displayedColumns.splice(6, 0, 'status'); // Réinsérer à la bonne position
        }
      }
    }
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  // ===== SÉLECTION =====
  toggleSelection(transaction: Transaction): void {
    const updatedSelection = [...this.selectedTransactions];
    const index = updatedSelection.findIndex(t => t.id === transaction.id);

    if (index > -1) {
      updatedSelection.splice(index, 1);
    } else {
      updatedSelection.push(transaction);
    }

    this.selectionChange.emit(updatedSelection);
  }

  isSelected(transaction: Transaction): boolean {
    return this.selectedTransactions.some(t => t.id === transaction.id);
  }

  onSelectAll(): void {
    this.selectionChange.emit(this.isAllSelected ? [] : [...this.dataSource.data]);
  }

  // ===== ACTIONS =====
  // ✨ MODIFICATION : Le type de l'action est maintenant plus stricte grâce à ActionType
  onTransactionAction(type: ActionType, transaction: Transaction): void {
    if (type === 'view') {
      this.openTransactionDetail(transaction);
    } else {
      this.transactionAction.emit({ type, transaction });
    }
  }

  openTransactionDetail(transaction: Transaction): void {
    const dialogRef = this.dialog.open(TransactionDetailComponent, {
      width: '900px',
      maxWidth: '95vw',
      maxHeight: '90vh',
      data: {
        transaction: transaction,
        isAdmin: this.isAdmin
      },
      panelClass: 'fajma-dialog'
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        this.transactionAction.emit({ type: 'view', transaction: result });
      }
    });
  }

  // ===== UTILS =====
  getTransactionTypeIcon = (t: Transaction) => TransactionUtils.getTypeIcon(t);
  getStatusColor = (status: string) => TransactionUtils.getStatusColor(status);
  getStatusText = (t: Transaction) => t.paymentStatus?.display_name || 'Inconnu';
  formatAmount = (amount: number) => TransactionUtils.formatAmount(amount);
  isCredit = (t: Transaction) => TransactionUtils.isCredit(t);
  isPending = (t: Transaction) => TransactionUtils.isPending(t);
  canCancel = (t: Transaction) => this.isPending(t);
  getUserFullName = (t: Transaction) => t.user ? `${t.user.first_name} ${t.user.last_name}` : 'N/A';
  
  formatShortDate(date: Date | string): string {
    if (!date) return 'N/A';
    const d = typeof date === 'string' ? new Date(date) : date;
    return d.toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    });
  }

  // ===== GETTERS =====
  get isAllSelected(): boolean {
    return this.dataSource.data.length > 0 && this.selectedTransactions.length === this.dataSource.data.length;
  }

  get isIndeterminate(): boolean {
    return this.selectedTransactions.length > 0 && !this.isAllSelected;
  }

  get hasTransactions(): boolean {
    return this.dataSource.data.length > 0;
  }

  trackByTransactionId = (index: number, t: Transaction) => t.id;
}

