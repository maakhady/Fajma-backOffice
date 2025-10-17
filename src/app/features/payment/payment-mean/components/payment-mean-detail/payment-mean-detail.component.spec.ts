import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PaymentMeanDetailComponent } from './payment-mean-detail.component';

describe('PaymentMeanDetailComponent', () => {
  let component: PaymentMeanDetailComponent;
  let fixture: ComponentFixture<PaymentMeanDetailComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PaymentMeanDetailComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(PaymentMeanDetailComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
