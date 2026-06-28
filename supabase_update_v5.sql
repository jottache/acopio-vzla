-- Supabase Update Script V5 (Corregir permisos de RLS en Trigger usando SECURITY DEFINER)

-- 1. Actualizar la función del trigger para que corra con privilegios de creador (SECURITY DEFINER)
-- Esto permite que la función actualice la tabla 'localidades' sin verse bloqueada por políticas RLS del usuario que ejecuta el insert
CREATE OR REPLACE FUNCTION actualizar_estado_localidad_despacho()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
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
$$ LANGUAGE plpgsql SECURITY DEFINER; -- <-- Agregado SECURITY DEFINER para evadir bloqueos de RLS

-- 2. Asegurarse de que el trigger esté enlazado correctamente
DROP TRIGGER IF EXISTS tr_actualizar_estado_localidad ON rutas_despacho;

CREATE TRIGGER tr_actualizar_estado_localidad
AFTER INSERT OR UPDATE OR DELETE ON rutas_despacho
FOR EACH ROW EXECUTE FUNCTION actualizar_estado_localidad_despacho();
