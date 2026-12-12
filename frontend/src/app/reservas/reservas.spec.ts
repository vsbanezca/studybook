import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { ConsultarMisReservasComponent } from './consultar-mis-reservas/consultar-mis-reservas.component';
import { Reserva } from './reserva.model';
import { ReservaService } from './reserva.service';

const RESERVA: Reserva = {
  id: 1,
  codigo: 'RES-000001',
  espacioId: 1,
  espacioNombre: 'Sala de estudio 1',
  ubicacion: 'Biblioteca',
  fecha: '2030-11-16',
  horaInicio: '14:00',
  horaFin: '15:30',
  asistentes: 4,
  estado: 'ACTIVA',
};

const RESERVA_PASADA: Reserva = {
  ...RESERVA,
  id: 3,
  codigo: 'RES-000003',
  fecha: '2020-01-10',
  horaInicio: '08:00',
  horaFin: '09:00',
};

function montar() {
  TestBed.configureTestingModule({
    imports: [ConsultarMisReservasComponent],
    providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
  });
  const fixture = TestBed.createComponent(ConsultarMisReservasComponent);
  document.body.appendChild(fixture.nativeElement);
  return { fixture, http: TestBed.inject(HttpTestingController), el: fixture.nativeElement as HTMLElement };
}

afterEach(() => document.querySelectorAll('app-consultar-mis-reservas').forEach((n) => n.remove()));

describe('ReservaService', () => {
  it('lista mis reservas con GET /api/reservas/mias', () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    let recibido: Reserva[] = [];
    TestBed.inject(ReservaService).listarMisReservas().subscribe((r) => (recibido = r));
    const req = TestBed.inject(HttpTestingController).expectOne('/api/reservas/mias');
    expect(req.request.method).toBe('GET');
    req.flush([RESERVA]);
    expect(recibido).toEqual([RESERVA]);
  });

  it('cancela una reserva con PATCH /api/reservas/{id}/cancelar', () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    let recibido: Reserva | undefined;
    TestBed.inject(ReservaService).cancelarReserva(1).subscribe((r) => (recibido = r));
    const req = TestBed.inject(HttpTestingController).expectOne('/api/reservas/1/cancelar');
    expect(req.request.method).toBe('PATCH');
    const cancelada: Reserva = { ...RESERVA, estado: 'CANCELADA' };
    req.flush(cancelada);
    expect(recibido).toEqual(cancelada);
  });
});

