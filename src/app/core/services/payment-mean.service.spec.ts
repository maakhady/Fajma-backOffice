import { TestBed } from '@angular/core/testing';

import { PaymentMeanService } from './payment-mean.service';

describe('PaymentMeanService', () => {
  let service: PaymentMeanService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(PaymentMeanService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
