import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import { LogIn, KeyRound, ArrowLeft } from 'lucide-react';
import { supabase } from '../lib/supabase';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showResetForm, setShowResetForm] = useState(false);
  const [resetSuccess, setResetSuccess] = useState(false);
  
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    
    const { error: signInError } = await login(email, password);
    
    if (signInError) {
      setError(signInError.message);
      setLoading(false);
    } else {
      navigate('/admin');
    }
  };

  const handleResetRequest = async (e) => {
    e.preventDefault();
    setError('');
    setResetSuccess(false);
    setLoading(true);

    const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin + '/reset-password'
    });

    if (resetError) {
      setError(resetError.message);
    } else {
      setResetSuccess(true);
    }
    setLoading(false);
  };

  const inputClass = "w-full p-3 rounded-lg border border-slate-300 bg-white/80 text-base outline-none focus:ring-2 focus:ring-blue-500 transition-shadow placeholder-slate-400";
  const labelClass = "block text-sm text-slate-600 font-semibold mb-1.5";

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="glass-panel w-full max-w-md p-8 flex flex-col gap-6">
        
        {!showResetForm ? (
          <>
            <div className="flex flex-col items-center text-center gap-2">
              <div className="bg-blue-100 p-3 rounded-full mb-2">
                <LogIn size={32} className="text-blue-600" />
              </div>
              <h2 className="text-2xl font-bold text-slate-900 m-0">Acceso a Centros</h2>
              <p className="text-sm text-slate-500 m-0">Exclusivo para administradores y voluntarios</p>
            </div>
            
            {error && (
              <div className="bg-red-100 text-red-600 p-3 rounded-lg text-sm text-center font-medium border border-red-200">
                {error}
              </div>
            )}
            
            <form onSubmit={handleSubmit} className="flex flex-col gap-5">
              <div>
                <label htmlFor="email" className={labelClass}>Correo Electrónico</label>
                <input 
                  id="email"
                  type="email" 
                  required 
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="voluntario@acopio.org"
                  className={inputClass}
                />
              </div>
              
              <div>
                <div className="flex justify-between items-center mb-1.5">
                  <label htmlFor="password" className="text-sm text-slate-600 font-semibold m-0">Contraseña</label>
                  <button 
                    type="button"
                    onClick={() => { setShowResetForm(true); setError(''); setResetSuccess(false); }}
                    className="text-xs text-blue-600 hover:text-blue-800 font-bold hover:underline bg-none border-none cursor-pointer"
                  >
                    ¿Olvidaste tu contraseña?
                  </button>
                </div>
                <input 
                  id="password"
                  type="password" 
                  required 
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className={inputClass}
                />
              </div>
              
              <button 
                type="submit" 
                disabled={loading} 
                className="w-full btn btn-primary bg-blue-600 hover:bg-blue-700 text-white py-3 rounded-lg font-bold text-lg mt-2 transition-colors disabled:opacity-50"
              >
                {loading ? 'Ingresando...' : 'Iniciar Sesión'}
              </button>
            </form>
          </>
        ) : (
          <>
            <div className="flex flex-col items-center text-center gap-2">
              <div className="bg-blue-100 p-3 rounded-full mb-2">
                <KeyRound size={32} className="text-blue-600" />
              </div>
              <h2 className="text-2xl font-bold text-slate-900 m-0">Recuperar Contraseña</h2>
              <p className="text-sm text-slate-500 m-0">Te enviaremos un enlace seguro para restablecerla</p>
            </div>
            
            {error && (
              <div className="bg-red-100 text-red-600 p-3 rounded-lg text-sm text-center font-medium border border-red-200">
                {error}
              </div>
            )}

            {resetSuccess && (
              <div className="bg-green-100 text-green-700 p-4 rounded-lg text-xs text-center font-bold border border-green-200 leading-relaxed">
                ¡Enlace enviado! Revisa tu bandeja de entrada y da clic en el enlace para restablecer tu contraseña.
              </div>
            )}
            
            <form onSubmit={handleResetRequest} className="flex flex-col gap-5">
              <div>
                <label htmlFor="reset-email" className={labelClass}>Correo Registrado</label>
                <input 
                  id="reset-email"
                  type="email" 
                  required 
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="voluntario@acopio.org"
                  className={inputClass}
                />
              </div>
              
              <button 
                type="submit" 
                disabled={loading || resetSuccess} 
                className="w-full btn btn-primary bg-blue-600 hover:bg-blue-700 text-white py-3 rounded-lg font-bold text-lg mt-2 transition-colors disabled:opacity-50"
              >
                {loading ? 'Enviando enlace...' : 'Enviar Enlace de Recuperación'}
              </button>

              <button 
                type="button"
                onClick={() => { setShowResetForm(false); setError(''); }}
                className="flex items-center justify-center gap-1.5 text-xs text-slate-500 hover:text-slate-700 font-bold hover:underline mt-1 bg-none border-none cursor-pointer self-center"
              >
                <ArrowLeft size={14} /> Volver al Inicio de Sesión
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
