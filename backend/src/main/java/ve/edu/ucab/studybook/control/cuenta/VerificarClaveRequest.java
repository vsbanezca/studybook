package ve.edu.ucab.studybook.control.cuenta;

import jakarta.validation.constraints.NotBlank;
import ve.edu.ucab.studybook.exceptions.CodigosValidacion;

/** Peticion para verificar en tiempo real si la clave actual ingresada coincide con la de la cuenta. */
public record VerificarClaveRequest(
		@NotBlank(message = CodigosValidacion.OBLIGATORIO)
		String claveActual) {
}