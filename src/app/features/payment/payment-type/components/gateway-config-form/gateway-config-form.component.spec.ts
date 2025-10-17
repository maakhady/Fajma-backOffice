import { ComponentFixture, TestBed } from '@angular/core/testing';

import { GatewayConfigFormComponent } from './gateway-config-form.component';

describe('GatewayConfigFormComponent', () => {
  let component: GatewayConfigFormComponent;
  let fixture: ComponentFixture<GatewayConfigFormComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [GatewayConfigFormComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(GatewayConfigFormComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
