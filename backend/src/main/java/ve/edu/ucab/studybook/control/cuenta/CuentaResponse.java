package ve.edu.ucab.studybook.control.cuenta;

import ve.edu.ucab.studybook.model.Cuenta;
import ve.edu.ucab.studybook.model.Rol;

/** Datos de la cuenta propia para Consultar mi cuenta y respuesta tras Modificar mi cuenta. Nunca expone la clave. */
public record CuentaResponse(
		String nombre,
		String cedula,
		String correo,
		String telefono,
		Rol rol) {

	public static CuentaResponse de(Cuenta cuenta) {
		return new CuentaResponse(
				cuenta.nombre(),
				cuenta.cedula(),
				cuenta.correo(),
				cuenta.telefono(),
				cuenta.rol());
	}
}