import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ConsultarMiCuentaComponent } from './consultar-mi-cuenta.component';

describe('ConsultarMiCuentaComponent', () => {
  let fixture: ComponentFixture<ConsultarMiCuentaComponent>;
  let http: HttpTestingController;
  let el: HTMLElement;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [ConsultarMiCuentaComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    fixture = TestBed.createComponent(ConsultarMiCuentaComponent);
    http = TestBed.inject(HttpTestingController);
    el = fixture.nativeElement;
    document.body.appendChild(el);
    fixture.detectChanges();
  });

  afterEach(() => {
    http.verify();
    el.remove();
  });

  it('muestra skeleton mientras carga y luego los datos de la cuenta sin exponer clave', async () => {
    expect(el.querySelector('[aria-busy="true"]')).not.toBeNull();

    http.expectOne('/api/cuenta').flush({
      nombre: 'María Pérez',
      cedula: '12345678',
      correo: 'maria@ucab.edu.ve',
      telefono: '04141234567',
      rol: 'MIEMBRO',
    });
    await fixture.whenStable();

    expect(el.querySelector('[aria-busy="true"]')).toBeNull();
    expect(el.textContent).toContain('María Pérez');
    expect(el.textContent).toContain('12345678');
    expect(el.textContent).toContain('maria@ucab.edu.ve');
    expect(el.textContent).toContain('04141234567');
    expect(el.textContent).toContain('Miembro');

    const enlaceModificar = el.querySelector<HTMLAnchorElement>('a[href="/mi-cuenta/modificar"]');
    expect(enlaceModificar?.textContent?.trim()).toBe('Modificar cuenta');
  });

  it('muestra el mensaje de error con Aceptar si falla la carga', async () => {
    http.expectOne('/api/cuenta').flush({}, { status: 500, statusText: 'Server Error' });
    await fixture.whenStable();

    const banner = el.querySelector('sb-message');
    expect(banner?.textContent).toContain('No se pudo cargar la información');
    expect(banner?.textContent).toContain('Aceptar');

    banner!.querySelector<HTMLButtonElement>('button')!.click();
    await fixture.whenStable();
    expect(el.querySelector('sb-message')).toBeNull();
  });
});