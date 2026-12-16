export type Rol = 'MIEMBRO' | 'ADMINISTRADOR';

/** Sesion que devuelve el servidor. Nunca incluye la clave. */
export interface Sesion {
  nombre: string;
  correo: string;
  rol: Rol;
}

export interface CredencialesLogin {
  correo: string;
  clave: string;
}

/** Datos que envia el formulario Registrarse. El rol no se envia: el servidor siempre asigna Miembro. */
export interface DatosRegistro {
  nombre: string;
  cedula: string;
  correo: string;
  telefono: string;
  clave: string;
}

/** Datos de la cuenta propia que devuelve GET /api/cuenta y PUT /api/cuenta. Nunca incluye la clave. */
export interface CuentaDetalle {
  nombre: string;
  cedula: string;
  correo: string;
  telefono: string;
  rol: Rol;
}

/** Datos que envia el formulario Modificar mi cuenta. Solo telefono y cambio opcional de clave. */
export interface DatosModificarCuenta {
  telefono: string;
  claveActual?: string;
  claveNueva?: string;
}