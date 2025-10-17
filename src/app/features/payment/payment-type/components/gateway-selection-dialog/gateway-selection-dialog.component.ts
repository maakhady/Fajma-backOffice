// src/app/features/payment-types/components/gateway-selection-dialog/gateway-selection-dialog.component.ts
import { Component } from '@angular/core';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-gateway-selection-dialog',
  standalone: true,
  imports: [CommonModule, MatDialogModule, MatButtonModule, MatIconModule],
  templateUrl: './gateway-selection-dialog.component.html',
  styleUrls: ['./gateway-selection-dialog.component.css']
})
export class GatewaySelectionDialogComponent {}