-- Supabase Update Script V2 (Edición de Detalles JSONB)

CREATE OR REPLACE FUNCTION modificar_item_inventario(
  p_centro_id UUID, 
  p_categoria_id UUID, 
  p_old_item_nombre TEXT, 
  p_new_item_nombre TEXT, 
  p_new_cantidad INT
) RETURNS void AS $$
DECLARE
  v_inventario_id UUID;
  v_current_detalles JSONB;
  v_old_cantidad INT;
  v_new_item_current_qty INT;
  v_new_detalles JSONB;
BEGIN
  -- Normalizar los nombres de los ítems
  p_old_item_nombre := UPPER(TRIM(p_old_item_nombre));
  p_new_item_nombre := UPPER(TRIM(p_new_item_nombre));

  -- Buscar el registro de inventario
  SELECT id, detalles INTO v_inventario_id, v_current_detalles
  FROM inventario
  WHERE centro_id = p_centro_id AND categoria_id = p_categoria_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Inventario no encontrado';
  END IF;

  -- Obtener la cantidad antigua que tenía este ítem
  v_old_cantidad := COALESCE((v_current_detalles->>p_old_item_nombre)::INT, 0);

  IF v_old_cantidad = 0 AND NOT (v_current_detalles ? p_old_item_nombre) THEN
      RAISE EXCEPTION 'El ítem a modificar no existe en el inventario';
  END IF;

  -- 1. Eliminar el ítem viejo del JSON
  v_new_detalles := v_current_detalles - p_old_item_nombre;

  IF p_new_cantidad > 0 THEN
    -- Si el nuevo nombre es distinto al viejo, verificamos si YA EXISTÍA el nuevo nombre para sumar
    -- Si el nuevo nombre es el mismo que el viejo, entonces v_new_item_current_qty será 0 porque ya lo borramos lógicamente
    IF p_new_item_nombre = p_old_item_nombre THEN
      v_new_item_current_qty := 0;
    ELSE
      v_new_item_current_qty := COALESCE((v_new_detalles->>p_new_item_nombre)::INT, 0);
    END IF;

    -- 2. Insertar o actualizar el nuevo nombre con la cantidad sumada
    v_new_detalles := jsonb_set(
      v_new_detalles, 
      array[p_new_item_nombre], 
      to_jsonb(v_new_item_current_qty + p_new_cantidad)
    );
  END IF;

  -- 3. Actualizar la base de datos
  UPDATE inventario
  SET 
    detalles = v_new_detalles,
    cantidad = cantidad - v_old_cantidad + p_new_cantidad
  WHERE id = v_inventario_id;

END;
$$ LANGUAGE plpgsql;
