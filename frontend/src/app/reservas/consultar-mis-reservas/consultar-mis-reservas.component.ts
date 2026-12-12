import { Dialog } from '@angular/cdk/dialog';
import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { DialogoMensajeComponent, opcionesDialogoMensaje } from '../../compartido/dialogo-mensaje/dialogo-mensaje.component';
import { formatearFecha, formatearFechaLarga, formatearHora } from '../../compartido/formato-fecha';
import { MSG } from '../../compartido/messages';
import { DatoConfirmacion, SbConfirmDialogComponent } from '../../compartido/ui/sb-confirm-dialog/sb-confirm-dialog.component';
import { SbEmptyStateComponent } from '../../compartido/ui/sb-empty-state/sb-empty-state.component';
import { SbMessageComponent } from '../../compartido/ui/sb-message/sb-message.component';
import { EstadoReserva, SbStatusChipComponent } from '../../compartido/ui/sb-status-chip/sb-status-chip.component';
import { textoDeMensaje } from '../../compartido/validacion/validation-messages';
import { esReservaPasada } from '../../compartido/validacion/validators';
import { Reserva } from '../reserva.model';
import { ReservaService } from '../reserva.service';

@Component({
  selector: 'app-consultar-mis-reservas',
  imports: [SbConfirmDialogComponent, SbEmptyStateComponent, SbMessageComponent, SbStatusChipComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './consultar-mis-reservas.component.html',
  styleUrl: './consultar-mis-reservas.component.css',
})
export class ConsultarMisReservasComponent implements OnInit {
  private readonly reservaService = inject(ReservaService);
  private readonly router = inject(Router);
  private readonly dialog = inject(Dialog);

  protected readonly reservas = signal<Reserva[]>([]);
  protected readonly cargando = signal(true);
  protected readonly error = signal(false);
  protected readonly confirmando = signal(false);
  protected readonly cancelando = signal(false);
  protected readonly reservaACancelar = signal<Reserva | null>(null);
  protected datosConfirmacion: DatoConfirmacion[] = [];

  protected readonly textoError = MSG.comunes.errorCarga;
  protected readonly textoVacioTitulo = MSG.reserva.sinReservasTitulo;
  protected readonly textoVacio = MSG.reserva.sinReservasTexto;
  protected readonly textoConfirmarCancelar = MSG.reserva.confirmarCancelar;

  ngOnInit(): void {
    this.reservaService.listarMisReservas().subscribe({
      next: (datos) => {
        this.reservas.set(datos);
        this.cargando.set(false);
      },
      error: () => {
        this.cargando.set(false);
        this.error.set(true);
      },
    });
  }

  protected estado(reserva: Reserva): EstadoReserva {
    return reserva.estado === 'CANCELADA' ? 'Cancelada' : 'Activa';
  }

  protected esFinalizada(reserva: Reserva): boolean {
    return reserva.estado === 'ACTIVA' && esReservaPasada(reserva.fecha, reserva.horaInicio);
  }

  protected fecha(reserva: Reserva): string {
    return formatearFecha(reserva.fecha);
  }

  protected horario(reserva: Reserva): string {
    return `De ${formatearHora(reserva.horaInicio)} a ${formatearHora(reserva.horaFin)}`;
  }

  /** Aceptar el aviso de error lo cierra. */
  protected aceptarError(): void {
    this.error.set(false);
  }

  protected irACrearReserva(): void {
    this.router.navigateByUrl('/reservas/nueva');
  }

  protected solicitarCancelacion(reserva: Reserva): void {
    if (this.cancelando() || this.confirmando() || reserva.estado !== 'ACTIVA') return;
    if (esReservaPasada(reserva.fecha, reserva.horaInicio)) {
      this.dialog.open(DialogoMensajeComponent, opcionesDialogoMensaje({ titulo: MSG.reserva.pasadaNoCancelable }));
      return;
    }
    this.reservaACancelar.set(reserva);
    this.datosConfirmacion = [
      { etiqueta: 'Espacio', valor: reserva.espacioNombre },
      { etiqueta: 'Fecha', valor: formatearFechaLarga(reserva.fecha) },
      { etiqueta: 'Horario', valor: `${formatearHora(reserva.horaInicio)} a ${formatearHora(reserva.horaFin)}` },
      { etiqueta: 'Asistentes', valor: String(reserva.asistentes) },
    ];
    this.confirmando.set(true);
  }

  protected rechazarCancelacion(): void {
    this.confirmando.set(false);
    this.reservaACancelar.set(null);
  }

  protected confirmarCancelacion(): void {
    const reserva = this.reservaACancelar();
    this.confirmando.set(false);
    if (!reserva) return;
    this.cancelando.set(true);
    this.reservaService.cancelarReserva(reserva.id).subscribe({
      next: (actualizada) => {
        this.cancelando.set(false);
        this.reservaACancelar.set(null);
        const ref = this.dialog.open(
          DialogoMensajeComponent,
          opcionesDialogoMensaje({ titulo: MSG.reserva.cancelada, tipo: 'exito' }),
        );
        ref.closed.subscribe(() => {
          this.reservas.update((lista) => lista.map((r) => (r.id === actualizada.id ? actualizada : r)));
        });
      },
      error: (error: unknown) => {
        this.cancelando.set(false);
        this.reservaACancelar.set(null);
        const http = error instanceof HttpErrorResponse ? error : null;
        let titulo: string = MSG.comunes.errorServidor;
        if (http?.status === 403) {
          titulo = MSG.espacio.sinPermiso;
        } else if (http && (http.status === 400 || http.status === 404 || http.status === 409)) {
          titulo = textoDeMensaje(http.error?.mensaje);
        }
        this.dialog.open(DialogoMensajeComponent, opcionesDialogoMensaje({ titulo }));
      },
    });
  }
}
