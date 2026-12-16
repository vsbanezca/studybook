import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, UrlTree, provideRouter } from '@angular/router';
import { MSG } from '../../compartido/messages';
import { authGuard } from '../../core/auth.guard';
import { SesionService } from '../../core/sesion.service';
import { ConsultarMiCuentaComponent } from './consultar-mi-cuenta.component';

describe('ConsultarMiCuentaComponent', () => {
  let fixture: ComponentFixture<ConsultarMiCuentaComponent>;
  let http: HttpTestingController;
  let sesion: SesionService;
  let router: Router;
  let el: HTMLElement;

  const crearComponente = () => {
    fixture = TestBed.createComponent(ConsultarMiCuentaComponent);
    el = fixture.nativeElement;
    document.body.appendChild(el);
    fixture.detectChanges();
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [ConsultarMiCuentaComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
    sesion = TestBed.inject(SesionService);
    router = TestBed.inject(Router);
  });

  afterEach(() => {
    http.verify();
    el?.remove();
  });

  it('muestra skeleton de 5 campos mientras carga y luego renderiza los datos de Miembro sin exponer clave', async () => {
    sesion.establecer({ nombre: 'María Pérez', correo: 'maria@ucab.edu.ve', rol: 'MIEMBRO' });
    crearComponente();

    const skeleton = el.querySelector('[aria-busy="true"]');
    expect(skeleton).not.toBeNull();
    expect(skeleton?.querySelectorAll('.dato-item').length).toBe(5);

    http.expectOne('/api/cuenta').flush({
      nombre: 'María Pérez',
      cedula: '12345678',
      correo: 'maria@ucab.edu.ve',
      telefono: '04141234567',
      rol: 'MIEMBRO',
    });
    await fixture.whenStable();

    expect(el.querySelector('[aria-busy="true"]')).toBeNull();

    const etiquetas = [...el.querySelectorAll('.dato-etiqueta')].map((nodo) => nodo.textContent?.trim());
    expect(etiquetas).toEqual(['Nombre completo', 'Cédula', 'Correo institucional', 'Teléfono', 'Rol']);

    expect(el.textContent).toContain('María Pérez');
    expect(el.textContent).toContain('12345678');
    expect(el.textContent).toContain('maria@ucab.edu.ve');
    expect(el.textContent).toContain('04141234567');
    expect(el.textContent).toContain('Miembro');
    expect(el.textContent?.toLowerCase()).not.toContain('clave');

    const enlaceModificar = el.querySelector<HTMLAnchorElement>('a[href="/mi-cuenta/modificar"]');
    expect(enlaceModificar?.textContent?.trim()).toBe('Modificar cuenta');
  });

  it('renderiza correctamente los datos de un Administrador', async () => {
    sesion.establecer({ nombre: 'Carlos Admin', correo: 'carlos@ucab.edu.ve', rol: 'ADMINISTRADOR' });
    crearComponente();

    http.expectOne('/api/cuenta').flush({
      nombre: 'Carlos Admin',
      cedula: '87654321',
      correo: 'carlos@ucab.edu.ve',
      telefono: '+58 412-9876543',
      rol: 'ADMINISTRADOR',
    });
    await fixture.whenStable();

    expect(el.textContent).toContain('Carlos Admin');
    expect(el.textContent).toContain('87654321');
    expect(el.textContent).toContain('carlos@ucab.edu.ve');
    expect(el.textContent).toContain('+584129876543');
    expect(el.querySelector('.chip-rol')?.textContent?.trim()).toBe('Administrador');
    expect(sesion.usuario()).toEqual({
      nombre: 'Carlos Admin',
      correo: 'carlos@ucab.edu.ve',
      rol: 'ADMINISTRADOR',
    });
  });

  it('renderiza correctamente una cuenta precargada de Administrador sin cedula ni telefono', async () => {
    sesion.establecer({ nombre: 'Administrador', correo: 'admin@studybook.dev', rol: 'ADMINISTRADOR' });
    crearComponente();

    http.expectOne('/api/cuenta').flush({
      nombre: 'Administrador',
      cedula: '',
      correo: 'admin@studybook.dev',
      telefono: '',
      rol: 'ADMINISTRADOR',
    });
    await fixture.whenStable();

    expect(el.querySelector('sb-message')).toBeNull();
    expect(el.textContent).toContain('Administrador');
    expect(el.textContent).toContain('admin@studybook.dev');
    expect(el.textContent).toContain('No registrada');
    expect(el.textContent).toContain('No registrado');
    expect(el.querySelector('.chip-rol')?.textContent?.trim()).toBe('Administrador');
  });

  it('redirige a /iniciar-sesion en authGuard y en el componente cuando no hay sesion sin consultar el API', async () => {
    const resultadoGuard = TestBed.runInInjectionContext(() => authGuard({} as never, {} as never));
    expect(resultadoGuard instanceof UrlTree ? router.serializeUrl(resultadoGuard) : resultadoGuard).toBe(
      '/iniciar-sesion',
    );

    const navigateSpy = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    crearComponente();
    await fixture.whenStable();

    http.expectNone('/api/cuenta');
    expect(navigateSpy).toHaveBeenCalledWith('/iniciar-sesion');
  });

  it('muestra error con Aceptar y no renderiza tarjeta si el servidor responde datos incompletos o invalidos', async () => {
    sesion.establecer({ nombre: 'María Pérez', correo: 'maria@ucab.edu.ve', rol: 'MIEMBRO' });
    crearComponente();

    http.expectOne('/api/cuenta').flush({
      nombre: '',
      cedula: '12345678',
      correo: 'correo-invalido',
      telefono: '123',
      rol: 'INVITADO',
    });
    await fixture.whenStable();

    const banner = el.querySelector('sb-message');
    expect(banner?.textContent).toContain(MSG.comunes.errorCarga);
    expect(banner?.textContent).toContain(MSG.comunes.aceptar);
    expect(el.querySelector('.datos-grid')).toBeNull();
  });

  it('muestra errorCarga ante 500, permite aceptar y reintentar con Intentar de nuevo', async () => {
    sesion.establecer({ nombre: 'María Pérez', correo: 'maria@ucab.edu.ve', rol: 'MIEMBRO' });
    crearComponente();

    http.expectOne('/api/cuenta').flush({}, { status: 500, statusText: 'Server Error' });
    await fixture.whenStable();

    const banner = el.querySelector('sb-message');
    expect(banner?.textContent).toContain(MSG.comunes.errorCarga);
    expect(banner?.textContent).toContain(MSG.comunes.aceptar);

    banner!.querySelector<HTMLButtonElement>('button')!.click();
    await fixture.whenStable();
    expect(el.querySelector('sb-message')).toBeNull();

    const botonReintentar = [...el.querySelectorAll('button')].find((b) =>
      b.textContent?.includes('Intentar de nuevo'),
    );
    expect(botonReintentar).toBeDefined();

    botonReintentar!.click();
    await fixture.whenStable();

    http.expectOne('/api/cuenta').flush({
      nombre: 'María Pérez',
      cedula: '12345678',
      correo: 'maria@ucab.edu.ve',
      telefono: '04141234567',
      rol: 'MIEMBRO',
    });
    await fixture.whenStable();

    expect(el.textContent).toContain('María Pérez');
    expect(el.querySelector('.datos-grid')).not.toBeNull();
  });

  it('muestra errorServidor ante fallo de red (status 0)', async () => {
    sesion.establecer({ nombre: 'María Pérez', correo: 'maria@ucab.edu.ve', rol: 'MIEMBRO' });
    crearComponente();

    http.expectOne('/api/cuenta').error(new ProgressEvent('error'));
    await fixture.whenStable();

    const banner = el.querySelector('sb-message');
    expect(banner?.textContent).toContain(MSG.comunes.errorServidor);
    expect(banner?.textContent).toContain(MSG.comunes.aceptar);
  });

  it('limpia sesion, muestra sesionRequerida ante 401 y redirige a /iniciar-sesion al pulsar Aceptar', async () => {
    sesion.establecer({ nombre: 'María Pérez', correo: 'maria@ucab.edu.ve', rol: 'MIEMBRO' });
    const navigateSpy = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    crearComponente();

    http.expectOne('/api/cuenta').flush({}, { status: 401, statusText: 'Unauthorized' });
    await fixture.whenStable();

    expect(sesion.autenticado()).toBe(false);
    const banner = el.querySelector('sb-message');
    expect(banner?.textContent).toContain(MSG.comunes.sesionRequerida);
    expect(banner?.textContent).toContain(MSG.comunes.aceptar);

    banner!.querySelector<HTMLButtonElement>('button')!.click();
    await fixture.whenStable();

    expect(navigateSpy).toHaveBeenCalledWith('/iniciar-sesion');
  });

  it('muestra banner de exito si llega con mensajeExito en el estado de navegacion y lo oculta al pulsar Aceptar', async () => {
    sesion.establecer({ nombre: 'María Pérez', correo: 'maria@ucab.edu.ve', rol: 'MIEMBRO' });
    history.replaceState({ mensajeExito: MSG.cuenta.modificada }, '');
    crearComponente();

    http.expectOne('/api/cuenta').flush({
      nombre: 'María Pérez',
      cedula: '12345678',
      correo: 'maria@ucab.edu.ve',
      telefono: '04249876543',
      rol: 'MIEMBRO',
    });
    await fixture.whenStable();

    const banner = el.querySelector('sb-message');
    expect(banner?.textContent).toContain(MSG.cuenta.modificada);
    expect(banner?.textContent).toContain(MSG.comunes.aceptar);

    banner!.querySelector<HTMLButtonElement>('button')!.click();
    await fixture.whenStable();
    expect(el.querySelector('sb-message')).toBeNull();
  });
});