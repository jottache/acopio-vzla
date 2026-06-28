-- Supabase Update Script V4 (Mejora en Logística de Despacho y Trigger de Liberación)

-- 1. Actualizar la función del trigger para que maneje la cancelación (estado 'cancelada') y eliminación (DELETE) de rutas
CREATE OR REPLACE FUNCTION actualizar_estado_localidad_despacho()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    -- Si la ruta se elimina, devolver el estado de la localidad a 'Pendiente'
    UPDATE localidades 
    SET estado_abastecimiento = 'Pendiente',
        abastecida_hasta = NULL
    WHERE id = OLD.localidad_id;
  ELSIF NEW.status = 'activa' THEN
    UPDATE localidades 
    SET estado_abastecimiento = 'En Camino'
    WHERE id = NEW.localidad_id;
  ELSIF NEW.status = 'completada' THEN
    -- Cuando llega, la localidad se marca como Abastecida por 24 horas
    UPDATE localidades 
    SET estado_abastecimiento = 'Abastecida',
        abastecida_hasta = NOW() + INTERVAL '24 hours'
    WHERE id = NEW.localidad_id;
  ELSIF NEW.status = 'cancelada' THEN
    -- Si se cancela la ruta, volver a 'Pendiente'
    UPDATE localidades 
    SET estado_abastecimiento = 'Pendiente',
        abastecida_hasta = NULL
    WHERE id = NEW.localidad_id;
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

-- 2. Eliminar el trigger anterior si existe y crearlo de nuevo soportando DELETE
DROP TRIGGER IF EXISTS tr_actualizar_estado_localidad ON rutas_despacho;

CREATE TRIGGER tr_actualizar_estado_localidad
AFTER INSERT OR UPDATE OR DELETE ON rutas_despacho
FOR EACH ROW EXECUTE FUNCTION actualizar_estado_localidad_despacho();
