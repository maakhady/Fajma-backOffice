import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ProvidersFajmaComponent } from './providers-fajma.component';

describe('ProvidersFajmaComponent', () => {
  let component: ProvidersFajmaComponent;
  let fixture: ComponentFixture<ProvidersFajmaComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProvidersFajmaComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ProvidersFajmaComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
