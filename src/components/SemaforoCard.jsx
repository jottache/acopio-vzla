import { Package, AlertTriangle, CheckCircle, XCircle, Lock } from 'lucide-react';

export default function SemaforoCard({ categoria, cantidad, estado, detalles, recibiendo, centroNombre }) {

  const getEstadoConfig = () => {
    if (recibiendo === false) {
      return {
        icon: <Lock size={16} />,
        badgeClass: 'bg-slate-100 text-slate-700 border border-slate-200/80 shadow-sm',
        message: 'No se están recibiendo donaciones de esta categoría por el momento.'
      };
    }

    switch (estado) {
      case 'Crítico':
        return {
          icon: <AlertTriangle size={20} />,
          badgeClass: 'bg-red-100 text-red-600',
          message: 'Prioridad máxima. Se necesita urgente.'
        };
      case 'Suficiente':
        return {
          icon: <CheckCircle size={20} />,
          badgeClass: 'bg-green-100 text-green-600',
          message: 'Stock estable. Recibir solo si es necesario.'
        };
      case 'Saturado':
        return {
          icon: <XCircle size={20} />,
          badgeClass: 'bg-amber-100 text-amber-600',
          message: 'Capacidad máxima. Redirigir a otro centro.'
        };
      default:
        return {
          icon: <Package size={20} />,
          badgeClass: 'bg-slate-100 text-slate-600',
          message: 'Estado desconocido'
        };
    }
  };

  const config = getEstadoConfig();

  return (
    <div className="glass-panel flex flex-col p-6 h-full text-slate-800">
      <div className="flex justify-between items-start mb-4">
        <div>
          <h3 className="text-lg font-bold text-slate-900 m-0">{categoria}</h3>
          {centroNombre && (
            <span className="text-xs text-blue-600 font-bold mt-0.5 block">{centroNombre}</span>
          )}
        </div>
        <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-bold ${config.badgeClass}`}>
          {config.icon}
          <span>{recibiendo === false ? 'Bloqueado' : estado}</span>
        </span>
      </div>
      <div className="flex flex-col flex-1">
        <div className="flex justify-between items-end mb-2">
          <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Total</span>
          <span className="text-3xl font-black text-slate-900 leading-none">{cantidad} <span className="text-lg text-slate-500">unidades</span></span>
        </div>
        <p className="text-sm text-slate-500 m-0 leading-relaxed">{config.message}</p>

        {detalles && Object.keys(detalles).length > 0 && (
          <div className="mt-6 pt-4 border-t border-slate-200">
            <div className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-3">Insumos Disponibles:</div>
            <div className="flex flex-wrap gap-2">
              {Object.entries(detalles).map(([item, qty]) => (
                <span key={item} className="bg-white/60 border border-slate-200 px-2 py-1 rounded text-xs text-slate-800 inline-flex items-center gap-2 shadow-sm">
                  {item} <span className="bg-blue-600 text-white px-1.5 py-0.5 rounded-full font-bold text-[10px]">{qty}</span>
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
