import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, ValidatorFn } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { merge } from 'rxjs';
import { MSG } from '../../compartido/messages';
import { normalizarTelefono } from '../../compartido/telefono';
import { DatoConfirmacion, SbConfirmDialogComponent } from '../../compartido/ui/sb-confirm-dialog/sb-confirm-dialog.component';
import { SbCampoDirective, SbFieldErrorComponent } from '../../compartido/ui/sb-field-error/sb-field-error.component';
import { SbIconComponent } from '../../compartido/ui/sb-icon/sb-icon.component';
import { SbMessageComponent } from '../../compartido/ui/sb-message/sb-message.component';
import { Mensajes, listarErrores, textoDeCodigo, textoDeMensaje } from '../../compartido/validacion/validation-messages';
import { REGLAS } from '../../compartido/validacion/validation-rules';
import {
  bytesMaximos, claveActualValida, claveNuevaDistintaDeActual, contrasenaDistintaActual, estaVacio, largoMinimo,
  marcarErrorServidor, obligatorio, telefonoValidator,
} from '../../compartido/validacion/validators';
import { SesionService } from '../../core/sesion.service';
import { CuentaDetalle, DatosModificarCuenta } from '../cuenta.model';
import { CuentaService } from '../cuenta.service';

type Campo = 'telefono' | 'claveActual' | 'claveNueva' | 'confirmarClave';

const ETIQUETAS: Record<Campo, string> = {
  telefono: 'Teléfono',
  claveActual: 'Contraseña actual',
  claveNueva: 'Nueva contraseña',
  confirmarClave: 'Confirmar nueva contraseña',
};

const MENSAJES: Record<Campo, Mensajes> = {
  telefono: { required: MSG.cuenta.telefonoObligatorio, telefono: MSG.cuenta.telefonoFormato },
  claveActual: {
    required: MSG.cuenta.claveActualObligatoria,
    claveActualIncorrecta: MSG.cuenta.claveActualIncorrecta,
  },
  claveNueva: {
    required: MSG.cuenta.claveNuevaObligatoria,
    minlength: MSG.cuenta.claveCorta,
    maxlength: MSG.cuenta.claveLarga,
    claveIgualActual: MSG.cuenta.claveIgualActual,
  },
  confirmarClave: {
    required: MSG.cuenta.confirmarClaveObligatoria,
    clavesDistintas: MSG.cuenta.clavesNoCoinciden,
  },
};

/** Exige valor solo si al menos uno de los otros campos indicados tiene texto. */
function obligatorioSiAlguno(otrosCampos: Campo[]): ValidatorFn {
  return (control) => {
    const grupo = control.parent;
    if (!grupo) return null;
    const hayCambioClave = otrosCampos.some((nombre) => !estaVacio(grupo.get(nombre)?.value));
    return hayCambioClave && estaVacio(control.value) ? { required: true } : null;
  };
}

/** Exige que el valor coincida exactamente con el de `otroCampo` cuando ambos tienen texto. */
function coincideCon(otroCampo: Campo): ValidatorFn {
  return (control) => {
    const valor = control.value as string | null;
    const esperado = control.parent?.get(otroCampo)?.value as string | null | undefined;
    if (!valor || !esperado) return null;
    return valor === esperado ? null : { clavesDistintas: true };
  };
}

