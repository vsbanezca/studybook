package ve.edu.ucab.studybook.control.cuenta;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import ve.edu.ucab.studybook.control.seguridad.SesionService;
import ve.edu.ucab.studybook.model.Cuenta;

@RestController
@RequestMapping("/api")
public class CuentaController {

	private final CuentaService servicio;
	private final SesionService sesiones;

	public CuentaController(CuentaService servicio, SesionService sesiones) {
		this.servicio = servicio;
		this.sesiones = sesiones;
	}

	@PostMapping("/auth/login")
	public SesionResponse iniciarSesion(@Valid @RequestBody LoginRequest peticion, HttpServletRequest request) {
		Cuenta cuenta = servicio.autenticar(peticion.correo(), peticion.clave());
		sesiones.iniciar(request, cuenta);
		return new SesionResponse(cuenta.nombre(), cuenta.correo(), cuenta.rol());
	}

	/** Registro publico (no exige sesion). Crea una cuenta de Miembro y NO inicia sesion. */
	@PostMapping("/auth/registro")
	@ResponseStatus(HttpStatus.CREATED)
	public SesionResponse registrar(@Valid @RequestBody RegistroRequest peticion) {
		Cuenta cuenta = servicio.registrar(peticion);
		return new SesionResponse(cuenta.nombre(), cuenta.correo(), cuenta.rol());
	}

	/** Cierra la sesion del usuario actual. Responde 204; sin sesion el interceptor ya responde 401. */
	@PostMapping("/auth/logout")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void cerrarSesion(HttpServletRequest request) {
		sesiones.cerrar(request);
	}

	/** Permite al cliente recuperar la sesion al recargar la pagina. */
	@GetMapping("/auth/sesion")
	public SesionResponse sesionActual(HttpServletRequest request) {
		return sesiones.actual(request);
	}

	/** Consulta los datos de la cuenta autenticada (Miembro o Administrador). Nunca devuelve la clave. */
	@GetMapping("/cuenta")
	public CuentaResponse consultarMiCuenta(HttpServletRequest request) {
		SesionResponse sesion = sesiones.actual(request);
		return CuentaResponse.de(servicio.consultarPorCorreo(sesion.correo()));
	}

	/** Modifica telefono y opcionalmente clave de la cuenta autenticada (Miembro o Administrador). */
	@PutMapping("/cuenta")
	public CuentaResponse modificarMiCuenta(@Valid @RequestBody ModificarCuentaRequest peticion,
			HttpServletRequest request) {
		SesionResponse sesion = sesiones.actual(request);
		return CuentaResponse.de(servicio.modificarMiCuenta(sesion.correo(), peticion));
	}

	/** Verifica en tiempo real si la clave actual coincide con la de la cuenta autenticada. */
	@PostMapping("/cuenta/verificar-clave")
	public VerificarClaveResponse verificarClaveActual(@Valid @RequestBody VerificarClaveRequest peticion,
			HttpServletRequest request) {
		SesionResponse sesion = sesiones.actual(request);
		return new VerificarClaveResponse(servicio.verificarClaveActual(sesion.correo(), peticion.claveActual()));
	}
}