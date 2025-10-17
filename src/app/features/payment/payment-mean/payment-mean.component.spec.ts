import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PaymentMeanComponent } from './payment-mean.component';

describe('PaymentMeanComponent', () => {
  let component: PaymentMeanComponent;
  let fixture: ComponentFixture<PaymentMeanComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PaymentMeanComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(PaymentMeanComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
