import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PaymentMeanListComponent } from './payment-mean-list.component';

describe('PaymentMeanListComponent', () => {
  let component: PaymentMeanListComponent;
  let fixture: ComponentFixture<PaymentMeanListComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PaymentMeanListComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(PaymentMeanListComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
