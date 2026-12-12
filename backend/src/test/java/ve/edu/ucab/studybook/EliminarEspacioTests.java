package ve.edu.ucab.studybook;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import ve.edu.ucab.studybook.control.cuenta.CuentaRepository;
import ve.edu.ucab.studybook.control.equipamiento.EquipamientoRepository;
import ve.edu.ucab.studybook.control.espacio.EspacioRepository;
import ve.edu.ucab.studybook.control.reserva.ReservaRepository;
import ve.edu.ucab.studybook.model.Cuenta;
import ve.edu.ucab.studybook.model.Equipamiento;
import ve.edu.ucab.studybook.model.Espacio;
import ve.edu.ucab.studybook.model.EstadoReserva;
import ve.edu.ucab.studybook.model.Reserva;
import ve.edu.ucab.studybook.model.Rol;

@SpringBootTest
@ActiveProfiles("test")
class EliminarEspacioTests {

	private static final String MIEMBRO = "miembro-eliminar@test.dev";
	private static final String CLAVE_MIEMBRO = "Miembro-test-123";

	@Autowired
	WebApplicationContext contexto;
	@Autowired
	CuentaRepository cuentaRepository;
	@Autowired
	EspacioRepository espacioRepository;
	@Autowired
	EquipamientoRepository equipamientoRepository;
	@Autowired
	ReservaRepository reservaRepository;
	@Autowired
	PasswordEncoder encoder;
	@Autowired
	Clock reloj;

	MockMvc mvc;

	@BeforeEach
	void preparar() {
		mvc = MockMvcBuilders.webAppContextSetup(contexto).build();
		if (cuentaRepository.buscarPorCorreo(MIEMBRO).isEmpty()) {
			cuentaRepository.guardar(new Cuenta(null, "Miembro", "V-99", MIEMBRO, "0", encoder.encode(CLAVE_MIEMBRO), Rol.MIEMBRO));
		}
	}

	private MockHttpSession sesion(String correo, String clave) throws Exception {
		String cuerpo = "{\"correo\":\"%s\",\"clave\":\"%s\"}".formatted(correo, clave);
		MvcResult r = mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON).content(cuerpo)).andReturn();
		assertThat(r.getResponse().getStatus()).isEqualTo(200);
		return (MockHttpSession) r.getRequest().getSession(false);
	}

	@Test
	void eliminarEspacioAplicaCascadaYConservaOtrosEspacios() throws Exception {
		Espacio objetivo = espacioRepository.guardar(new Espacio(null, "Sala Eliminar", "Biblioteca", "4", "", 6));
		Espacio otro = espacioRepository.guardar(new Espacio(null, "Sala Intacta", "Biblioteca", "4", "", 6));

		Equipamiento eqObjetivo = equipamientoRepository.guardar(new Equipamiento(null, "Proyector", "Audiovisual", "Epson", "Activo", 1, objetivo.id()));
		Equipamiento eqOtro = equipamientoRepository.guardar(new Equipamiento(null, "Pizarra", "Mobiliario", "Generica", "Activo", 2, otro.id()));

		LocalDate hoy = LocalDateTime.now(reloj).toLocalDate();
		Reserva futuraActiva = reservaRepository.guardar(new Reserva(null, null, MIEMBRO, objetivo.id(),
				hoy.plusDays(2), LocalTime.of(10, 0), LocalTime.of(11, 0), 2, EstadoReserva.ACTIVA));
		Reserva pasadaActiva = reservaRepository.guardar(new Reserva(null, null, MIEMBRO, objetivo.id(),
				hoy.minusDays(2), LocalTime.of(10, 0), LocalTime.of(11, 0), 2, EstadoReserva.ACTIVA));
		Reserva futuraCancelada = reservaRepository.guardar(new Reserva(null, null, MIEMBRO, objetivo.id(),
				hoy.plusDays(3), LocalTime.of(12, 0), LocalTime.of(13, 0), 2, EstadoReserva.CANCELADA));
		Reserva deOtroEspacio = reservaRepository.guardar(new Reserva(null, null, MIEMBRO, otro.id(),
				hoy.plusDays(2), LocalTime.of(10, 0), LocalTime.of(11, 0), 2, EstadoReserva.ACTIVA));

		MockHttpSession admin = sesion("admin@test.dev", "Admin-test-123");
		MvcResult res = mvc.perform(delete("/api/espacios/" + objetivo.id()).session(admin)).andReturn();

		assertThat(res.getResponse().getStatus()).isEqualTo(204);
		assertThat(espacioRepository.buscarPorId(objetivo.id())).isEmpty();
		assertThat(espacioRepository.buscarPorId(otro.id())).isPresent();

		assertThat(equipamientoRepository.listarPorEspacio(objetivo.id())).isEmpty();
		assertThat(equipamientoRepository.listarPorEspacio(otro.id())).containsExactly(eqOtro);
		assertThat(equipamientoRepository.listar()).doesNotContain(eqObjetivo);

		assertThat(reservaRepository.buscarPorId(futuraActiva.id())).get()
				.extracting(Reserva::estado).isEqualTo(EstadoReserva.CANCELADA);
		assertThat(reservaRepository.buscarPorId(pasadaActiva.id())).get()
				.extracting(Reserva::estado).isEqualTo(EstadoReserva.ACTIVA);
		assertThat(reservaRepository.buscarPorId(futuraCancelada.id())).get()
				.extracting(Reserva::estado).isEqualTo(EstadoReserva.CANCELADA);
		assertThat(reservaRepository.buscarPorId(deOtroEspacio.id())).get()
				.extracting(Reserva::estado).isEqualTo(EstadoReserva.ACTIVA);
	}

	@Test
	void eliminarEspacioInexistenteResponde404() throws Exception {
		MockHttpSession admin = sesion("admin@test.dev", "Admin-test-123");
		MvcResult res = mvc.perform(delete("/api/espacios/999999").session(admin)).andReturn();
		assertThat(res.getResponse().getStatus()).isEqualTo(404);
		assertThat(res.getResponse().getContentAsString()).isEqualTo("{\"mensaje\":\"espacio_no_existe\",\"campos\":{}}");
	}

	@Test
	void miembroRecibe403YSinSesionRecibe401() throws Exception {
		MockHttpSession miembro = sesion(MIEMBRO, CLAVE_MIEMBRO);
		assertThat(mvc.perform(delete("/api/espacios/1").session(miembro)).andReturn().getResponse().getStatus()).isEqualTo(403);
		assertThat(mvc.perform(delete("/api/espacios/1")).andReturn().getResponse().getStatus()).isEqualTo(401);
	}
}
