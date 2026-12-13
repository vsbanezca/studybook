package ve.edu.ucab.studybook.control.equipamiento;

import java.util.List;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import ve.edu.ucab.studybook.model.Equipamiento;

@RestController
@RequestMapping("/api/equipamientos")
public class EquipamientoController {

    private final EquipamientoService equipamientoService;

    public EquipamientoController(EquipamientoService equipamientoService) {
        this.equipamientoService = equipamientoService;
    }

    @GetMapping
    public List<Equipamiento> consultarPorEspacio(@RequestParam Long espacioId) {
        return equipamientoService.consultarPorEspacio(espacioId);
    }

    @PostMapping
    public Equipamiento crearEquipamiento(@Valid @RequestBody EquipamientoRequest request) {
        return equipamientoService.crearEquipamiento(request);
    }

    @PatchMapping("/{id}")
    public Equipamiento actualizarEquipamiento(
        @PathVariable Long id,
        @Valid @RequestBody EquipamientoRequest request) {
        return equipamientoService.actualizarEquipamiento(id, request);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void eliminarEquipamiento(@PathVariable Long id) {
        equipamientoService.eliminarEquipamiento(id);
    }
}