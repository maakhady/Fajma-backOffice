import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ProviderValidationComponent } from './provider-validation.component';

describe('ProviderValidationComponent', () => {
  let component: ProviderValidationComponent;
  let fixture: ComponentFixture<ProviderValidationComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProviderValidationComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ProviderValidationComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
