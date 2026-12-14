import { Routes } from '@angular/router';
import { adminGuard, miembroGuard } from './core/admin.guard';
import { authGuard, sinSesionGuard } from './core/auth.guard';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'espacios' },
  {
    path: 'iniciar-sesion',
    canActivate: [sinSesionGuard],
    loadComponent: () => import('./cuenta/iniciar-sesion/iniciar-sesion.component').then((m) => m.IniciarSesionComponent),
  },
  {
    path: 'registrarse',
    canActivate: [sinSesionGuard],
    loadComponent: () => import('./cuenta/registrarse/registrarse.component').then((m) => m.RegistrarseComponent),
  },
  {
    path: 'espacios',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./espacios/consultar-espacios/consultar-espacios.component').then((m) => m.ConsultarEspaciosComponent),
  },
  {
    path: 'espacios/nuevo',
    canActivate: [adminGuard],
    loadComponent: () => import('./espacios/crear-espacio/crear-espacio.component').then((m) => m.CrearEspacioComponent),
  },
  {
    path: 'espacios/:id/equipamiento',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./equipamiento/consultar-equipamiento/consultar-equipamiento.component').then((m) => m.ConsultarEquipamientoComponent),
  },
  {
    path: 'espacios/:id/equipamiento/nuevo',
    canActivate: [adminGuard],
    loadComponent: () =>
      import('./equipamiento/crear-equipamiento/crear-equipamiento.component').then((m) => m.CrearEquipamientoComponent),
  },
  {
    path: 'espacios/:id/equipamiento/:equipamientoId/modificar',
    canActivate: [adminGuard],
    loadComponent: () =>
      import('./equipamiento/modificar-equipamiento/modificar-equipamiento.component').then((m) => m.ModificarEquipamientoComponent),
  },
  {
    path: 'reservas/nueva',
    canActivate: [miembroGuard],
    loadComponent: () => import('./reservas/crear-reserva/crear-reserva.component').then((m) => m.CrearReservaComponent),
  },
  {
    path: 'mis-reservas',
    canActivate: [miembroGuard],
    loadComponent: () =>
      import('./reservas/consultar-mis-reservas/consultar-mis-reservas.component').then((m) => m.ConsultarMisReservasComponent),
  },

  {
    path: 'mi-cuenta',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./cuenta/consultar-mi-cuenta/consultar-mi-cuenta.component').then((m) => m.ConsultarMiCuentaComponent),
  },
  {
    path: 'mi-cuenta/modificar',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./cuenta/modificar-mi-cuenta/modificar-mi-cuenta.component').then((m) => m.ModificarMiCuentaComponent),
  },
  
  { path: '**', redirectTo: 'espacios' },

  
];
