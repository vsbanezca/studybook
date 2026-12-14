import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MSG } from '../../compartido/messages';
import { SbIconComponent } from '../../compartido/ui/sb-icon/sb-icon.component';
import { SbMessageComponent } from '../../compartido/ui/sb-message/sb-message.component';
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

  protected readonly cuenta = signal<CuentaDetalle | null>(null);
  protected readonly cargando = signal(true);
  protected readonly error = signal<string | null>(null);

  ngOnInit(): void {
    this.cargar();
  }

  protected cargar(): void {
    this.cargando.set(true);
    this.error.set(null);
    this.cuentas.consultarMiCuenta().subscribe({
      next: (datos) => {
        this.cuenta.set(datos);
        this.cargando.set(false);
      },
      error: () => {
        this.cargando.set(false);
        this.error.set(MSG.comunes.errorCarga);
      },
    });
  }

  protected aceptarError(): void {
    this.error.set(null);
  }

  protected etiquetaRol(rol: Rol): string {
    return rol === 'ADMINISTRADOR' ? 'Administrador' : 'Miembro';
  }
}