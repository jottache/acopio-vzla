import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { HeartHandshake, MapPin, Package, Activity } from 'lucide-react';
import SemaforoCard from '../components/SemaforoCard';
import TraceabilityFeed from '../components/TraceabilityFeed';

export default function PublicDashboard() {
  const [inventarios, setInventarios] = useState([]);
  const [centros, setCentros] = useState([]);
  const [puntosAyuda, setPuntosAyuda] = useState([]);
  const [rutasActivas, setRutasActivas] = useState([]);
  const [selectedCentro, setSelectedCentro] = useState('all');
  const [activeTab, setActiveTab] = useState('necesidades');
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    // Cargar Centros
    const fetchCentros = async () => {
      const { data } = await supabase.from('centros_acopio').select('*');
      if (data) setCentros(data);
    };

    // Cargar Inventarios iniciales
    const fetchInventarios = async () => {
      const { data } = await supabase
        .from('inventario')
        .select(`
          id,
          cantidad,
          detalles,
          estado_semaforo,
          recibiendo,
          centro_id,
          centros_acopio ( nombre ),
          categorias ( nombre )
        `);
      if (data) setInventarios(data);
    };

    // Cargar Puntos de Ayuda
    const fetchPuntosAyuda = async () => {
      const { data } = await supabase.from('puntos_ayuda').select('*').order('nombre');
      if (data) setPuntosAyuda(data);
    };

    // Cargar Rutas Activas
    const fetchRutasActivas = async () => {
      const { data } = await supabase
        .from('rutas_despacho')
        .select('*, centros_acopio(nombre)')
        .eq('status', 'activa');
      if (data) setRutasActivas(data);
    };

    fetchCentros();
    fetchInventarios();
    fetchPuntosAyuda();
    fetchRutasActivas();

    // Suscripción a cambios de inventario
    const subscription = supabase
      .channel('public:inventario')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'inventario' },
        () => {
          fetchInventarios();
        }
      )
      .subscribe();

    // Suscripción a cambios de logística
    const subLogistica = supabase
      .channel('public:logistica')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'puntos_ayuda' }, () => {
        fetchPuntosAyuda();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'rutas_despacho' }, () => {
        fetchRutasActivas();
      })
      .subscribe();

    // Listener de scroll para compactar la tarjeta de perfil
    const handleScroll = () => {
      if (window.scrollY > 350) {
        setIsScrolled(true);
      } else {
        setIsScrolled(false);
      }
    };
    window.addEventListener('scroll', handleScroll);

    return () => {
      supabase.removeChannel(subscription);
      supabase.removeChannel(subLogistica);
      window.removeEventListener('scroll', handleScroll);
    };
  }, []);

  const filteredInventarios = (selectedCentro === 'all' 
    ? inventarios 
    : inventarios.filter(inv => inv.centro_id === selectedCentro)).filter(inv => inv.cantidad > 0 || inv.recibiendo === false);

  return (
    <div className="min-h-screen p-4 md:p-8 max-w-[1400px] mx-auto">
      {/* Cabecera Compacta Sticky al hacer Scroll (Evita jitter / salto de altura) */}
      {selectedCentro !== 'all' && isScrolled && (() => {
        const c = centros.find(cent => cent.id === selectedCentro);
        if (!c) return null;
        return (
          <div className="fixed top-[56px] lg:top-0 left-0 right-0 bg-white/95 backdrop-blur-md border-b border-slate-200 px-6 py-3.5 z-40 flex justify-between items-center transition-all duration-300 shadow-md text-slate-800 max-w-[1400px] mx-auto md:rounded-b-2xl">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-slate-900 m-0">{c.nombre}</h2>
              <span className="inline-flex items-center gap-1 bg-blue-50 text-blue-700 border border-blue-200 px-1.5 py-0.5 rounded-full text-[9px] font-bold shadow-sm">
                Verificado
              </span>
            </div>
            {c.mapa_url ? (
              <a 
                href={c.mapa_url} 
                target="_blank" 
                rel="noopener noreferrer" 
                className="text-xs text-blue-600 hover:text-blue-800 font-bold hover:underline inline-flex items-center gap-1"
              >
                <MapPin size={12} /> Ver Mapa
              </a>
            ) : (
              <span className="text-xs text-slate-600 font-semibold">{c.direccion}</span>
            )}
          </div>
        );
      })()}

      <header className="glass-panel flex justify-between items-center px-6 md:px-10 py-6 mb-8">
        <div className="flex items-center gap-4">
          <HeartHandshake size={36} className="text-blue-600" />
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-slate-900 m-0">Acopio Solidario</h1>
            <p className="text-slate-500 m-0 text-sm font-medium">La Victoria, Edo. Aragua</p>
          </div>
        </div>
      </header>

      {/* Barra de pestañas sticky para Móvil (arriba) */}
      <div className="sticky top-0 bg-white/95 backdrop-blur-sm border-b border-slate-200/80 flex justify-around py-3 lg:hidden z-40 mb-6 px-4 -mx-4 shadow-sm gap-2 shrink-0 transition-all duration-300">
        <button 
          onClick={() => setActiveTab('necesidades')}
          className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-bold transition-all ${
            activeTab === 'necesidades' ? 'bg-blue-50 text-blue-600 shadow-sm border border-blue-100' : 'text-slate-500 hover:bg-slate-50'
          }`}
        >
          <Package size={16} />
          <span>Necesidades</span>
        </button>
        <button 
          onClick={() => setActiveTab('sectores')}
          className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-bold transition-all ${
            activeTab === 'sectores' ? 'bg-blue-50 text-blue-600 shadow-sm border border-blue-100' : 'text-slate-500 hover:bg-slate-50'
          }`}
        >
          <MapPin size={16} />
          <span>Destinos</span>
        </button>
        <button 
          onClick={() => setActiveTab('feed')}
          className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-bold transition-all ${
            activeTab === 'feed' ? 'bg-blue-50 text-blue-600 shadow-sm border border-blue-100' : 'text-slate-500 hover:bg-slate-50'
          }`}
        >
          <Activity size={16} />
          <span>Historial</span>
        </button>
      </div>

      <main className="flex flex-col lg:flex-row gap-8">
        <section className={`flex-1 flex flex-col gap-6 ${activeTab === 'necesidades' ? 'flex' : 'hidden lg:flex'}`}>
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-slate-300 pb-4">
            <h2 className="text-xl font-bold text-slate-800 m-0">Estado de Necesidades en Tiempo Real</h2>
            <select 
              className="p-2.5 rounded-lg border border-slate-300 bg-white shadow-sm outline-none focus:ring-2 focus:ring-blue-500 min-w-[220px]"
              value={selectedCentro}
              onChange={(e) => setSelectedCentro(e.target.value)}
            >
              <option value="all">Todos los Centros</option>
              {centros.map(c => (
                <option key={c.id} value={c.id}>{c.nombre}</option>
              ))}
            </select>
          </div>

          {selectedCentro !== 'all' && (() => {
            const c = centros.find(cent => cent.id === selectedCentro);
            if (!c) return null;

            return (
              <div className="glass-panel p-6 flex flex-col md:flex-row gap-6 mb-6 text-slate-800">
                {/* Imagen del Centro */}
                <div className="w-full md:w-[220px] shrink-0 h-40 md:h-auto rounded-2xl overflow-hidden bg-slate-100 border border-slate-200">
                  {c.imagen_url ? (
                    <img src={c.imagen_url} alt={c.nombre} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 gap-2 p-4">
                      <HeartHandshake size={32} />
                      <span className="text-[10px] font-bold uppercase tracking-wider">Centro de Acopio</span>
                    </div>
                  )}
                </div>

                {/* Detalles de Veracidad */}
                <div className="flex-1 flex flex-col gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-xl font-bold text-slate-900 m-0">{c.nombre}</h2>
                    <span className="inline-flex items-center gap-1 bg-blue-50 text-blue-700 border border-blue-200 px-2 py-0.5 rounded-full text-xs font-bold shadow-sm">
                      <span className="w-1.5 h-1.5 bg-blue-600 rounded-full"></span>
                      Verificado
                    </span>
                  </div>
                  
                  {c.descripcion && (
                    <p className="text-sm text-slate-600 leading-relaxed m-0">{c.descripcion}</p>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs border-t border-slate-200 pt-3 mt-1">
                    {c.encargado && (
                      <div>
                        <span className="text-slate-400 font-semibold block uppercase">Encargado</span>
                        <span className="text-slate-700 font-bold">{c.encargado}</span>
                      </div>
                    )}
                    {c.documento_identidad && (
                      <div>
                        <span className="text-slate-400 font-semibold block uppercase">Cédula / RIF</span>
                        <span className="text-slate-700 font-bold">{c.documento_identidad}</span>
                      </div>
                    )}
                    <div className="col-span-full">
                      <span className="text-slate-400 font-semibold block uppercase">Dirección Física</span>
                      {c.mapa_url ? (
                        <a 
                          href={c.mapa_url} 
                          target="_blank" 
                          rel="noopener noreferrer" 
                          className="text-blue-600 hover:text-blue-800 font-bold hover:underline inline-flex items-center gap-1"
                        >
                          <MapPin size={12} /> {c.direccion}
                        </a>
                      ) : (
                        <span className="text-slate-700 font-semibold">{c.direccion}</span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredInventarios.map(inv => (
              <SemaforoCard 
                key={inv.id}
                categoria={inv.categorias?.nombre}
                cantidad={inv.cantidad}
                estado={inv.estado_semaforo}
                detalles={inv.detalles}
                recibiendo={inv.recibiendo}
                centroNombre={selectedCentro === 'all' ? inv.centros_acopio?.nombre : null}
              />
            ))}
            {filteredInventarios.length === 0 && (
              <div className="col-span-full text-center py-12 text-slate-500 italic bg-white/50 rounded-xl border border-slate-200">
                No hay inventarios registrados en este centro aún.
              </div>
            )}
          </div>
        </section>

        <aside className={`w-full lg:w-[380px] shrink-0 flex flex-col gap-6 ${activeTab !== 'necesidades' ? 'flex' : 'hidden lg:flex'}`}>
          {/* ESTADO DE PUNTOS DE AYUDA */}
          <div className={`glass-panel p-6 flex flex-col h-auto lg:h-[350px] ${activeTab === 'sectores' ? 'flex' : 'hidden lg:flex'}`}>
            <div className="flex items-center gap-2 border-b border-slate-400/20 pb-4 mb-4 shrink-0">
              <MapPin size={20} className="text-blue-600" />
              <h3 className="font-bold text-lg text-slate-800 m-0">Destinos y Abastecimiento</h3>
            </div>
            <div className="overflow-y-auto pr-2 flex-1 flex flex-col gap-3">
              {puntosAyuda.map(l => {
                const activeRoute = rutasActivas.find(r => r.punto_ayuda_id === l.id);
                const helperCenter = activeRoute?.centros_acopio?.nombre;

                // Calcular estado en tiempo real considerando la expiración de 24h
                const isExpired = l.estado_abastecimiento === 'Abastecida' && l.abastecida_hasta && new Date(l.abastecida_hasta) < new Date();
                const realEstado = isExpired ? 'Pendiente' : l.estado_abastecimiento;

                const getBadgeStyles = () => {
                  switch (realEstado) {
                    case 'Pendiente':
                      return 'bg-red-50 text-red-700 border border-red-200';
                    case 'En Camino':
                      return 'bg-blue-50 text-blue-700 border border-blue-200 animate-pulse';
                    case 'Abastecida':
                      return 'bg-green-50 text-green-700 border border-green-200';
                    default:
                      return 'bg-slate-50 text-slate-700 border border-slate-200';
                  }
                };

                return (
                  <div key={l.id} className="flex flex-col gap-2.5 py-3.5 px-4 bg-white/40 border border-slate-100 rounded-xl text-xs shadow-sm">
                    <div className="flex justify-between items-start gap-3">
                      <div className="flex flex-col gap-0.5 min-w-0">
                        <span className="font-bold text-slate-800 flex items-center gap-1.5 flex-wrap">
                          {l.nombre}
                          <span className="text-[9px] font-extrabold text-slate-400 bg-slate-100 border px-1.5 py-0.2 rounded-full">
                            {l.tipo}
                          </span>
                        </span>
                        {helperCenter && (
                          <span className="text-[10px] text-slate-500">
                            Atendido por: <span className="font-semibold text-blue-600">{helperCenter}</span>
                          </span>
                        )}
                      </div>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${getBadgeStyles()}`}>
                        {realEstado === 'Pendiente' ? 'Necesita Ayuda' : realEstado === 'En Camino' ? 'En Camino' : 'Abastecido'}
                      </span>
                    </div>

                    {/* Listado de necesidades críticas del destino */}
                    {l.necesidades && l.necesidades.length > 0 && (
                      <div className="border-t border-slate-200/50 pt-2 mt-1">
                        <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider block mb-1">Insumos Críticos Requeridos:</span>
                        <div className="flex flex-wrap gap-1">
                          {l.necesidades.map(n => (
                            <span key={n} className="bg-slate-100 text-slate-600 border border-slate-200 px-1.5 py-0.5 rounded text-[9px] font-extrabold">
                              {n}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className={`h-auto lg:h-[350px] ${activeTab === 'feed' ? 'block' : 'hidden lg:block'}`}>
            <TraceabilityFeed />
          </div>
        </aside>
      </main>
    </div>
  );
}
