import { Dialog } from '@angular/cdk/dialog';
import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, OnInit, computed, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { DialogoMensajeComponent, opcionesDialogoMensaje } from '../../compartido/dialogo-mensaje/dialogo-mensaje.component';
import { MSG } from '../../compartido/messages';
import { DatoConfirmacion, SbConfirmDialogComponent } from '../../compartido/ui/sb-confirm-dialog/sb-confirm-dialog.component';
import { SbEmptyStateComponent } from '../../compartido/ui/sb-empty-state/sb-empty-state.component';
import { SbSpaceCardComponent } from '../../compartido/ui/sb-space-card/sb-space-card.component';
import { textoDeMensaje } from '../../compartido/validacion/validation-messages';
import { SesionService } from '../../core/sesion.service';
import { Espacio } from '../espacio.model';
import { EspacioService } from '../espacio.service';

@Component({
  selector: 'app-consultar-espacios',
  imports: [RouterLink, SbConfirmDialogComponent, SbEmptyStateComponent, SbSpaceCardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './consultar-espacios.component.html',
  styleUrls: ['./consultar-espacios.component.css']
})

export class ConsultarEspaciosComponent implements OnInit {
  espacios = signal<Espacio[]>([]);
  cargado = signal(false);
  esAdministrador = false;
  protected readonly confirmarAbierto = signal(false);
  protected readonly espacioAEliminar = signal<Espacio | null>(null);
  protected readonly tituloConfirmar = MSG.espacio.confirmarEliminar;
  protected readonly datosConfirmar = computed<DatoConfirmacion[]>(() => {
    const e = this.espacioAEliminar();
    if (!e) return [];
    return [
      { etiqueta: 'Nombre', valor: e.nombre },
      { etiqueta: 'Ubicación', valor: e.ubicacion },
      { etiqueta: 'Piso', valor: e.piso },
      { etiqueta: 'Capacidad', valor: `${e.capacidad} personas` },
    ];
  });

  constructor(
    private espacioService: EspacioService,
    private sesionService: SesionService,
    private dialog: Dialog,
    private router: Router
  ) {}

  /** «Reservar» (solo Miembro) abre Crear reserva con este espacio ya elegido. */
  reservar(espacio: Espacio): void {
    this.router.navigate(['/reservas/nueva'], { queryParams: { espacioId: espacio.id } });
  }

  /** «Ver equipamiento» abre la pantalla de equipamiento del espacio. */
  verEquipamiento(espacio: Espacio): void {
    this.router.navigate(['/espacios', espacio.id, 'equipamiento']);
  }

  solicitarEliminacion(espacio: Espacio): void {
    this.espacioAEliminar.set(espacio);
    this.confirmarAbierto.set(true);
  }

  protected cancelarEliminacion(): void {
    this.espacioAEliminar.set(null);
  }

  protected confirmarEliminacion(): void {
    const espacio = this.espacioAEliminar();
    this.espacioAEliminar.set(null);
    if (!espacio || espacio.id == null) return;
    const id = espacio.id;

    this.espacioService.eliminarEspacio(id).subscribe({
      next: () => {
        this.dialog
          .open(DialogoMensajeComponent, opcionesDialogoMensaje({ titulo: MSG.espacio.eliminado, tipo: 'exito' }))
          .closed.subscribe(() => {
            this.espacios.update((lista) => lista.filter((e) => e.id !== id));
          });
      },
      error: (err: HttpErrorResponse) => {
        const titulo =
          err.status === 0 || err.status >= 500
            ? MSG.comunes.errorServidor
            : textoDeMensaje(err.error?.mensaje);
        this.dialog.open(DialogoMensajeComponent, opcionesDialogoMensaje({ titulo, tipo: 'error' }));
      },
    });
  }

  ngOnInit(): void {
    this.esAdministrador = this.sesionService.esAdmin();

    this.espacioService.consultarEspacios().subscribe({
      next: (datos) => {
        this.espacios.set(datos);
        this.cargado.set(true);
      },
      error: () => {
        this.cargado.set(true);
        this.dialog.open(DialogoMensajeComponent, opcionesDialogoMensaje({ titulo: MSG.comunes.errorServidor }));
      }
    });
  }
}
