import { ComponentFixture, TestBed } from '@angular/core/testing';

import { GatewaySelectionDialogComponent } from './gateway-selection-dialog.component';

describe('GatewaySelectionDialogComponent', () => {
  let component: GatewaySelectionDialogComponent;
  let fixture: ComponentFixture<GatewaySelectionDialogComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [GatewaySelectionDialogComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(GatewaySelectionDialogComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
