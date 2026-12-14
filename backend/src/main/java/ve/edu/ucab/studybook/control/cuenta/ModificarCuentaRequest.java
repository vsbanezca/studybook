package ve.edu.ucab.studybook.control.cuenta;

import jakarta.validation.constraints.NotBlank;
import ve.edu.ucab.studybook.control.comun.TelefonoValido;
import ve.edu.ucab.studybook.exceptions.CodigosValidacion;

/**
 * Datos del formulario Modificar mi cuenta. Solo admite telefono y cambio opcional de clave:
 * cualquier otro campo que llegue en la peticion (nombre, cedula, correo, rol) se ignora.
 * Las reglas condicionales de claveActual y claveNueva se validan en CuentaService.modificarMiCuenta.
 */
public record ModificarCuentaRequest(
		@NotBlank(message = CodigosValidacion.OBLIGATORIO)
		@TelefonoValido
		String telefono,
		String claveActual,
		String claveNueva) {
}