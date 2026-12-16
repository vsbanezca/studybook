package ve.edu.ucab.studybook;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import java.util.List;
import java.util.Locale;
import java.util.concurrent.atomic.AtomicLong;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import ve.edu.ucab.studybook.exceptions.CodigosValidacion;

/** Consultar y modificar cuenta propia: GET /api/cuenta y PUT /api/cuenta. */
@SpringBootTest
@ActiveProfiles("test")
class MiCuentaTests {

	private static final AtomicLong SECUENCIA = new AtomicLong(90_000_000L);
	private static final String CLAVE_INICIAL = "ClaveInicial123";

	@Autowired
	WebApplicationContext contexto;

	@Value("${studybook.registro.dominios}")
	List<String> dominiosPermitidos;

	MockMvc mvc;
	final JsonMapper mapper = JsonMapper.builder().build();

	@BeforeEach
	void preparar() {
		mvc = MockMvcBuilders.webAppContextSetup(contexto).build();
	}

	private record DatosMiembro(String nombre, String cedula, String correo, String telefonoNormalizado,
			MockHttpSession sesion) {
	}

	private MockHttpSession iniciarSesion(String correo, String clave) throws Exception {
		String cuerpo = "{\"correo\":\"" + correo + "\",\"clave\":\"" + clave + "\"}";
		MvcResult r = mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON).content(cuerpo))
				.andReturn();
		assertThat(r.getResponse().getStatus()).isEqualTo(200);
		return (MockHttpSession) r.getRequest().getSession(false);
	}

	private MockHttpSession iniciarSesionAdministrador() throws Exception {
		return iniciarSesion("admin@test.dev", "Admin-test-123");
	}

	private DatosMiembro registrarEIniciarSesionMiembro() throws Exception {
		long n = SECUENCIA.incrementAndGet();
		String dominio = dominiosPermitidos.getFirst().trim().toLowerCase(Locale.ROOT);
		String nombre = "Miembro Prueba " + n;
		String cedula = String.valueOf(n);
		String correo = "miembro." + n + "@" + dominio;
		String telefonoConFormato = "0414-1234567";
		String cuerpoRegistro = """
				{
					"nombre": "%s",
					"cedula": "%s",
					"correo": "%s",
					"telefono": "%s",
					"clave": "%s"
				}
				""".formatted(nombre, cedula, correo, telefonoConFormato, CLAVE_INICIAL);

		MvcResult reg = mvc
				.perform(post("/api/auth/registro").contentType(MediaType.APPLICATION_JSON).content(cuerpoRegistro))
				.andReturn();
		assertThat(reg.getResponse().getStatus()).isEqualTo(201);

		MockHttpSession sesion = iniciarSesion(correo, CLAVE_INICIAL);
		return new DatosMiembro(nombre, cedula, correo, "04141234567", sesion);
	}

	private JsonNode leerJson(MvcResult resultado) throws Exception {
		return mapper.readTree(resultado.getResponse().getContentAsString());
	}

	// ----- Consultar mi cuenta (GET /api/cuenta) -----

	@Test
	void sinSesionConsultarMiCuentaDa401() throws Exception {
		MvcResult r = mvc.perform(get("/api/cuenta")).andReturn();

		assertThat(r.getResponse().getStatus()).isEqualTo(401);
		assertThat(leerJson(r).get("mensaje").asString()).isEqualTo(CodigosValidacion.SESION_REQUERIDA);
	}

	@Test
	void miembroConsultaSuCuentaYNoSeExponeLaClave() throws Exception {
		DatosMiembro miembro = registrarEIniciarSesionMiembro();

		MvcResult r = mvc.perform(get("/api/cuenta").session(miembro.sesion())).andReturn();

		assertThat(r.getResponse().getStatus()).isEqualTo(200);
		JsonNode body = leerJson(r);
		assertThat(body.get("nombre").asString()).isEqualTo(miembro.nombre());
		assertThat(body.get("cedula").asString()).isEqualTo(miembro.cedula());
		assertThat(body.get("correo").asString()).isEqualTo(miembro.correo());
		assertThat(body.get("telefono").asString()).isEqualTo(miembro.telefonoNormalizado());
		assertThat(body.get("rol").asString()).isEqualTo("MIEMBRO");
		assertThat(body.has("clave")).isFalse();
		assertThat(body.has("id")).isFalse();
	}

	@Test
	void administradorTambienPuedeConsultarSuCuenta() throws Exception {
		MockHttpSession sesionAdmin = iniciarSesionAdministrador();

		MvcResult r = mvc.perform(get("/api/cuenta").session(sesionAdmin)).andReturn();

		assertThat(r.getResponse().getStatus()).isEqualTo(200);
		JsonNode body = leerJson(r);
		assertThat(body.get("correo").asString()).isEqualTo("admin@test.dev");
		assertThat(body.get("rol").asString()).isEqualTo("ADMINISTRADOR");
		assertThat(body.has("clave")).isFalse();
	}

	// ----- Modificar mi cuenta (PUT /api/cuenta) -----

	@Test
	void sinSesionModificarMiCuentaDa401() throws Exception {
		String cuerpo = "{\"telefono\":\"0414-7654321\"}";
		MvcResult r = mvc.perform(put("/api/cuenta").contentType(MediaType.APPLICATION_JSON).content(cuerpo))
				.andReturn();

		assertThat(r.getResponse().getStatus()).isEqualTo(401);
	}

	@Test
	void modificarSoloTelefonoNormalizaPersisteYConservaLaClave() throws Exception {
		DatosMiembro miembro = registrarEIniciarSesionMiembro();
		String cuerpo = "{\"telefono\":\"(0424) 987-6543\"}";

		MvcResult r = mvc.perform(
				put("/api/cuenta").session(miembro.sesion()).contentType(MediaType.APPLICATION_JSON).content(cuerpo))
				.andReturn();

		assertThat(r.getResponse().getStatus()).isEqualTo(200);
		JsonNode body = leerJson(r);
		assertThat(body.get("telefono").asString()).isEqualTo("04249876543");
		assertThat(body.get("nombre").asString()).isEqualTo(miembro.nombre());
		assertThat(body.get("cedula").asString()).isEqualTo(miembro.cedula());
		assertThat(body.get("correo").asString()).isEqualTo(miembro.correo());
		assertThat(body.get("rol").asString()).isEqualTo("MIEMBRO");
		assertThat(body.has("clave")).isFalse();

		// Comprueba persistencia en GET y que la clave anterior sigue funcionando.
		MvcResult consulta = mvc.perform(get("/api/cuenta").session(miembro.sesion())).andReturn();
		assertThat(leerJson(consulta).get("telefono").asString()).isEqualTo("04249876543");
		iniciarSesion(miembro.correo(), CLAVE_INICIAL);
	}

	@Test
	void modificarClaveActualizaCifradoYRechazaLaClaveAnterior() throws Exception {
		DatosMiembro miembro = registrarEIniciarSesionMiembro();
		String nuevaClave = "NuevaClave2026";
		String cuerpo = """
				{
					"telefono": "0414-1234567",
					"claveActual": "%s",
					"claveNueva": "%s"
				}
				""".formatted(CLAVE_INICIAL, nuevaClave);

		MvcResult r = mvc.perform(
				put("/api/cuenta").session(miembro.sesion()).contentType(MediaType.APPLICATION_JSON).content(cuerpo))
				.andReturn();

		assertThat(r.getResponse().getStatus()).isEqualTo(200);
		assertThat(leerJson(r).has("clave")).isFalse();

		// La clave anterior ya no autentica; la nueva si.
		String loginViejo = "{\"correo\":\"" + miembro.correo() + "\",\"clave\":\"" + CLAVE_INICIAL + "\"}";
		MvcResult fallo = mvc
				.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON).content(loginViejo))
				.andReturn();
		assertThat(fallo.getResponse().getStatus()).isEqualTo(401);

		iniciarSesion(miembro.correo(), nuevaClave);
	}

	@Test
	void modificarTelefonoYClaveALaVezFunciona() throws Exception {
		DatosMiembro miembro = registrarEIniciarSesionMiembro();
		String nuevaClave = "OtraClaveSegura9";
		String cuerpo = """
				{
					"telefono": "+58 412-5556677",
					"claveActual": "%s",
					"claveNueva": "%s"
				}
				""".formatted(CLAVE_INICIAL, nuevaClave);

		MvcResult r = mvc.perform(
				put("/api/cuenta").session(miembro.sesion()).contentType(MediaType.APPLICATION_JSON).content(cuerpo))
				.andReturn();

		assertThat(r.getResponse().getStatus()).isEqualTo(200);
		assertThat(leerJson(r).get("telefono").asString()).isEqualTo("+584125556677");
		iniciarSesion(miembro.correo(), nuevaClave);
	}

	@Test
	void administradorTambienPuedeModificarSuCuenta() throws Exception {
		MockHttpSession sesionAdmin = iniciarSesionAdministrador();
		MvcResult inicial = mvc.perform(get("/api/cuenta").session(sesionAdmin)).andReturn();
		String telefonoOriginal = leerJson(inicial).get("telefono").asString();

		try {
			String cuerpo = "{\"telefono\":\"0412-9998877\"}";
			MvcResult r = mvc.perform(
					put("/api/cuenta").session(sesionAdmin).contentType(MediaType.APPLICATION_JSON).content(cuerpo))
					.andReturn();

			assertThat(r.getResponse().getStatus()).isEqualTo(200);
			assertThat(leerJson(r).get("telefono").asString()).isEqualTo("04129998877");
		}
		finally {
			// Restaura el telefono original para no afectar otras pruebas.
			String restaurar = "{\"telefono\":\"" + telefonoOriginal + "\"}";
			mvc.perform(
					put("/api/cuenta").session(sesionAdmin).contentType(MediaType.APPLICATION_JSON).content(restaurar))
					.andReturn();
		}
	}

	@Test
	void modificarMiCuentaIgnoraCamposNoModificables() throws Exception {
		DatosMiembro miembro = registrarEIniciarSesionMiembro();
		String cuerpo = """
				{
					"id": 99999,
					"nombre": "Nombre Alterado",
					"cedula": "11111111",
					"correo": "otro@ucab.edu.ve",
					"rol": "ADMINISTRADOR",
					"telefono": "0416-7778899"
				}
				""";

		MvcResult r = mvc.perform(
				put("/api/cuenta").session(miembro.sesion()).contentType(MediaType.APPLICATION_JSON).content(cuerpo))
				.andReturn();

		assertThat(r.getResponse().getStatus()).isEqualTo(200);
		JsonNode body = leerJson(r);
		assertThat(body.get("telefono").asString()).isEqualTo("04167778899");
		assertThat(body.get("nombre").asString()).isEqualTo(miembro.nombre());
		assertThat(body.get("cedula").asString()).isEqualTo(miembro.cedula());
		assertThat(body.get("correo").asString()).isEqualTo(miembro.correo());
		assertThat(body.get("rol").asString()).isEqualTo("MIEMBRO");
	}

	@Test
	void modificarMiCuentaRechazaTelefonoVacioOInvalido() throws Exception {
		DatosMiembro miembro = registrarEIniciarSesionMiembro();

		MvcResult vacio = mvc.perform(put("/api/cuenta").session(miembro.sesion())
				.contentType(MediaType.APPLICATION_JSON).content("{\"telefono\":\"   \"}")).andReturn();
		assertThat(vacio.getResponse().getStatus()).isEqualTo(400);
		assertThat(leerJson(vacio).get("campos").get("telefono").asString()).isEqualTo(CodigosValidacion.OBLIGATORIO);

		MvcResult invalido = mvc.perform(put("/api/cuenta").session(miembro.sesion())
				.contentType(MediaType.APPLICATION_JSON).content("{\"telefono\":\"0414-12\"}")).andReturn();
		assertThat(invalido.getResponse().getStatus()).isEqualTo(400);
		assertThat(leerJson(invalido).get("campos").get("telefono").asString()).isEqualTo(CodigosValidacion.FORMATO);
	}

	@Test
	void modificarMiCuentaExigeAmbasClavesCuandoSoloSeEnviaUna() throws Exception {
		DatosMiembro miembro = registrarEIniciarSesionMiembro();

		String soloNueva = "{\"telefono\":\"0414-1234567\",\"claveNueva\":\"ClaveValida123\"}";
		MvcResult r1 = mvc.perform(put("/api/cuenta").session(miembro.sesion())
				.contentType(MediaType.APPLICATION_JSON).content(soloNueva)).andReturn();
		assertThat(r1.getResponse().getStatus()).isEqualTo(400);
		assertThat(leerJson(r1).get("campos").get("claveActual").asString()).isEqualTo(CodigosValidacion.OBLIGATORIO);

		String soloActual = "{\"telefono\":\"0414-1234567\",\"claveActual\":\"" + CLAVE_INICIAL + "\"}";
		MvcResult r2 = mvc.perform(put("/api/cuenta").session(miembro.sesion())
				.contentType(MediaType.APPLICATION_JSON).content(soloActual)).andReturn();
		assertThat(r2.getResponse().getStatus()).isEqualTo(400);
		assertThat(leerJson(r2).get("campos").get("claveNueva").asString()).isEqualTo(CodigosValidacion.OBLIGATORIO);
	}

	@Test
	void modificarMiCuentaRechazaClaveNuevaCortaOMayorA72Bytes() throws Exception {
		DatosMiembro miembro = registrarEIniciarSesionMiembro();

		String corta = """
				{
					"telefono": "0414-1234567",
					"claveActual": "%s",
					"claveNueva": "1234567"
				}
				""".formatted(CLAVE_INICIAL);
		MvcResult rCorta = mvc.perform(
				put("/api/cuenta").session(miembro.sesion()).contentType(MediaType.APPLICATION_JSON).content(corta))
				.andReturn();
		assertThat(rCorta.getResponse().getStatus()).isEqualTo(400);
		assertThat(leerJson(rCorta).get("campos").get("claveNueva").asString())
				.isEqualTo(CodigosValidacion.LONGITUD_MINIMA);

		String larga = """
				{
					"telefono": "0414-1234567",
					"claveActual": "%s",
					"claveNueva": "%s"
				}
				""".formatted(CLAVE_INICIAL, "a".repeat(73));
		MvcResult rLarga = mvc.perform(
				put("/api/cuenta").session(miembro.sesion()).contentType(MediaType.APPLICATION_JSON).content(larga))
				.andReturn();
		assertThat(rLarga.getResponse().getStatus()).isEqualTo(400);
		assertThat(leerJson(rLarga).get("campos").get("claveNueva").asString())
				.isEqualTo(CodigosValidacion.LONGITUD_MAXIMA);
	}

	@Test
	void modificarMiCuentaRechazaClaveActualIncorrectaYNoGuardaTelefono() throws Exception {
		DatosMiembro miembro = registrarEIniciarSesionMiembro();
		String cuerpo = """
				{
					"telefono": "0424-0001122",
					"claveActual": "ClaveEquivocada",
					"claveNueva": "NuevaClave2026"
				}
				""";

		MvcResult r = mvc.perform(
				put("/api/cuenta").session(miembro.sesion()).contentType(MediaType.APPLICATION_JSON).content(cuerpo))
				.andReturn();

		assertThat(r.getResponse().getStatus()).isEqualTo(400);
		JsonNode body = leerJson(r);
		assertThat(body.get("mensaje").asString()).isEqualTo(CodigosValidacion.CLAVE_ACTUAL_INCORRECTA);
		assertThat(body.get("campos").get("claveActual").asString())
				.isEqualTo(CodigosValidacion.CLAVE_ACTUAL_INCORRECTA);

		// Verifica que el telefono no cambio tras el rechazo.
		MvcResult consulta = mvc.perform(get("/api/cuenta").session(miembro.sesion())).andReturn();
		assertThat(leerJson(consulta).get("telefono").asString()).isEqualTo(miembro.telefonoNormalizado());
	}

	@Test
	void sinSesionVerificarClaveDa401() throws Exception {
		String cuerpo = "{\"claveActual\":\"Cualquiera123\"}";
		MvcResult r = mvc
				.perform(post("/api/cuenta/verificar-clave").contentType(MediaType.APPLICATION_JSON).content(cuerpo))
				.andReturn();

		assertThat(r.getResponse().getStatus()).isEqualTo(401);
	}

	@Test
	void verificarClaveActualRespondeTrueOFalseSegunCoincida() throws Exception {
		DatosMiembro miembro = registrarEIniciarSesionMiembro();

		MvcResult ok = mvc.perform(post("/api/cuenta/verificar-clave").session(miembro.sesion())
				.contentType(MediaType.APPLICATION_JSON).content("{\"claveActual\":\"" + CLAVE_INICIAL + "\"}"))
				.andReturn();
		assertThat(ok.getResponse().getStatus()).isEqualTo(200);
		assertThat(leerJson(ok).get("valida").asBoolean()).isTrue();

		MvcResult mal = mvc.perform(post("/api/cuenta/verificar-clave").session(miembro.sesion())
				.contentType(MediaType.APPLICATION_JSON).content("{\"claveActual\":\"ClaveIncorrecta\"}"))
				.andReturn();
		assertThat(mal.getResponse().getStatus()).isEqualTo(200);
		assertThat(leerJson(mal).get("valida").asBoolean()).isFalse();
	}

	@Test
	void modificarMiCuentaRechazaClaveNuevaIgualALaActual() throws Exception {
		DatosMiembro miembro = registrarEIniciarSesionMiembro();
		String cuerpo = """
				{
					"telefono": "0414-1234567",
					"claveActual": "%s",
					"claveNueva": "%s"
				}
				""".formatted(CLAVE_INICIAL, CLAVE_INICIAL);

		MvcResult r = mvc.perform(
				put("/api/cuenta").session(miembro.sesion()).contentType(MediaType.APPLICATION_JSON).content(cuerpo))
				.andReturn();

		assertThat(r.getResponse().getStatus()).isEqualTo(400);
		JsonNode body = leerJson(r);
		assertThat(body.get("mensaje").asString()).isEqualTo(CodigosValidacion.CLAVE_IGUAL_ACTUAL);
		assertThat(body.get("campos").get("claveNueva").asString()).isEqualTo(CodigosValidacion.CLAVE_IGUAL_ACTUAL);
	}
}