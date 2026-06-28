-- Supabase Update Script V3 (Bloqueo de Categorías de Insumos / No Recibir)

-- 1. Agregar columna "recibiendo" a la tabla de inventario si no existe
ALTER TABLE inventario 
ADD COLUMN IF NOT EXISTS recibiendo BOOLEAN DEFAULT true;

-- 2. Modificar la función que calcula el semáforo para que considere la columna "recibiendo"
-- Si recibiendo = false, el estado se fuerza a 'Saturado' para indicar al público que no done más de esta categoría
CREATE OR REPLACE FUNCTION actualizar_estado_semaforo()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.recibiendo = false THEN
    NEW.estado_semaforo := 'Saturado';
  ELSIF NEW.cantidad <= NEW.min_threshold THEN
    NEW.estado_semaforo := 'Crítico';
  ELSIF NEW.cantidad >= NEW.max_threshold THEN
    NEW.estado_semaforo := 'Saturado';
  ELSE
    NEW.estado_semaforo := 'Suficiente';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
