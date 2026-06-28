-- Script SQL para Limpiar Datos de Prueba e Inicializar Base de Datos Real

-- 1. Vaciar las tablas operativas y transaccionales (mantiene los usuarios de Supabase Auth)
TRUNCATE TABLE historial_movimientos CASCADE;
TRUNCATE TABLE rutas_despacho CASCADE;
TRUNCATE TABLE inventario CASCADE;
TRUNCATE TABLE puntos_ayuda CASCADE;
TRUNCATE TABLE centros_acopio CASCADE;

-- 2. Limpiar y re-inicializar las categorías de insumos por defecto
TRUNCATE TABLE categorias CASCADE;
INSERT INTO categorias (nombre) VALUES
  ('Agua Potable'),
  ('Alimentos'),
  ('Medicinas'),
  ('Ropa / Calzado'),
  ('Higiene Personal'),
  ('Primeros Auxilios');

-- NOTA: Tus usuarios registrados en Supabase Auth y sus accesos de Super Admin (en la tabla super_admins) 
-- se mantienen intactos para que no pierdas el control del panel.
