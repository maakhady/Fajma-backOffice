import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ProviderStatsComponent } from './provider-stats.component';

describe('ProviderStatsComponent', () => {
  let component: ProviderStatsComponent;
  let fixture: ComponentFixture<ProviderStatsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProviderStatsComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ProviderStatsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
