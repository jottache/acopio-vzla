-- Supabase Update Script V6 (Perfil de Veracidad para Centros de Acopio)

-- 1. Agregar nuevas columnas de perfil a la tabla centros_acopio
ALTER TABLE centros_acopio 
ADD COLUMN IF NOT EXISTS encargado TEXT,
ADD COLUMN IF NOT EXISTS documento_identidad TEXT,
ADD COLUMN IF NOT EXISTS imagen_url TEXT,
ADD COLUMN IF NOT EXISTS descripcion TEXT,
ADD COLUMN IF NOT EXISTS mapa_url TEXT;
