-- Supabase Update Script V8 (Rol de Super Administrador y Puntos de Ayuda)

-- 1. Crear tabla de super administradores
CREATE TABLE IF NOT EXISTS super_admins (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Habilitar RLS en super_admins y dar lectura pública
ALTER TABLE super_admins ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Lectura pública de super_admins" ON super_admins;
CREATE POLICY "Lectura pública de super_admins" ON super_admins FOR SELECT USING (true);

-- Trigger para agregar automáticamente a superadmin@acopio.org como Super Admin al registrarse
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.email = 'superadmin@acopio.org' THEN
    INSERT INTO public.super_admins (id) VALUES (NEW.id);
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 2. Desactivar el trigger logístico temporalmente para realizar el renombrado
DROP TRIGGER IF EXISTS tr_actualizar_estado_localidad ON rutas_despacho;

-- 3. Renombrar columna en rutas_despacho si aún existe localidad_id
DO $$ 
BEGIN 
  IF EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_name='rutas_despacho' AND column_name='localidad_id'
  ) THEN 
    ALTER TABLE rutas_despacho RENAME COLUMN localidad_id TO punto_ayuda_id;
  END IF; 
END $$;

-- 4. Renombrar tabla localidades a puntos_ayuda si existe
DO $$ 
BEGIN 
  IF EXISTS (
    SELECT 1 
    FROM information_schema.tables 
    WHERE table_name='localidades'
  ) THEN 
    ALTER TABLE localidades RENAME TO puntos_ayuda;
  END IF; 
END $$;

ALTER TABLE puntos_ayuda ADD COLUMN IF NOT EXISTS tipo TEXT DEFAULT 'Comunidad';
ALTER TABLE puntos_ayuda ADD COLUMN IF NOT EXISTS necesidades TEXT[] DEFAULT '{}';
ALTER TABLE puntos_ayuda ADD COLUMN IF NOT EXISTS direccion TEXT DEFAULT '';
ALTER TABLE puntos_ayuda ADD COLUMN IF NOT EXISTS mapa_url TEXT;

-- Añadir constraint para validar los tipos permitidos
ALTER TABLE puntos_ayuda DROP CONSTRAINT IF EXISTS chk_tipo_punto;
ALTER TABLE puntos_ayuda ADD CONSTRAINT chk_tipo_punto CHECK (tipo IN ('Hospital', 'Refugio', 'Comunidad'));

-- 5. Crear la nueva función del trigger sobre la tabla puntos_ayuda
CREATE OR REPLACE FUNCTION actualizar_estado_localidad_despacho()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    UPDATE puntos_ayuda 
    SET estado_abastecimiento = 'Pendiente',
        abastecida_hasta = NULL
    WHERE id = OLD.punto_ayuda_id;
  ELSIF NEW.status = 'activa' THEN
    UPDATE puntos_ayuda 
    SET estado_abastecimiento = 'En Camino'
    WHERE id = NEW.punto_ayuda_id;
  ELSIF NEW.status = 'completada' THEN
    UPDATE puntos_ayuda 
    SET estado_abastecimiento = 'Abastecida',
        abastecida_hasta = NOW() + INTERVAL '24 hours'
    WHERE id = NEW.punto_ayuda_id;
  ELSIF NEW.status = 'cancelada' THEN
    UPDATE puntos_ayuda 
    SET estado_abastecimiento = 'Pendiente',
        abastecida_hasta = NULL
    WHERE id = NEW.punto_ayuda_id;
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Re-crear el trigger logístico sobre la tabla de despachos
CREATE TRIGGER tr_actualizar_estado_localidad
AFTER INSERT OR UPDATE OR DELETE ON rutas_despacho
FOR EACH ROW EXECUTE FUNCTION actualizar_estado_localidad_despacho();

-- 6. Configurar RLS de puntos_ayuda
ALTER TABLE puntos_ayuda ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Lectura pública de localidades" ON puntos_ayuda;
DROP POLICY IF EXISTS "Lectura pública de puntos" ON puntos_ayuda;
DROP POLICY IF EXISTS "SuperAdmin insert puntos_ayuda" ON puntos_ayuda;
DROP POLICY IF EXISTS "SuperAdmin update puntos_ayuda" ON puntos_ayuda;
DROP POLICY IF EXISTS "SuperAdmin delete puntos_ayuda" ON puntos_ayuda;

CREATE POLICY "Lectura pública de puntos" ON puntos_ayuda
  FOR SELECT USING (true);

CREATE POLICY "SuperAdmin insert puntos_ayuda" ON puntos_ayuda
  FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM super_admins WHERE id = auth.uid())
  );

CREATE POLICY "SuperAdmin update puntos_ayuda" ON puntos_ayuda
  FOR UPDATE USING (
    EXISTS (SELECT 1 FROM super_admins WHERE id = auth.uid())
  ) WITH CHECK (
    EXISTS (SELECT 1 FROM super_admins WHERE id = auth.uid())
  );

CREATE POLICY "SuperAdmin delete puntos_ayuda" ON puntos_ayuda
  FOR DELETE USING (
    EXISTS (SELECT 1 FROM super_admins WHERE id = auth.uid())
  );

-- 7. Configurar RLS de centros_acopio para permitir gestión del Super Admin
DROP POLICY IF EXISTS "SuperAdmin puede insertar centros" ON centros_acopio;
DROP POLICY IF EXISTS "SuperAdmin puede actualizar centros" ON centros_acopio;
DROP POLICY IF EXISTS "SuperAdmin puede eliminar centros" ON centros_acopio;

CREATE POLICY "SuperAdmin puede insertar centros" ON centros_acopio
  FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM super_admins WHERE id = auth.uid())
  );

CREATE POLICY "SuperAdmin puede actualizar centros" ON centros_acopio
  FOR UPDATE USING (
    EXISTS (SELECT 1 FROM super_admins WHERE id = auth.uid())
  ) WITH CHECK (
    EXISTS (SELECT 1 FROM super_admins WHERE id = auth.uid())
  );

CREATE POLICY "SuperAdmin puede eliminar centros" ON centros_acopio
  FOR DELETE USING (
    EXISTS (SELECT 1 FROM super_admins WHERE id = auth.uid())
  );

-- 8. Asegurar que las notificaciones de realtime se envíen para la nueva tabla puntos_ayuda
DROP PUBLICATION IF EXISTS supabase_realtime;
CREATE PUBLICATION supabase_realtime FOR ALL TABLES;

-- 9. Forzar la recarga del cache de esquema de PostgREST
NOTIFY pgrst, 'reload schema';
