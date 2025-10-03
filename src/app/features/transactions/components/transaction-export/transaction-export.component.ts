import { Component, Inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatRadioModule } from '@angular/material/radio';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatDividerModule } from '@angular/material/divider';
import { MatChipsModule } from '@angular/material/chips';

import { Transaction, TransactionFilter } from '../../../../core/models/transaction';
import { TransactionService } from '../../services/transaction.service';

export type ExportFormat = 'csv' | 'excel' | 'pdf';

export interface ExportOptions {
  format: ExportFormat;
  dateFrom?: Date;
  dateTo?: Date;
  includeColumns: string[];
  selectedOnly: boolean;
  filters?: TransactionFilter;
}

export interface TransactionExportDialogData {
  transactions: Transaction[];
  selectedTransactions: Transaction[];
  isAdmin?: boolean;
  currentFilters?: TransactionFilter;
}

interface ColumnOption {
  key: string;
  label: string;
  selected: boolean;
}

@Component({
  selector: 'app-transaction-export',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatDialogModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatSelectModule,
    MatCheckboxModule,
    MatRadioModule,
    MatDatepickerModule,
    MatInputModule,
    MatProgressSpinnerModule,
    MatSnackBarModule,
    MatDividerModule,
    MatChipsModule
  ],
  templateUrl: './transaction-export.component.html',
  styleUrls: ['./transaction-export.component.css']
})
export class TransactionExportComponent implements OnInit {
  exportForm!: FormGroup;
  exporting = false;
  isAdmin = false;

  availableColumns: ColumnOption[] = [
    { key: 'transaction_uid', label: 'Référence', selected: true },
    { key: 'date', label: 'Date', selected: true },
    { key: 'user', label: 'Utilisateur', selected: true },
    { key: 'type', label: 'Type', selected: true },
    { key: 'amount', label: 'Montant', selected: true },
    { key: 'status', label: 'Statut', selected: true },
    { key: 'description', label: 'Description', selected: false },
    { key: 'previous_balance', label: 'Solde précédent', selected: false },
    { key: 'current_balance', label: 'Solde actuel', selected: false },
    { key: 'payment_mean', label: 'Moyen de paiement', selected: false },
    { key: 'provider', label: 'Fournisseur', selected: false },
    { key: 'card_number', label: 'Numéro de carte', selected: false }
  ];

  formatOptions = [
    { value: 'csv', label: 'CSV (Excel, Google Sheets)', icon: 'table_chart' },
    { value: 'excel', label: 'Excel (.xlsx)', icon: 'description' },
    { value: 'pdf', label: 'PDF (Rapport imprimable)', icon: 'picture_as_pdf' }
  ];

  constructor(
    public dialogRef: MatDialogRef<TransactionExportComponent>,
    @Inject(MAT_DIALOG_DATA) public data: TransactionExportDialogData,
    private fb: FormBuilder,
    private transactionService: TransactionService,
    private snackBar: MatSnackBar
  ) {
    this.isAdmin = data.isAdmin || false;
  }

  ngOnInit(): void {
    this.initializeForm();
  }

  private initializeForm(): void {
    this.exportForm = this.fb.group({
      format: ['csv', Validators.required],
      selectedOnly: [this.hasSelectedTransactions],
      dateFrom: [null],
      dateTo: [null],
      includeAllColumns: [false]
    });

    // Auto-sélection si des transactions sont sélectionnées
    if (this.hasSelectedTransactions) {
      this.exportForm.patchValue({ selectedOnly: true });
    }
  }

  toggleColumn(column: ColumnOption): void {
    column.selected = !column.selected;
  }

  selectAllColumns(): void {
    this.availableColumns.forEach(col => col.selected = true);
    this.exportForm.patchValue({ includeAllColumns: true });
  }

  deselectAllColumns(): void {
    this.availableColumns.forEach(col => col.selected = false);
    this.exportForm.patchValue({ includeAllColumns: false });
  }

  getSelectedColumns(): string[] {
    return this.availableColumns
      .filter(col => col.selected)
      .map(col => col.key);
  }

