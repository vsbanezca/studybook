import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { MSG } from '../../compartido/messages';
import { normalizarTelefono } from '../../compartido/telefono';
import { SbIconComponent } from '../../compartido/ui/sb-icon/sb-icon.component';
import { SbMessageComponent } from '../../compartido/ui/sb-message/sb-message.component';
import { FORMATO_CORREO } from '../../compartido/validacion/validation-rules';
import { estaVacio, telefonoValido } from '../../compartido/validacion/validators';
import { SesionService } from '../../core/sesion.service';
import { CuentaDetalle, Rol } from '../cuenta.model';
import { CuentaService } from '../cuenta.service';

@Component({
  selector: 'sb-consultar-mi-cuenta',
  imports: [RouterLink, SbIconComponent, SbMessageComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './consultar-mi-cuenta.component.html',
  styleUrl: './consultar-mi-cuenta.component.css',
})
export class ConsultarMiCuentaComponent implements OnInit {
  private readonly cuentas = inject(CuentaService);
  private readonly sesion = inject(SesionService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly estadoNavegacion = this.router.currentNavigation()?.extras.state as
    | { mensajeExito?: unknown }
    | undefined;

  protected readonly msg = MSG;
  protected readonly cuenta = signal<CuentaDetalle | null>(null);
  protected readonly cargando = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly exito = signal<string | null>(null);

  ngOnInit(): void {
    const mensajeExito =
      this.estadoNavegacion?.mensajeExito ??
      (typeof history !== 'undefined' ? (history.state as { mensajeExito?: unknown } | null)?.mensajeExito : undefined);
    if (typeof mensajeExito === 'string' && mensajeExito.length > 0) {
      this.exito.set(mensajeExito);
      if (typeof history !== 'undefined' && (history.state as { mensajeExito?: unknown } | null)?.mensajeExito !== undefined) {
        const { mensajeExito: _, ...resto } = history.state as Record<string, unknown>;
        history.replaceState(resto, '');
      }
    }
    this.cargar();
  }

  protected cargar(): void {
    if (!this.sesion.autenticado()) {
      this.cargando.set(false);
      void this.router.navigateByUrl('/iniciar-sesion');
      return;
    }

    this.cargando.set(true);
    this.error.set(null);
    this.cuentas
      .consultarMiCuenta()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (datos) => {
          const validada = this.validarYNormalizarCuenta(datos);
          if (!validada) {
            this.cuenta.set(null);
            this.cargando.set(false);
            this.exito.set(null);
            this.error.set(MSG.comunes.errorCarga);
            return;
          }
          this.cuenta.set(validada);
          this.sesion.establecer({
            nombre: validada.nombre,
            correo: validada.correo,
            rol: validada.rol,
          });
          this.cargando.set(false);
        },
        error: (err: HttpErrorResponse) => {
          this.cuenta.set(null);
          this.cargando.set(false);
          this.exito.set(null);
          if (err.status === 401) {
            this.sesion.limpiar();
            this.error.set(MSG.comunes.sesionRequerida);
            return;
          }
          if (err.status === 404) {
            this.error.set(MSG.cuenta.cuentaNoExiste);
            return;
          }
          if (err.status === 0) {
            this.error.set(MSG.comunes.errorServidor);
            return;
          }
          this.error.set(MSG.comunes.errorCarga);
        },
      });
  }

  protected aceptarError(): void {
    this.error.set(null);
    if (!this.sesion.autenticado()) {
      void this.router.navigateByUrl('/iniciar-sesion');
    }
  }

  protected aceptarExito(): void {
    this.exito.set(null);
  }

  protected etiquetaRol(rol: Rol): string {
    return rol === 'ADMINISTRADOR' ? 'Administrador' : 'Miembro';
  }

  private validarYNormalizarCuenta(datos: CuentaDetalle | null | undefined): CuentaDetalle | null {
    if (!datos || typeof datos !== 'object') return null;
    if (typeof datos.nombre !== 'string' || typeof datos.correo !== 'string') {
      return null;
    }
    if (datos.cedula != null && typeof datos.cedula !== 'string') return null;
    if (datos.telefono != null && typeof datos.telefono !== 'string') return null;
    if (estaVacio(datos.nombre) || estaVacio(datos.correo)) {
      return null;
    }
    const correo = datos.correo.trim();
    if (!FORMATO_CORREO.test(correo)) return null;
    const telefono = normalizarTelefono(datos.telefono ?? '');
    if (telefono !== '' && !telefonoValido(telefono)) return null;
    if (datos.rol !== 'MIEMBRO' && datos.rol !== 'ADMINISTRADOR') return null;

    return {
      nombre: datos.nombre.trim(),
      cedula: (datos.cedula ?? '').trim(),
      correo,
      telefono,
      rol: datos.rol,
    };
  }
}