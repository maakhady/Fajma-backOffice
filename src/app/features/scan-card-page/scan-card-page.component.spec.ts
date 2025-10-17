import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ScanCardPageComponent } from './scan-card-page.component';

describe('ScanCardPageComponent', () => {
  let component: ScanCardPageComponent;
  let fixture: ComponentFixture<ScanCardPageComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ScanCardPageComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ScanCardPageComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
