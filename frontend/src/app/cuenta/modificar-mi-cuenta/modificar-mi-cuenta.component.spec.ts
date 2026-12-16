import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { MSG } from '../../compartido/messages';
import { SesionService } from '../../core/sesion.service';
import { CuentaDetalle } from '../cuenta.model';
import { ModificarMiCuentaComponent } from './modificar-mi-cuenta.component';

describe('ModificarMiCuentaComponent', () => {
  let fixture: ComponentFixture<ModificarMiCuentaComponent>;
  let http: HttpTestingController;
  let sesion: SesionService;
  let router: Router;
  let el: HTMLElement;

  const cuentaInicial: CuentaDetalle = {
    nombre: 'María Pérez',
    cedula: '12345678',
    correo: 'maria@ucab.edu.ve',
    telefono: '04141234567',
    rol: 'MIEMBRO',
  };

  const cuentaAdmin: CuentaDetalle = {
    nombre: 'Carlos Admin',
    cedula: '87654321',
    correo: 'carlos@ucab.edu.ve',
    telefono: '04129876543',
    rol: 'ADMINISTRADOR',
  };

  const campo = (id: string) => el.querySelector<HTMLInputElement>('#' + id)!;
  const escribir = (id: string, valor: string) => {
    const c = campo(id);
    c.value = valor;
    c.dispatchEvent(new Event('input'));
  };
  const enviar = () => el.querySelector<HTMLFormElement>('form')!.dispatchEvent(new Event('submit'));
  const banner = () => el.querySelector('sb-message');
  const botonAceptarBanner = () => banner()!.querySelector<HTMLButtonElement>('button')!;
  const modalConfirmar = () => document.querySelector('.sb-modal-panel');

  const crearComponente = () => {
    fixture = TestBed.createComponent(ModificarMiCuentaComponent);
    el = fixture.nativeElement;
    document.body.appendChild(el);
    fixture.detectChanges();
  };

  const cargarCuenta = async (datos: CuentaDetalle = cuentaInicial) => {
    http.expectOne('/api/cuenta').flush(datos);
    await fixture.whenStable();
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [ModificarMiCuentaComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
    sesion = TestBed.inject(SesionService);
    router = TestBed.inject(Router);
    sesion.establecer({ nombre: cuentaInicial.nombre, correo: cuentaInicial.correo, rol: cuentaInicial.rol });
    crearComponente();
  });

  afterEach(() => {
    fixture?.destroy();
    document.querySelectorAll('.cdk-overlay-container').forEach((c) => (c.innerHTML = ''));
    http.verify();
    el?.remove();
  });

  it('precarga el telefono, muestra campos inmutables en solo lectura y enlace Cancelar hacia /mi-cuenta', async () => {
    await cargarCuenta();

    expect(campo('telefono').value).toBe('04141234567');
    expect(el.textContent).toContain('María Pérez');
    expect(el.textContent).toContain('12345678');
    expect(el.textContent).toContain('maria@ucab.edu.ve');
    expect(el.querySelector('#nombre')).toBeNull();
    expect(el.querySelector('#cedula')).toBeNull();
    expect(el.querySelector('#correo')).toBeNull();

    const enlaceCancelar = el.querySelector<HTMLAnchorElement>('a[href="/mi-cuenta"].sb-btn-secundario');
    expect(enlaceCancelar?.textContent?.trim()).toBe('Cancelar');
  });

  it('redirige a /iniciar-sesion sin sesion sin consultar el API', async () => {
    await cargarCuenta();
    fixture.destroy();
    el.remove();

    sesion.limpiar();
    const navegar = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    crearComponente();
    await fixture.whenStable();

    http.expectNone('/api/cuenta');
    expect(navegar).toHaveBeenCalledWith('/iniciar-sesion');
  });

  it('avisa con banner sb-message si no hubo cambios y no llama al servidor', async () => {
    await cargarCuenta();
    enviar();
    await fixture.whenStable();

    expect(banner()?.textContent).toContain(MSG.cuenta.sinCambios);
    expect(banner()?.textContent).toContain(MSG.comunes.aceptar);
    botonAceptarBanner().click();
    await fixture.whenStable();
    expect(banner()).toBeNull();
    http.expectNone('/api/cuenta');
  });

  it('valida telefono invalido con sb-message, no abre confirmacion y enfoca el campo al aceptar', async () => {
    await cargarCuenta();
    escribir('telefono', '0414-12');
    enviar();
    await fixture.whenStable();

    expect(banner()?.textContent).toContain(MSG.comunes.datosInvalidos);
    expect(banner()?.textContent).toContain(MSG.cuenta.telefonoFormato);
    expect(modalConfirmar()).toBeNull();

    botonAceptarBanner().click();
    await fixture.whenStable();
    expect(banner()).toBeNull();
    expect(document.activeElement).toBe(campo('telefono'));
    http.expectNone('/api/cuenta');
  });

  it('valida nueva contraseña menor a 8 caracteres y contraseñas distintas con sb-message', async () => {
    await cargarCuenta();
    escribir('claveActual', 'ClaveActual1');
    escribir('claveNueva', '1234567');
    escribir('confirmarClave', 'Diferente1');
    enviar();
    await fixture.whenStable();

    expect(banner()?.textContent).toContain(MSG.comunes.datosInvalidos);
    expect(banner()?.textContent).toContain(MSG.cuenta.claveCorta);
    expect(banner()?.textContent).toContain(MSG.cuenta.clavesNoCoinciden);
    expect(modalConfirmar()).toBeNull();
    http.expectNone('/api/cuenta');
  });

  it('rechaza cambiar la contraseña por la misma contraseña actual', async () => {
    await cargarCuenta();
    escribir('claveActual', '12345678');
    escribir('claveNueva', '12345678');
    escribir('confirmarClave', '12345678');
    await fixture.whenStable();

    expect(el.querySelector('#claveNueva-error')?.textContent).toContain(MSG.cuenta.claveIgualActual);

    enviar();
    await fixture.whenStable();

    expect(banner()?.textContent).toContain(MSG.comunes.datosInvalidos);
    expect(banner()?.textContent).toContain(MSG.cuenta.claveIgualActual);
    expect(modalConfirmar()).toBeNull();
    http.expectNone('/api/cuenta');
  });

  it('pide confirmacion Si/No; responder No conserva los datos sin enviar PUT', async () => {
    await cargarCuenta();
    escribir('telefono', '0424-9876543');
    enviar();
    await fixture.whenStable();

    const dialogo = modalConfirmar()!;
    expect(dialogo.textContent).toContain(MSG.cuenta.confirmarModificacion);
    expect(dialogo.textContent).toContain('04249876543');
    expect(dialogo.textContent).toContain(MSG.cuenta.claveSinCambios);

    const btnNo = Array.from(dialogo.querySelectorAll('button')).find((b) => b.textContent?.trim() === 'No')!;
    btnNo.click();
    await fixture.whenStable();

    expect(modalConfirmar()).toBeNull();
    expect(campo('telefono').value).toBe('0424-9876543');
    http.expectNone('/api/cuenta');
  });

  it('al confirmar con Si envia PUT, actualiza SesionService y navega a /mi-cuenta con estado de exito para Miembro', async () => {
    const navegar = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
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

    expect(sesion.usuario()).toEqual({
      nombre: cuentaInicial.nombre,
      correo: cuentaInicial.correo,
      rol: 'MIEMBRO',
    });
    expect(navegar).toHaveBeenCalledWith('/mi-cuenta', { state: { mensajeExito: MSG.cuenta.modificada } });
  });

  it('al confirmar con Si envia PUT, actualiza SesionService y navega a /mi-cuenta con estado de exito para Administrador', async () => {
    await cargarCuenta();
    fixture.destroy();
    el.remove();

    sesion.establecer({ nombre: cuentaAdmin.nombre, correo: cuentaAdmin.correo, rol: cuentaAdmin.rol });
    const navegar = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    crearComponente();
    await cargarCuenta(cuentaAdmin);

    escribir('telefono', '0414-5556677');
    enviar();
    await fixture.whenStable();

    const btnSi = Array.from(modalConfirmar()!.querySelectorAll('button')).find((b) => b.textContent?.trim() === 'Sí')!;
    btnSi.click();
    await fixture.whenStable();

    const req = http.expectOne((r) => r.method === 'PUT' && r.url === '/api/cuenta');
    expect(req.request.body).toEqual({ telefono: '04145556677' });
    req.flush({ ...cuentaAdmin, telefono: '04145556677' });
    await fixture.whenStable();

    expect(sesion.usuario()).toEqual({
      nombre: cuentaAdmin.nombre,
      correo: cuentaAdmin.correo,
      rol: 'ADMINISTRADOR',
    });
    expect(navegar).toHaveBeenCalledWith('/mi-cuenta', { state: { mensajeExito: MSG.cuenta.modificada } });
  });

  it('muestra banner de error con Aceptar si el servidor responde 400 clave actual incorrecta', async () => {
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

    expect(banner()?.textContent).toContain(MSG.cuenta.claveActualIncorrecta);
    expect(banner()?.textContent).toContain(MSG.comunes.aceptar);
    expect(el.querySelector('#claveActual-error')?.textContent).toContain(MSG.cuenta.claveActualIncorrecta);
  });

  it('muestra banner errorServidor ante 500 al guardar', async () => {
    await cargarCuenta();
    escribir('telefono', '0424-9876543');
    enviar();
    await fixture.whenStable();

    const btnSi = Array.from(modalConfirmar()!.querySelectorAll('button')).find((b) => b.textContent?.trim() === 'Sí')!;
    btnSi.click();
    await fixture.whenStable();

    const req = http.expectOne((r) => r.method === 'PUT' && r.url === '/api/cuenta');
    req.flush({}, { status: 500, statusText: 'Server Error' });
    await fixture.whenStable();

    expect(banner()?.textContent).toContain(MSG.comunes.errorServidor);
    expect(banner()?.textContent).toContain(MSG.comunes.aceptar);
  });

  it('limpia sesion, muestra sesionRequerida ante 401 al guardar y redirige a /iniciar-sesion al pulsar Aceptar', async () => {
    const navegar = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    await cargarCuenta();
    escribir('telefono', '0424-9876543');
    enviar();
    await fixture.whenStable();

    const btnSi = Array.from(modalConfirmar()!.querySelectorAll('button')).find((b) => b.textContent?.trim() === 'Sí')!;
    btnSi.click();
    await fixture.whenStable();

    const req = http.expectOne((r) => r.method === 'PUT' && r.url === '/api/cuenta');
    req.flush({}, { status: 401, statusText: 'Unauthorized' });
    await fixture.whenStable();

    expect(sesion.autenticado()).toBe(false);
    expect(banner()?.textContent).toContain(MSG.comunes.sesionRequerida);
    expect(banner()?.textContent).toContain(MSG.comunes.aceptar);

    botonAceptarBanner().click();
    await fixture.whenStable();
    expect(navegar).toHaveBeenCalledWith('/iniciar-sesion');
  });

  it('muestra errorCarga si falla GET /api/cuenta y vuelve a /mi-cuenta al pulsar Aceptar', async () => {
    const navegar = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    http.expectOne('/api/cuenta').flush({}, { status: 500, statusText: 'Server Error' });
    await fixture.whenStable();

    expect(banner()?.textContent).toContain(MSG.comunes.errorCarga);
    expect(banner()?.textContent).toContain(MSG.comunes.aceptar);

    botonAceptarBanner().click();
    await fixture.whenStable();
    expect(navegar).toHaveBeenCalledWith('/mi-cuenta');
  });
});