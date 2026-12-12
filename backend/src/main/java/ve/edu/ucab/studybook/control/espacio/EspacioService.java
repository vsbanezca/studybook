package ve.edu.ucab.studybook.control.espacio;

import java.time.Clock;
import java.time.LocalDateTime;
import java.util.List;

import org.springframework.stereotype.Service;

import ve.edu.ucab.studybook.control.equipamiento.EquipamientoRepository;
import ve.edu.ucab.studybook.control.reserva.ReservaRepository;
import ve.edu.ucab.studybook.control.reserva.ReservaValidador;
import ve.edu.ucab.studybook.exceptions.CodigosValidacion;
import ve.edu.ucab.studybook.exceptions.NoEncontradoException;
import ve.edu.ucab.studybook.exceptions.ValidacionException;
import ve.edu.ucab.studybook.model.Espacio;
import ve.edu.ucab.studybook.model.EstadoReserva;
import ve.edu.ucab.studybook.model.Reserva;

@Service
public class EspacioService {

	private final EspacioRepository repositorio;
	private final EquipamientoRepository equipamientoRepository;
	private final ReservaRepository reservaRepository;
	private final ReservaValidador reservaValidador;
	private final Clock reloj;

	public EspacioService(EspacioRepository repositorio, EquipamientoRepository equipamientoRepository,
			ReservaRepository reservaRepository, ReservaValidador reservaValidador, Clock reloj) {
		this.repositorio = repositorio;
		this.equipamientoRepository = equipamientoRepository;
		this.reservaRepository = reservaRepository;
		this.reservaValidador = reservaValidador;
		this.reloj = reloj;
	}

	public List<Espacio> consultarEspacios() {
		return repositorio.listar();
	}

	/** El formato ya lo valido Bean Validation en EspacioRequest. */
	public Espacio crearEspacio(EspacioRequest request) {
		String descripcion = request.getDescripcion() == null ? "" : request.getDescripcion().trim();
		return repositorio
				.guardarSiNoExiste(new Espacio(null, request.getNombre().trim(), request.getUbicacion().trim(),
						request.getPiso().trim(), descripcion, request.getCapacidad()))
				.orElseThrow(() -> ValidacionException.deRegla(CodigosValidacion.ESPACIO_REPETIDO, "nombre"));
	}

	public void eliminarEspacio(Long id) {
		if (repositorio.buscarPorId(id).isEmpty()) {
			throw new NoEncontradoException(CodigosValidacion.ESPACIO_NO_EXISTE);
		}
		LocalDateTime ahora = LocalDateTime.now(reloj);
		for (Reserva reserva : reservaRepository.listarPorEspacio(id)) {
			if (reserva.estado() == EstadoReserva.ACTIVA
					&& !reservaValidador.esPasada(reserva.fecha(), reserva.horaInicio(), ahora)) {
				reservaRepository.actualizar(reserva.conEstado(EstadoReserva.CANCELADA));
			}
		}
		equipamientoRepository.eliminarPorEspacio(id);
		repositorio.eliminar(id);
	}
}
