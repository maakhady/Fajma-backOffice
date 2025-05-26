import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ExportToolsComponent } from './export-tools.component';

describe('ExportToolsComponent', () => {
  let component: ExportToolsComponent;
  let fixture: ComponentFixture<ExportToolsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ExportToolsComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ExportToolsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
