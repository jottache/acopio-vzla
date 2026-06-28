import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { Activity, Package, Truck } from 'lucide-react';

export default function TraceabilityFeed() {
  const [movimientos, setMovimientos] = useState([]);

  useEffect(() => {
    // Carga inicial
    const fetchMovimientos = async () => {
      const { data } = await supabase
        .from('historial_movimientos')
        .select(`
          id,
          descripcion,
          tipo,
          created_at,
          centros_acopio ( nombre )
        `)
        .order('created_at', { ascending: false })
        .limit(10);
        
      if (data) setMovimientos(data);
    };

    fetchMovimientos();

    // Suscripción a nuevos movimientos
    const subscription = supabase
      .channel('public:historial_movimientos')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'historial_movimientos' },
        (payload) => {
          supabase
            .from('centros_acopio')
            .select('nombre')
            .eq('id', payload.new.centro_id)
            .single()
            .then(({ data }) => {
              const newMovimiento = {
                ...payload.new,
                centros_acopio: data
              };
              setMovimientos((prev) => [newMovimiento, ...prev].slice(0, 10));
            });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(subscription);
    };
  }, []);

  const formatTime = (dateString) => {
    const date = new Date(dateString);
    const datePart = date.toLocaleDateString([], { day: '2-digit', month: '2-digit' });
    const timePart = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    return `${datePart} - ${timePart}`;
  };

  return (
    <div className="glass-panel p-6 flex flex-col h-full bg-white/70">
      <div className="flex items-center gap-2 border-b border-slate-400/20 pb-4 mb-4 shrink-0">
        <Activity size={20} className="text-blue-600" />
        <h3 className="font-bold text-lg text-slate-800 m-0">Feed de Trazabilidad</h3>
      </div>
      
      {/* Contenedor con scroll de la línea de tiempo */}
      <div className="flex-1 overflow-y-auto pr-2 min-h-0 relative">
        {movimientos.length === 0 ? (
          <p className="text-sm text-slate-500 italic text-center py-8">No hay movimientos recientes.</p>
        ) : (
          <div className="relative pl-6 border-l-2 border-slate-200 ml-3 flex flex-col gap-6 py-2">
            {movimientos.map((mov) => {
              const isIngreso = mov.tipo === 'ingreso';
              return (
                <div key={mov.id} className="relative">
                  {/* Icono de la Línea de Tiempo */}
                  <span className={`absolute -left-[35px] top-0.5 flex items-center justify-center w-7 h-7 rounded-full border-2 border-white shadow-md ${
                    isIngreso ? 'bg-green-500 text-white' : 'bg-amber-500 text-white'
                  }`}>
                    {isIngreso ? <Package size={14} /> : <Truck size={14} />}
                  </span>

                  {/* Tarjeta del Evento */}
                  <div className="flex flex-col gap-1 bg-white/50 border border-slate-100 rounded-xl p-3 hover:bg-white/80 transition-colors shadow-sm">
                    <div className="flex justify-between items-center w-full">
                      <span className="font-bold text-xs text-slate-700 truncate max-w-[70%]">
                        {mov.centros_acopio?.nombre || 'Centro'}
                      </span>
                      <span className="text-[10px] text-slate-400 font-medium">
                        {formatTime(mov.created_at)}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 leading-normal m-0 font-medium">
                      {mov.descripcion}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