  async exportTransactions(): Promise<void> {
    if (this.exportForm.invalid) {
      this.snackBar.open('Veuillez sélectionner au moins un format', 'Fermer', {
        duration: 3000
      });
      return;
    }

    const selectedColumns = this.getSelectedColumns();
    if (selectedColumns.length === 0) {
      this.snackBar.open('Veuillez sélectionner au moins une colonne', 'Fermer', {
        duration: 3000
      });
      return;
    }

    const formValue = this.exportForm.value;
    const format: ExportFormat = formValue.format;
    const selectedOnly = formValue.selectedOnly;

    // Construire les filtres
    const filters: TransactionFilter = {
      ...this.data.currentFilters
    };

    if (formValue.dateFrom) {
      filters.date_from = this.formatDate(formValue.dateFrom);
    }

    if (formValue.dateTo) {
      filters.date_to = this.formatDate(formValue.dateTo);
    }

    this.exporting = true;

    try {
      if (selectedOnly && this.hasSelectedTransactions) {
        // Export des transactions sélectionnées (export local)
        await this.exportSelectedTransactions(format, selectedColumns);
      } else {
        // Export via API backend (pour tous les résultats avec filtres)
        await this.exportViaBackend(format, filters);
      }

      this.snackBar.open('Export réussi', 'Fermer', {
        duration: 3000,
        panelClass: ['success-snackbar']
      });

      this.dialogRef.close(true);
    } catch (error) {
      console.error('Erreur lors de l\'export:', error);
      this.snackBar.open('Erreur lors de l\'export', 'Fermer', {
        duration: 3000,
        panelClass: ['error-snackbar']
      });
    } finally {
      this.exporting = false;
    }
  }

  private async exportSelectedTransactions(
    format: ExportFormat,
    columns: string[]
  ): Promise<void> {
    const transactions = this.data.selectedTransactions;

    switch (format) {
      case 'csv':
        this.exportToCSV(transactions, columns);
        break;
      case 'excel':
        this.exportToExcel(transactions, columns);
        break;
      case 'pdf':
        this.exportToPDF(transactions, columns);
        break;
    }
  }

  private async exportViaBackend(
    format: ExportFormat,
    filters: TransactionFilter
  ): Promise<void> {
    const exportMethod = this.isAdmin
      ? this.transactionService.exportTransactions(format, filters)
      : this.transactionService.exportTransactions(format, filters);

    exportMethod.subscribe({
      next: (blob) => {
        this.downloadBlob(blob, format);
      },
      error: (error) => {
        throw error;
      }
    });
  }

  private exportToCSV(transactions: Transaction[], columns: string[]): void {
    const headers = this.getColumnLabels(columns);
    const rows = transactions.map(t => this.extractRowData(t, columns));

    const csvContent = [headers, ...rows]
      .map(row => row.map(field => `"${this.escapeCSV(field)}"`).join(','))
      .join('\n');

    const blob = new Blob(['\ufeff' + csvContent], { type: 'text/csv;charset=utf-8;' });
    this.downloadBlob(blob, 'csv');
  }

  private exportToExcel(transactions: Transaction[], columns: string[]): void {
    // Version simplifiée : exporte en CSV avec extension .xlsx
    // Pour un vrai Excel, il faudrait utiliser une librairie comme SheetJS
    const headers = this.getColumnLabels(columns);
    const rows = transactions.map(t => this.extractRowData(t, columns));

    const csvContent = [headers, ...rows]
      .map(row => row.map(field => `"${this.escapeCSV(field)}"`).join(','))
      .join('\n');

    const blob = new Blob(['\ufeff' + csvContent], { type: 'application/vnd.ms-excel' });
    this.downloadBlob(blob, 'excel');
  }

  private exportToPDF(transactions: Transaction[], columns: string[]): void {
    // Version simplifiée : génère un HTML pour impression
    // Pour un vrai PDF, il faudrait utiliser jsPDF ou html2pdf
    const htmlContent = this.generatePDFHTML(transactions, columns);
    const blob = new Blob([htmlContent], { type: 'text/html' });
    this.downloadBlob(blob, 'pdf');
  }