@Component({
  selector: 'sb-modificar-mi-cuenta',
  imports: [
    ReactiveFormsModule, RouterLink, SbCampoDirective, SbConfirmDialogComponent, SbFieldErrorComponent,
    SbIconComponent, SbMessageComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './modificar-mi-cuenta.component.html',
  styleUrl: './modificar-mi-cuenta.component.css',
})
export class ModificarMiCuentaComponent implements OnInit {
  private readonly fb = inject(FormBuilder).nonNullable;
  private readonly router = inject(Router);
  private readonly cuentas = inject(CuentaService);
  private readonly sesion = inject(SesionService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly cdr = inject(ChangeDetectorRef);

  protected readonly cuenta = signal<CuentaDetalle | null>(null);
  protected readonly cargando = signal(true);
  protected readonly enviando = signal(false);
  protected readonly confirmando = signal(false);
  protected readonly mensaje = signal<{
    tipo: 'error' | 'aviso';
    texto: string;
    detalle?: string;
    volverAlAceptar?: boolean;
  } | null>(null);

  protected readonly verActual = signal(false);
  protected readonly verNueva = signal(false);
  protected readonly verConfirmar = signal(false);

  protected datosConfirmacion: DatoConfirmacion[] = [];
  protected readonly mensajes = MENSAJES;
  protected readonly minimoClave = REGLAS.clave.minimo;
  protected readonly textoConfirmar = MSG.cuenta.confirmarModificacion;

  protected readonly form = this.fb.group({
    telefono: ['', [obligatorio, telefonoValidator]],
    claveActual: [
      '',
      [obligatorioSiAlguno(['claveNueva', 'confirmarClave'])],
      [claveActualValida((clave) => this.cuentas.verificarClaveActual(clave))],
    ],
    claveNueva: [
      '',
      [
        obligatorioSiAlguno(['claveActual', 'confirmarClave']),
        largoMinimo(REGLAS.clave.minimo),
        bytesMaximos(REGLAS.clave.maximoBytes),
        contrasenaDistintaActual('claveActual'),
      ],
      [claveNuevaDistintaDeActual((clave) => this.cuentas.verificarClaveActual(clave))],
    ],
    confirmarClave: ['', [obligatorioSiAlguno(['claveActual', 'claveNueva']), coincideCon('claveNueva')]],
  });

  ngOnInit(): void {
    if (!this.sesion.autenticado()) {
      this.cargando.set(false);
      void this.router.navigateByUrl('/iniciar-sesion');
      return;
    }
    this.vincularValidacionClaves();
    this.cuentas
      .consultarMiCuenta()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (datos) => {
          this.cuenta.set(datos);
          this.form.patchValue({ telefono: datos.telefono });
          this.cargando.set(false);
        },
        error: (error: unknown) => {
          this.cargando.set(false);
          const http = error instanceof HttpErrorResponse ? error : null;
          if (http?.status === 401) {
            this.sesion.limpiar();
            this.mensaje.set({ tipo: 'error', texto: MSG.comunes.sesionRequerida, volverAlAceptar: true });
            return;
          }
          this.mensaje.set({ tipo: 'error', texto: MSG.comunes.errorCarga, volverAlAceptar: true });
        },
      });
  }

  protected claveNuevaCumpleMinimo(): boolean {
    return this.form.controls.claveNueva.value.length >= this.minimoClave;
  }

  protected intentaCambiarClave(): boolean {
    const { claveActual, claveNueva, confirmarClave } = this.form.getRawValue();
    return !estaVacio(claveActual) || !estaVacio(claveNueva) || !estaVacio(confirmarClave);
  }

  /** Valida y, si todo es correcto y hay cambios, abre la confirmacion Si/No sin exponer las claves. */
  protected solicitarConfirmacion(): void {
    if (this.enviando() || this.confirmando() || this.form.pending) return;
    this.mensaje.set(null);
    this.form.markAllAsTouched();
    this.actualizarValidacionClaves();

    const invalidos = listarErrores(this.form, ETIQUETAS, MENSAJES);
    if (invalidos.length > 0) {
      const detalle = invalidos.map((e) => `${e.etiqueta}: ${e.texto}`).join('. ');
      this.mensaje.set({ tipo: 'error', texto: MSG.comunes.datosInvalidos, detalle });
      return;
    }

    const v = this.form.getRawValue();
    const telefonoNuevo = normalizarTelefono(v.telefono);
    const telefonoActual = normalizarTelefono(this.cuenta()?.telefono ?? '');
    const cambiaClave = this.intentaCambiarClave();

    if (telefonoNuevo === telefonoActual && !cambiaClave) {
      this.mensaje.set({ tipo: 'aviso', texto: MSG.cuenta.sinCambios });
      return;
    }

    this.datosConfirmacion = [
      { etiqueta: 'Teléfono', valor: telefonoNuevo },
      { etiqueta: 'Contraseña', valor: cambiaClave ? MSG.cuenta.claveActualizada : MSG.cuenta.claveSinCambios },
    ];
    this.confirmando.set(true);
  }

  /** «No», Esc o clic afuera: cierra el modal y conserva todos los datos del formulario. */
  protected rechazarConfirmacion(): void {
    this.confirmando.set(false);
  }

  protected confirmarModificacion(): void {
    this.confirmando.set(false);
    this.mensaje.set(null);
    this.enviando.set(true);
    const v = this.form.getRawValue();
    const payload: DatosModificarCuenta = { telefono: normalizarTelefono(v.telefono) };
    if (this.intentaCambiarClave()) {
      payload.claveActual = v.claveActual;
      payload.claveNueva = v.claveNueva;
    }

    this.cuentas
      .modificarMiCuenta(payload)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (actualizada) => {
          this.enviando.set(false);
          this.sesion.establecer({
            nombre: actualizada.nombre,
            correo: actualizada.correo,
            rol: actualizada.rol,
          });
          void this.router.navigateByUrl('/mi-cuenta', { state: { mensajeExito: MSG.cuenta.modificada } });
        },
        error: (error: unknown) => {
          this.enviando.set(false);
          this.alFallar(error);
        },
      });
  }

  protected cerrarMensaje(): void {
    const actual = this.mensaje();
    this.mensaje.set(null);
    if (!this.sesion.autenticado()) {
      void this.router.navigateByUrl('/iniciar-sesion');
      return;
    }
    if (actual?.volverAlAceptar) {
      void this.router.navigateByUrl('/mi-cuenta');
    }
  }

  private vincularValidacionClaves(): void {
    const { claveActual, claveNueva, confirmarClave } = this.form.controls;

    claveActual.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.actualizarValidacionClaves();
      if (!estaVacio(claveNueva.value) && claveNueva.hasError('claveIgualActual')) {
        claveNueva.markAsTouched();
      }
    });

    claveNueva.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.actualizarValidacionClaves();
      if (claveNueva.hasError('claveIgualActual')) {
        claveNueva.markAsTouched();
      }
      if (!estaVacio(confirmarClave.value)) {
        confirmarClave.markAsTouched();
      }
    });

    confirmarClave.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.actualizarValidacionClaves();
      if (confirmarClave.hasError('clavesDistintas')) {
        confirmarClave.markAsTouched();
      }
    });

    merge(claveActual.statusChanges, claveNueva.statusChanges)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.cdr.markForCheck();
      });
  }

  private actualizarValidacionClaves(): void {
    const { claveActual, claveNueva, confirmarClave } = this.form.controls;
    if (estaVacio(claveActual.value)) {
      claveActual.updateValueAndValidity({ emitEvent: false });
    }
    if (!claveNueva.pending) {
      claveNueva.updateValueAndValidity({ emitEvent: false });
    }
    confirmarClave.updateValueAndValidity({ emitEvent: false });
  }

  private alFallar(error: unknown): void {
    const http = error instanceof HttpErrorResponse ? error : null;
    if (http?.status === 401) {
      this.sesion.limpiar();
      this.mensaje.set({ tipo: 'error', texto: MSG.comunes.sesionRequerida });
      return;
    }
    if (http?.status === 400 || http?.status === 404) {
      const texto = textoDeMensaje(http.error?.mensaje);
      const campos = (http.error?.campos ?? {}) as Record<string, string>;
      const lista: string[] = [];
      for (const [campo, valor] of Object.entries(campos)) {
        if (!(campo in this.form.controls)) continue;
        const detalleCampo = textoDeCodigo(campo, valor);
        marcarErrorServidor(this.form.controls[campo as Campo], detalleCampo);
        lista.push(`${ETIQUETAS[campo as Campo]}: ${detalleCampo}`);
      }
      const detalle = texto === MSG.comunes.datosInvalidos && lista.length > 0 ? lista.join('. ') : undefined;
      this.mensaje.set({ tipo: 'error', texto, detalle });
      return;
    }
    this.mensaje.set({ tipo: 'error', texto: MSG.comunes.errorServidor });
  }
}