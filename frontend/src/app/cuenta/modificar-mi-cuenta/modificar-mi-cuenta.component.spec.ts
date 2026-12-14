import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { ModificarMiCuentaComponent } from './modificar-mi-cuenta.component';

describe('ModificarMiCuentaComponent', () => {
  let fixture: ComponentFixture<ModificarMiCuentaComponent>;
  let http: HttpTestingController;
  let el: HTMLElement;

  const cuentaInicial = {
    nombre: 'María Pérez',
    cedula: '12345678',
    correo: 'maria@ucab.edu.ve',
    telefono: '04141234567',
    rol: 'MIEMBRO' as const,
  };

  const campo = (id: string) => el.querySelector<HTMLInputElement>('#' + id)!;
  const escribir = (id: string, valor: string) => {
    const c = campo(id);
    c.value = valor;
    c.dispatchEvent(new Event('input'));
  };
  const enviar = () => el.querySelector<HTMLFormElement>('form')!.dispatchEvent(new Event('submit'));
  const modalMensaje = () => document.querySelector('sb-dialogo-mensaje');
  const modalConfirmar = () =>
    Array.from(document.querySelectorAll('.sb-modal-panel')).find(
      (panel) => !panel.querySelector('sb-dialogo-mensaje'),
    ) ?? null;

  const cargarCuenta = async () => {
    http.expectOne('/api/cuenta').flush(cuentaInicial);
    await fixture.whenStable();
  };

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [ModificarMiCuentaComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    fixture = TestBed.createComponent(ModificarMiCuentaComponent);
    http = TestBed.inject(HttpTestingController);
    el = fixture.nativeElement;
    document.body.appendChild(el);
    fixture.detectChanges();
  });

  afterEach(() => {
    fixture.destroy();
    document.querySelectorAll('.cdk-overlay-container').forEach((c) => (c.innerHTML = ''));
    http.verify();
    el.remove();
  });

  it('precarga el telefono y muestra nombre, cedula y correo solo como lectura', async () => {
    await cargarCuenta();

    expect(campo('telefono').value).toBe('04141234567');
    expect(el.textContent).toContain('María Pérez');
    expect(el.textContent).toContain('12345678');
    expect(el.textContent).toContain('maria@ucab.edu.ve');
    expect(el.querySelector('#nombre')).toBeNull();
    expect(el.querySelector('#cedula')).toBeNull();
    expect(el.querySelector('#correo')).toBeNull();
  });

  it('avisa si no hubo cambios y no llama al servidor', async () => {
    await cargarCuenta();
    enviar();
    await fixture.whenStable();

    expect(modalMensaje()?.textContent).toContain('No realizaste cambios en tu cuenta');
    http.expectNone('/api/cuenta');
  });

  it('valida telefono invalido y no abre confirmacion', async () => {
    await cargarCuenta();
    escribir('telefono', '0414-12');
    enviar();
    await fixture.whenStable();

    expect(modalMensaje()?.textContent).toContain('Datos proporcionados incorrectos');
    expect(modalConfirmar()).toBeNull();
    http.expectNone('/api/cuenta');
  });

  it('pide confirmacion Si/No; responder No conserva los datos sin enviar PUT', async () => {
    await cargarCuenta();
    escribir('telefono', '0424-9876543');
    enviar();
    await fixture.whenStable();

    const dialogo = modalConfirmar()!;
    expect(dialogo.textContent).toContain('¿Confirmas la modificación de tu cuenta?');
    expect(dialogo.textContent).toContain('04249876543');
    expect(dialogo.textContent).toContain('Sin cambios');

    const btnNo = Array.from(dialogo.querySelectorAll('button')).find((b) => b.textContent?.trim() === 'No')!;
    btnNo.click();
    await fixture.whenStable();

    expect(modalConfirmar()).toBeNull();
    expect(campo('telefono').value).toBe('0424-9876543');
    http.expectNone('/api/cuenta');
  });

  it('al confirmar con Si envia PUT, muestra exito con Aceptar y vuelve a Mi cuenta', async () => {
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    await cargarCuenta();
    escribir('telefono', '0424-9876543');
    enviar();
    await fixture.whenStable();

    const btnSi = Array.from(modalConfirmar()!.querySelectorAll('button')).find((b) => b.textContent?.trim() === 'Sí')!;
    btnSi.click();
    await fixture.whenStable();

    const req = http.expectOne((r) => r.method === 'PUT' && r.url === '/api/cuenta');
    expect(req.request.body).toEqual({ telefono: '04249876543' });
    req.flush({ ...cuentaInicial, telefono: '04249876543' });
    await fixture.whenStable();

    const banner = el.querySelector('sb-message');
    expect(banner?.textContent).toContain('La cuenta se ha modificado exitosamente');
    banner!.querySelector<HTMLButtonElement>('button')!.click();
    expect(navegar).toHaveBeenCalledWith('/mi-cuenta');
  });

  it('valida cambio de clave opcional y muestra error del servidor si la clave actual es incorrecta', async () => {
    await cargarCuenta();
    escribir('claveActual', 'ClaveMala123');
    escribir('claveNueva', 'ClaveNueva123');
    escribir('confirmarClave', 'ClaveNueva123');
    enviar();
    await fixture.whenStable();

    const btnSi = Array.from(modalConfirmar()!.querySelectorAll('button')).find((b) => b.textContent?.trim() === 'Sí')!;
    btnSi.click();
    await fixture.whenStable();

    const req = http.expectOne((r) => r.method === 'PUT' && r.url === '/api/cuenta');
    expect(req.request.body).toEqual({
      telefono: '04141234567',
      claveActual: 'ClaveMala123',
      claveNueva: 'ClaveNueva123',
    });
    req.flush(
      { mensaje: 'clave_actual_incorrecta', campos: { claveActual: 'clave_actual_incorrecta' } },
      { status: 400, statusText: 'Bad Request' },
    );
    await fixture.whenStable();

    expect(modalMensaje()?.textContent).toContain('La contraseña actual es incorrecta');
    expect(el.querySelector('#claveActual-error')?.textContent).toContain('La contraseña actual es incorrecta');
  });

  it('rechaza cambiar la contraseña por la misma contraseña actual', async () => {
    await cargarCuenta();
    escribir('claveActual', '12345678');
    escribir('claveNueva', '12345678');
    escribir('confirmarClave', '12345678');
    await fixture.whenStable();

    expect(el.querySelector('#claveNueva-error')?.textContent).toContain(
      'La nueva contraseña debe ser diferente a la actual',
    );

    enviar();
    await fixture.whenStable();

    expect(modalMensaje()?.textContent).toContain('Datos proporcionados incorrectos');
    expect(modalConfirmar()).toBeNull();
    http.expectNone('/api/cuenta');
  });
});