  private generatePDFHTML(transactions: Transaction[], columns: string[]): string {
    const headers = this.getColumnLabels(columns);
    const rows = transactions.map(t => this.extractRowData(t, columns));

    return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Export Transactions Fajma</title>
  <style>
    body { font-family: Arial, sans-serif; padding: 20px; }
    h1 { color: #66BB6A; text-align: center; }
    table { width: 100%; border-collapse: collapse; margin-top: 20px; }
    th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
    th { background-color: #66BB6A; color: white; font-weight: bold; }
    tr:nth-child(even) { background-color: #f2f2f2; }
    .footer { margin-top: 20px; text-align: center; color: #666; font-size: 0.9em; }
  </style>
</head>
<body>
  <h1>📊 Export des Transactions - Fajma</h1>
  <p><strong>Date d'export:</strong> ${new Date().toLocaleString('fr-FR')}</p>
  <p><strong>Nombre de transactions:</strong> ${transactions.length}</p>

  <table>
    <thead>
      <tr>${headers.map(h => `<th>${h}</th>`).join('')}</tr>
    </thead>
    <tbody>
      ${rows.map(row => `<tr>${row.map(cell => `<td>${cell}</td>`).join('')}</tr>`).join('')}
    </tbody>
  </table>

  <div class="footer">
    <p>© ${new Date().getFullYear()} Fajma - Plateforme de gestion des transactions</p>
  </div>
</body>
</html>
    `;
  }

  private getColumnLabels(columns: string[]): string[] {
    return columns.map(key => {
      const col = this.availableColumns.find(c => c.key === key);
      return col ? col.label : key;
    });
  }

  private extractRowData(transaction: Transaction, columns: string[]): string[] {
    return columns.map(key => {
      switch (key) {
        case 'transaction_uid':
          return transaction.transaction_uid || '';
        case 'date':
          return new Date(transaction.transaction_date).toLocaleDateString('fr-FR');
        case 'user':
          return transaction.user
            ? `${transaction.user.first_name} ${transaction.user.last_name}`
            : 'N/A';
        case 'type':
          return transaction.transactionType?.display_name || transaction.transactionType?.name || '';
        case 'amount':
          return transaction.amount.toLocaleString('fr-FR') + ' FCFA';
        case 'status':
          return transaction.paymentStatus?.display_name || transaction.paymentStatus?.name || '';
        case 'description':
          return transaction.description || '';
        case 'previous_balance':
          return transaction.previous_balance.toLocaleString('fr-FR') + ' FCFA';
        case 'current_balance':
          return transaction.current_balance.toLocaleString('fr-FR') + ' FCFA';
        case 'payment_mean':
          return transaction.paymentMean?.paymentType?.display_name || '';
        case 'provider':
          return transaction.provider?.structure_name || '';
        case 'card_number':
          return transaction.card?.card_number || '';
        default:
          return '';
      }
    });
  }

  private escapeCSV(value: any): string {
    if (value === null || value === undefined) return '';
    const str = String(value);
    return str.replace(/"/g, '""');
  }

  private downloadBlob(blob: Blob, format: ExportFormat): void {
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;

    const extension = format === 'excel' ? 'xlsx' : format;
    const timestamp = new Date().toISOString().split('T')[0];
    link.download = `transactions_fajma_${timestamp}.${extension}`;

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
  }

  private formatDate(date: Date): string {
    if (!date) return '';
    const d = new Date(date);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  close(): void {
    this.dialogRef.close();
  }

  get hasSelectedTransactions(): boolean {
    return this.data.selectedTransactions && this.data.selectedTransactions.length > 0;
  }

  get selectedCount(): number {
    return this.data.selectedTransactions?.length || 0;
  }

  get totalCount(): number {
    return this.data.transactions?.length || 0;
  }

  get selectedColumnsCount(): number {
    return this.availableColumns.filter(col => col.selected).length;
  }
}
