-- Supabase Update Script V7 (Creación del Bucket de Imágenes de Centros de Acopio y Políticas RLS)

-- 1. Insertar el bucket público 'centros-imagenes' en storage.buckets si no existe
INSERT INTO storage.buckets (id, name, public)
VALUES ('centros-imagenes', 'centros-imagenes', true)
ON CONFLICT (id) DO NOTHING;


-- 3. Limpiar políticas previas para evitar conflictos al re-ejecutar
DROP POLICY IF EXISTS "Permitir lectura publica de imagenes" ON storage.objects;
DROP POLICY IF EXISTS "Permitir subida de imagenes a autenticados" ON storage.objects;
DROP POLICY IF EXISTS "Permitir actualizacion de imagenes a autenticados" ON storage.objects;
DROP POLICY IF EXISTS "Permitir borrado de imagenes a autenticados" ON storage.objects;

-- 4. Crear políticas específicas para el bucket 'centros-imagenes'
CREATE POLICY "Permitir lectura publica de imagenes" 
ON storage.objects FOR SELECT 
USING (bucket_id = 'centros-imagenes');

CREATE POLICY "Permitir subida de imagenes a autenticados" 
ON storage.objects FOR INSERT 
WITH CHECK (bucket_id = 'centros-imagenes' AND auth.role() = 'authenticated');

CREATE POLICY "Permitir actualizacion de imagenes a autenticados" 
ON storage.objects FOR UPDATE 
USING (bucket_id = 'centros-imagenes' AND auth.role() = 'authenticated');

CREATE POLICY "Permitir borrado de imagenes a autenticados" 
ON storage.objects FOR DELETE 
USING (bucket_id = 'centros-imagenes' AND auth.role() = 'authenticated');
