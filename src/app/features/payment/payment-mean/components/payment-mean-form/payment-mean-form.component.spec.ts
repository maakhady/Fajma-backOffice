import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PaymentMeanFormComponent } from './payment-mean-form.component';

describe('PaymentMeanFormComponent', () => {
  let component: PaymentMeanFormComponent;
  let fixture: ComponentFixture<PaymentMeanFormComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PaymentMeanFormComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(PaymentMeanFormComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
