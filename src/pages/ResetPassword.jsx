import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { ShieldCheck, Eye, EyeOff, Loader2 } from 'lucide-react';

export default function ResetPassword() {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);
  const [sessionCheck, setSessionCheck] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    // Verificar si existe sesión (el hash fragment de Supabase se procesa automáticamente al cargar)
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session) {
        setError('El enlace de recuperación no es válido o ha expirado. Por favor, solicita uno nuevo.');
      }
      setSessionCheck(false);
    });
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess(false);

    if (password.length < 6) {
      setError('La contraseña debe tener al menos 6 caracteres.');
      return;
    }

    if (password !== confirmPassword) {
      setError('Las contraseñas no coinciden.');
      return;
    }

    try {
      setLoading(true);
      const { error: updateError } = await supabase.auth.updateUser({
        password: password
      });

      if (updateError) {
        throw updateError;
      }

      setSuccess(true);
      setTimeout(() => {
        navigate('/admin');
      }, 3000);
    } catch (err) {
      setError(err.message || 'Error al actualizar contraseña.');
    } finally {
      setLoading(false);
    }
  };

  const inputClass = "w-full p-3 rounded-lg border border-slate-300 bg-white/80 text-base outline-none focus:ring-2 focus:ring-blue-500 transition-shadow placeholder-slate-400";
  const labelClass = "block text-sm text-slate-600 font-semibold mb-1.5";

  if (sessionCheck) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="flex flex-col items-center gap-2 text-slate-500">
          <Loader2 size={32} className="animate-spin text-blue-600" />
          <span className="text-sm font-semibold">Validando credenciales de seguridad...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="glass-panel w-full max-w-md p-8 flex flex-col gap-6">
        <div className="flex flex-col items-center text-center gap-2">
          <div className="bg-blue-100 p-3 rounded-full mb-2">
            <ShieldCheck size={32} className="text-blue-600" />
          </div>
          <h2 className="text-2xl font-bold text-slate-900 m-0">Nueva Contraseña</h2>
          <p className="text-sm text-slate-500 m-0">Ingresa tu nueva credencial de acceso</p>
        </div>

        {error && (
          <div className="bg-red-100 text-red-600 p-3 rounded-lg text-sm text-center font-medium border border-red-200">
            {error}
          </div>
        )}

        {success ? (
          <div className="bg-green-100 text-green-700 p-4 rounded-lg text-center font-bold border border-green-200 leading-relaxed text-sm flex flex-col gap-2">
            <span>¡Contraseña actualizada con éxito!</span>
            <span className="text-xs font-semibold text-green-600 animate-pulse">Redirigiendo a tu panel...</span>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col gap-5">
            <div className="relative">
              <label htmlFor="new-pass" className={labelClass}>Nueva Contraseña</label>
              <div className="relative">
                <input 
                  id="new-pass"
                  type={showPassword ? "text" : "password"}
                  required 
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Mínimo 6 caracteres"
                  className={inputClass}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-3.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="confirm-pass" className={labelClass}>Confirmar Contraseña</label>
              <input 
                id="confirm-pass"
                type={showPassword ? "text" : "password"}
                required 
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repite la contraseña"
                className={inputClass}
              />
            </div>

            <button 
              type="submit" 
              disabled={loading || !!error} 
              className="w-full btn btn-primary bg-blue-600 hover:bg-blue-700 text-white py-3 rounded-lg font-bold text-lg mt-2 transition-colors disabled:opacity-50"
            >
              {loading ? 'Guardando...' : 'Establecer Contraseña'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