describe('ConsultarMisReservasComponent', () => {
  it('muestra cada reserva con su estado, fecha y horario, sin separador | ni emojis', async () => {
    const { fixture, http, el } = montar();
    fixture.detectChanges();
    http.expectOne('/api/reservas/mias').flush([RESERVA, { ...RESERVA, id: 2, estado: 'CANCELADA' }]);
    await fixture.whenStable();
    expect(el.querySelectorAll('li.tarjeta').length).toBe(2);
    expect(el.textContent).toContain('Sala de estudio 1');
    expect(el.textContent).toContain('Código RES-000001');
    expect(el.textContent).toContain('Código RES-000001');
    expect(el.textContent).toContain('Activa');
    expect(el.textContent).toContain('Cancelada');
    expect(el.textContent).toContain('De 14:00 a 15:30');
    expect(el.textContent).toContain('4 asistentes');
    expect(el.textContent).not.toContain('|');
    expect(el.textContent).not.toMatch(/\p{Extended_Pictographic}/u);
  });

  it('sin reservas muestra el estado vacio con mensaje', async () => {
    const { fixture, http, el } = montar();
    fixture.detectChanges();
    http.expectOne('/api/reservas/mias').flush([]);
    await fixture.whenStable();
    expect(el.querySelector('sb-empty-state')?.textContent).toContain('Aún no tienes reservas');
    expect(el.querySelectorAll('li.tarjeta').length).toBe(0);
  });

  it('si falla la carga muestra el error con Aceptar y Aceptar lo cierra', async () => {
    const { fixture, http, el } = montar();
    fixture.detectChanges();
    http.expectOne('/api/reservas/mias').flush({}, { status: 500, statusText: 'Error' });
    await fixture.whenStable();
    const aviso = el.querySelector('sb-message')!;
    expect(aviso.textContent).toContain('No se pudo cargar la información');
    aviso.querySelector<HTMLButtonElement>('button')!.click();
    await fixture.whenStable();
    expect(el.querySelector('sb-message')).toBeNull();
  });

  it('Crear reserva navega a la pantalla de reserva', async () => {
    const { fixture, http, el } = montar();
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    fixture.detectChanges();
    http.expectOne('/api/reservas/mias').flush([RESERVA]);
    await fixture.whenStable();
    el.querySelector<HTMLButtonElement>('.encabezado button')!.click();
    expect(navegar).toHaveBeenCalledWith('/reservas/nueva');
  });

  it('muestra el boton Cancelar solo en reservas Activa', async () => {
    const { fixture, http, el } = montar();
    fixture.detectChanges();
    http.expectOne('/api/reservas/mias').flush([RESERVA, { ...RESERVA, id: 2, estado: 'CANCELADA' }]);
    await fixture.whenStable();
    const tarjetas = el.querySelectorAll('li.tarjeta');
    expect(tarjetas[0].querySelector('.acciones-tarjeta button')?.textContent?.trim()).toBe('Cancelar');
    expect(tarjetas[1].querySelector('.acciones-tarjeta button')).toBeNull();
  });

  it('si la reserva ya paso muestra chip Finalizada, boton Cancelar con aria-disabled y alerta con Aceptar sin abrir confirmacion ni llamar al backend', async () => {
    const { fixture, http, el } = montar();
    fixture.detectChanges();
    http.expectOne('/api/reservas/mias').flush([RESERVA_PASADA]);
    await fixture.whenStable();
    const tarjeta = el.querySelector('li.tarjeta')!;
    expect(tarjeta.textContent).toContain('Finalizada');
    expect(tarjeta.textContent).not.toContain('Activa');
    const botonCancelar = el.querySelector<HTMLButtonElement>('.acciones-tarjeta button')!;
    expect(botonCancelar.getAttribute('aria-disabled')).toBe('true');
    expect(botonCancelar.disabled).toBe(false);
    botonCancelar.click();
    await fixture.whenStable();
    const dialogo = document.querySelector('sb-dialogo-mensaje');
    expect(dialogo?.textContent).toContain('No se pueden cancelar reservas pasadas');
    expect(dialogo?.textContent).toContain('Aceptar');
    expect(document.querySelector('.sb-modal-panel h2')?.textContent).not.toContain('¿Deseas cancelar');
    http.expectNone('/api/reservas/3/cancelar');
    dialogo?.querySelector<HTMLButtonElement>('button')?.click();
    await fixture.whenStable();
  });

  it('si elige No en la confirmacion no llama al backend y mantiene la reserva Activa', async () => {
    const { fixture, http, el } = montar();
    fixture.detectChanges();
    http.expectOne('/api/reservas/mias').flush([RESERVA]);
    await fixture.whenStable();
    el.querySelector<HTMLButtonElement>('.acciones-tarjeta button')!.click();
    await fixture.whenStable();
    const panel = document.querySelector('.sb-modal-panel')!;
    expect(panel.textContent).toContain('¿Deseas cancelar esta reserva?');
    expect(panel.textContent).toContain('Sala de estudio 1');
    expect(panel.textContent).toContain('16 de noviembre de 2030');
    expect(panel.textContent).toContain('14:00 a 15:30');
    expect(panel.textContent).toContain('4');
    const botones = panel.querySelectorAll<HTMLButtonElement>('button');
    expect(botones[0].textContent?.trim()).toBe('No');
    botones[0].click();
    await fixture.whenStable();
    http.expectNone('/api/reservas/1/cancelar');
    expect(el.querySelector('li.tarjeta')?.textContent).toContain('Activa');
  });

  it('si elige Si cancela en backend, muestra exito con Aceptar y al aceptar actualiza la tarjeta a Cancelada', async () => {
    const { fixture, http, el } = montar();
    fixture.detectChanges();
    http.expectOne('/api/reservas/mias').flush([RESERVA]);
    await fixture.whenStable();
    el.querySelector<HTMLButtonElement>('.acciones-tarjeta button')!.click();
    await fixture.whenStable();
    const botones = document.querySelectorAll<HTMLButtonElement>('.sb-modal-panel button');
    expect(botones[1].textContent?.trim()).toBe('Sí');
    botones[1].click();
    const req = http.expectOne('/api/reservas/1/cancelar');
    expect(req.request.method).toBe('PATCH');
    req.flush({ ...RESERVA, estado: 'CANCELADA' });
    await fixture.whenStable();
    const exito = document.querySelector('sb-dialogo-mensaje')!;
    expect(exito.textContent).toContain('La reserva se ha cancelado exitosamente');
    exito.querySelector<HTMLButtonElement>('button')!.click();
    await fixture.whenStable();
    expect(el.querySelector('li.tarjeta')?.textContent).toContain('Cancelada');
    expect(el.querySelector('.acciones-tarjeta button')).toBeNull();
  });

  it('si el backend responde error al cancelar lo muestra en modal con Aceptar', async () => {
    const { fixture, http, el } = montar();
    fixture.detectChanges();
    http.expectOne('/api/reservas/mias').flush([RESERVA]);
    await fixture.whenStable();
    el.querySelector<HTMLButtonElement>('.acciones-tarjeta button')!.click();
    await fixture.whenStable();
    document.querySelectorAll<HTMLButtonElement>('.sb-modal-panel button')[1].click();
    http.expectOne('/api/reservas/1/cancelar').flush({ mensaje: 'reserva_pasada', campos: {} }, { status: 409, statusText: 'Conflict' });
    await fixture.whenStable();
    const error = document.querySelector('sb-dialogo-mensaje')!;
    expect(error.textContent).toContain('No se pueden cancelar reservas pasadas');
    error.querySelector<HTMLButtonElement>('button')!.click();
    await fixture.whenStable();
  });
});
