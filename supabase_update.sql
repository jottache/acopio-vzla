-- Supabase Update Script para Sistema de Acopio (JSONB Detalles)

-- 1. Añadir la columna de detalles a la tabla de inventario si no existe
ALTER TABLE inventario 
ADD COLUMN IF NOT EXISTS detalles JSONB DEFAULT '{}'::jsonb;

-- 2. Crear función RPC para actualizar el inventario atómicamente
-- Esta función suma la cantidad al ítem específico en el JSONB y actualiza el total
CREATE OR REPLACE FUNCTION registrar_ingreso_detalle(
  p_centro_id UUID, 
  p_categoria_id UUID, 
  p_item_nombre TEXT, 
  p_cantidad INT
) RETURNS void AS $$
DECLARE
  v_inventario_id UUID;
  v_current_detalles JSONB;
  v_new_cantidad_item INT;
BEGIN
  -- Convertir nombre a mayúsculas para evitar duplicidad por typos (ej. 'paracetamol' vs 'PARACETAMOL')
  p_item_nombre := UPPER(TRIM(p_item_nombre));

  -- Buscar si ya existe el registro de inventario para este centro y categoría
  SELECT id, detalles INTO v_inventario_id, v_current_detalles
  FROM inventario
  WHERE centro_id = p_centro_id AND categoria_id = p_categoria_id;

  IF FOUND THEN
    -- Calcular la nueva cantidad del ítem específico dentro del JSON
    v_new_cantidad_item := COALESCE((v_current_detalles->>p_item_nombre)::INT, 0) + p_cantidad;

    -- Actualizar el inventario existente
    UPDATE inventario
    SET 
      detalles = jsonb_set(
        detalles, 
        array[p_item_nombre], 
        to_jsonb(v_new_cantidad_item)
      ),
      cantidad = cantidad + p_cantidad
    WHERE id = v_inventario_id;

  ELSE
    -- Crear el nuevo registro de inventario si no existía la categoría en ese centro
    INSERT INTO inventario (centro_id, categoria_id, cantidad, detalles)
    VALUES (
      p_centro_id, 
      p_categoria_id, 
      p_cantidad, 
      jsonb_build_object(p_item_nombre, p_cantidad)
    );
  END IF;

  -- El Trigger `tr_actualizar_estado_semaforo` (del script anterior) 
  -- se encargará automáticamente de re-calcular si es Crítico, Suficiente o Saturado
  -- basándose en la nueva `cantidad` total.
END;
$$ LANGUAGE plpgsql;

-- 3. Habilitar que usuarios autenticados puedan llamar a esta función a través del cliente RPC
-- No necesitamos permisos extra porque las políticas de RLS aplican también a las funciones SECURITY INVOKER (comportamiento por defecto)
