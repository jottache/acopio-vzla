-- Supabase Schema para Sistema de Acopio

-- 1. Crear Tablas

CREATE TABLE centros_acopio (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  nombre TEXT NOT NULL,
  direccion TEXT NOT NULL,
  admin_id UUID REFERENCES auth.users(id) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE categorias (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  nombre TEXT NOT NULL UNIQUE
);

-- Insertar categorías iniciales
INSERT INTO categorias (nombre) VALUES
  ('Alimentos'),
  ('Medicinas'),
  ('Agua Potable'),
  ('Ropa'),
  ('Insumos de Higiene'),
  ('Herramientas/Rescate'),
  ('Artículos para Bebés');

CREATE TABLE inventario (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  centro_id UUID REFERENCES centros_acopio(id) ON DELETE CASCADE,
  categoria_id UUID REFERENCES categorias(id) ON DELETE CASCADE,
  cantidad INTEGER DEFAULT 0,
  min_threshold INTEGER DEFAULT 100, -- Limite inferior para considerar Crítico
  max_threshold INTEGER DEFAULT 1000, -- Limite superior para considerar Saturado
  estado_semaforo TEXT DEFAULT 'Crítico', -- 'Crítico', 'Suficiente', 'Saturado'
  UNIQUE(centro_id, categoria_id)
);

CREATE TABLE localidades (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  nombre TEXT NOT NULL UNIQUE,
  estado_abastecimiento TEXT DEFAULT 'Pendiente', -- 'Pendiente', 'En Camino', 'Abastecida'
  abastecida_hasta TIMESTAMPTZ
);

-- Insertar localidades de ejemplo (La Victoria, Aragua)
INSERT INTO localidades (nombre) VALUES
  ('El Castrillo'),
  ('Centro de La Victoria'),
  ('La Mora'),
  ('Las Mercedes'),
  ('El Recreo');

CREATE TABLE rutas_despacho (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  centro_id UUID REFERENCES centros_acopio(id) ON DELETE CASCADE,
  localidad_id UUID REFERENCES localidades(id) ON DELETE CASCADE,
  status TEXT DEFAULT 'activa', -- 'activa', 'completada'
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE historial_movimientos (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  centro_id UUID REFERENCES centros_acopio(id) ON DELETE CASCADE,
  descripcion TEXT NOT NULL,
  tipo TEXT NOT NULL, -- 'ingreso', 'egreso'
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Habilitar Tiempo Real (Realtime)
-- Configurar publicaciones para que los clientes puedan suscribirse a cambios
alter publication supabase_realtime add table centros_acopio;
alter publication supabase_realtime add table categorias;
alter publication supabase_realtime add table inventario;
alter publication supabase_realtime add table localidades;
alter publication supabase_realtime add table rutas_despacho;
alter publication supabase_realtime add table historial_movimientos;

-- 3. Funciones y Triggers

-- Trigger para calcular estado del semáforo al insertar o actualizar inventario
CREATE OR REPLACE FUNCTION actualizar_estado_semaforo()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.cantidad <= NEW.min_threshold THEN
    NEW.estado_semaforo := 'Crítico';
  ELSIF NEW.cantidad >= NEW.max_threshold THEN
    NEW.estado_semaforo := 'Saturado';
  ELSE
    NEW.estado_semaforo := 'Suficiente';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER tr_actualizar_estado_semaforo
BEFORE INSERT OR UPDATE ON inventario
FOR EACH ROW EXECUTE FUNCTION actualizar_estado_semaforo();


-- Trigger para bloquear localidad temporalmente cuando se crea una ruta
CREATE OR REPLACE FUNCTION actualizar_estado_localidad_despacho()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.status = 'activa' THEN
    UPDATE localidades 
    SET estado_abastecimiento = 'En Camino'
    WHERE id = NEW.localidad_id;
  ELSIF NEW.status = 'completada' THEN
    -- Cuando llega, la localidad se marca como Abastecida por 24 horas (ejemplo)
    UPDATE localidades 
    SET estado_abastecimiento = 'Abastecida',
        abastecida_hasta = NOW() + INTERVAL '24 hours'
    WHERE id = NEW.localidad_id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER tr_actualizar_estado_localidad
AFTER INSERT OR UPDATE ON rutas_despacho
FOR EACH ROW EXECUTE FUNCTION actualizar_estado_localidad_despacho();

-- 4. Seguridad de Nivel de Fila (RLS)

ALTER TABLE centros_acopio ENABLE ROW LEVEL SECURITY;
ALTER TABLE categorias ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventario ENABLE ROW LEVEL SECURITY;
ALTER TABLE localidades ENABLE ROW LEVEL SECURITY;
ALTER TABLE rutas_despacho ENABLE ROW LEVEL SECURITY;
ALTER TABLE historial_movimientos ENABLE ROW LEVEL SECURITY;

-- Políticas Públicas (Solo Lectura) para cualquier usuario (Anonimo o Autenticado)
CREATE POLICY "Lectura pública de centros" ON centros_acopio FOR SELECT USING (true);
CREATE POLICY "Lectura pública de categorias" ON categorias FOR SELECT USING (true);
CREATE POLICY "Lectura pública de inventario" ON inventario FOR SELECT USING (true);
CREATE POLICY "Lectura pública de localidades" ON localidades FOR SELECT USING (true);
CREATE POLICY "Lectura pública de rutas" ON rutas_despacho FOR SELECT USING (true);
CREATE POLICY "Lectura pública de historial" ON historial_movimientos FOR SELECT USING (true);

-- Políticas Restringidas (Autenticados)
-- Los administradores de centros solo pueden insertar/actualizar su propio inventario y despachos
CREATE POLICY "Admin puede actualizar su propio centro" 
ON centros_acopio FOR UPDATE 
USING (auth.uid() = admin_id);

CREATE POLICY "Admin puede gestionar su inventario" 
ON inventario FOR ALL 
USING (auth.uid() IN (SELECT admin_id FROM centros_acopio WHERE id = inventario.centro_id));

CREATE POLICY "Admin puede gestionar rutas desde su centro" 
ON rutas_despacho FOR ALL 
USING (auth.uid() IN (SELECT admin_id FROM centros_acopio WHERE id = rutas_despacho.centro_id));

CREATE POLICY "Admin puede crear historial para su centro" 
ON historial_movimientos FOR INSERT 
WITH CHECK (auth.uid() IN (SELECT admin_id FROM centros_acopio WHERE id = historial_movimientos.centro_id));
