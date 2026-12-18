package in.canteen;

import java.util.Map;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;

@RestControllerAdvice
class Errors extends ResponseEntityExceptionHandler {
    // Also catch races that occur after the explicit version check, at flush.
    @ExceptionHandler(OptimisticLockingFailureException.class)
    ResponseEntity<?> stale() {
        return ResponseEntity.status(HttpStatus.PRECONDITION_FAILED).body(Map.of("error","Catalog entry changed"));
    }

    @ExceptionHandler(DataIntegrityViolationException.class)
    ResponseEntity<?> conflict() {
        return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of("error","Record conflict"));
    }
}
