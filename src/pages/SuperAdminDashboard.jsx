import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import { 
  LogOut, Plus, MapPin, Truck, Pencil, Trash2, 
  Save, X, Loader2, Package, Shield, Settings, Activity 
} from 'lucide-react';

const inputClass = "bg-white/80 border border-slate-200/80 rounded-xl px-4 py-2.5 w-full text-slate-800 outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm";
const labelClass = "text-xs font-bold text-slate-400 uppercase tracking-wider block mb-1";

export default function SuperAdminDashboard() {
  const { logout } = useAuth();
  
  // Estados generales
  const [centros, setCentros] = useState([]);
  const [puntosAyuda, setPuntosAyuda] = useState([]);
  const [rutasActivas, setRutasActivas] = useState([]);
  const [categorias, setCategorias] = useState([]);
  const [movimientos, setMovimientos] = useState([]);
  const [loading, setLoading] = useState(true);
  
  // Pestaña activa
  const [activeTab, setActiveTab] = useState('centros'); // 'centros' | 'puntos' | 'despachos' | 'feed'
  
  // Modales y Edición
  const [confirmModal, setConfirmModal] = useState(null);
  
  // Formulario de Centros
  const [showCenterModal, setShowCenterModal] = useState(false);
  const [editingCenter, setEditingCenter] = useState(null);
  const [centerForm, setCenterForm] = useState({
    nombre: '',
    direccion: '',
    encargado: '',
    documento_identidad: '',
    imagen_url: '',
    descripcion: '',
    mapa_url: '',
    admin_id: ''
  });
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  
  // Formulario de Puntos de Ayuda
  const [showPointModal, setShowPointModal] = useState(false);
  const [editingPoint, setEditingPoint] = useState(null);
  const [pointForm, setPointForm] = useState({
    nombre: '',
    tipo: 'Comunidad',
    direccion: '',
    mapa_url: '',
    necesidades: []
  });

  const refreshData = async () => {
    try {
      setLoading(true);
      const { data: c } = await supabase.from('centros_acopio').select('*').order('nombre');
      const { data: p } = await supabase.from('puntos_ayuda').select('*').order('nombre');
      const { data: r } = await supabase.from('rutas_despacho').select('*, centros_acopio(nombre), puntos_ayuda(nombre)').eq('status', 'activa');
      const { data: cats } = await supabase.from('categorias').select('*').order('nombre');
      const { data: m } = await supabase.from('historial_movimientos').select('*, centros_acopio(nombre)').order('created_at', { ascending: false }).limit(15);
      
      if (c) setCentros(c);
      if (p) setPuntosAyuda(p);
      if (r) setRutasActivas(r);
      if (cats) setCategorias(cats);
      if (m) setMovimientos(m);
    } catch (err) {
      console.error("Error al refrescar datos:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshData();

    // Suscripción de Realtime
    const channel = supabase
      .channel('superadmin:realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'centros_acopio' }, () => refreshData())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'puntos_ayuda' }, () => refreshData())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'rutas_despacho' }, () => refreshData())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'historial_movimientos' }, () => refreshData())
      .subscribe();

    return () => supabase.removeChannel(channel);
  }, []);

  // Manejo de Logout
  const handleLogoutClick = () => {
    setConfirmModal({
      title: 'Cerrar Sesión',
      message: '¿Estás seguro de que deseas salir del panel de control global?',
      confirmText: 'Cerrar Sesión',
      type: 'danger',
      onConfirm: logout
    });
  };

  // Subida de imagen para centro
  const handleImageUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    try {
      setIsUploadingImage(true);
      const fileExt = file.name.split('.').pop();
      const fileName = `centro-${Date.now()}.${fileExt}`;
      const filePath = `centros/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('centros-imagenes')
        .upload(filePath, file);

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('centros-imagenes')
        .getPublicUrl(filePath);

      setCenterForm(prev => ({ ...prev, imagen_url: publicUrl }));
    } catch (error) {
      alert('Error al subir imagen: ' + error.message);
    } finally {
      setIsUploadingImage(false);
    }
  };

  // Guardar Centro de Acopio
  const handleSaveCenter = async (e) => {
    e.preventDefault();
    if (!centerForm.nombre || !centerForm.direccion) return;

    try {
      const payload = {
        nombre: centerForm.nombre,
        direccion: centerForm.direccion,
        encargado: centerForm.encargado || null,
        documento_identidad: centerForm.documento_identidad || null,
        imagen_url: centerForm.imagen_url || null,
        descripcion: centerForm.descripcion || null,
        mapa_url: centerForm.mapa_url || null,
        admin_id: centerForm.admin_id ? centerForm.admin_id : null
      };

      if (editingCenter) {
        const { error } = await supabase
          .from('centros_acopio')
          .update(payload)
          .eq('id', editingCenter.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('centros_acopio')
          .insert(payload);
        if (error) throw error;
      }

      setShowCenterModal(false);
      setEditingCenter(null);
      refreshData();
    } catch (error) {
      alert("Error al guardar centro: " + error.message);
    }
  };

  const openEditCenter = (centro) => {
    setEditingCenter(centro);
    setCenterForm({
      nombre: centro.nombre || '',
      direccion: centro.direccion || '',
      encargado: centro.encargado || '',
      documento_identidad: centro.documento_identidad || '',
      imagen_url: centro.imagen_url || '',
      descripcion: centro.descripcion || '',
      mapa_url: centro.mapa_url || '',
      admin_id: centro.admin_id || ''
    });
    setShowCenterModal(true);
  };

  const openNewCenter = () => {
    setEditingCenter(null);
    setCenterForm({
      nombre: '',
      direccion: '',
      encargado: '',
      documento_identidad: '',
      imagen_url: '',
      descripcion: '',
      mapa_url: '',
      admin_id: ''
    });
    setShowCenterModal(true);
  };

  const handleDeleteCenter = (id, nombre) => {
    setConfirmModal({
      title: 'Eliminar Centro',
      message: `¿Estás seguro de que deseas eliminar permanentemente el centro "${nombre}"? Esta acción borrará todo su inventario y despachos históricos asociados.`,
      confirmText: 'Eliminar permanentemente',
      type: 'danger',
      onConfirm: async () => {
        const { error } = await supabase.from('centros_acopio').delete().eq('id', id);
        if (error) alert("Error al eliminar: " + error.message);
        refreshData();
      }
    });
  };

  // Guardar Punto de Ayuda
  const handleSavePoint = async (e) => {
    e.preventDefault();
    if (!pointForm.nombre || !pointForm.direccion) return;

    try {
      const payload = {
        nombre: pointForm.nombre,
        tipo: pointForm.tipo,
        direccion: pointForm.direccion,
        mapa_url: pointForm.mapa_url || null,
        necesidades: pointForm.necesidades
      };

      if (editingPoint) {
        const { error } = await supabase
          .from('puntos_ayuda')
          .update(payload)
          .eq('id', editingPoint.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('puntos_ayuda')
          .insert(payload);
        if (error) throw error;
      }

      setShowPointModal(false);
      setEditingPoint(null);
      refreshData();
    } catch (error) {
      alert("Error al guardar punto: " + error.message);
    }
  };

  const openEditPoint = (point) => {
    setEditingPoint(point);
    setPointForm({
      nombre: point.nombre || '',
      tipo: point.tipo || 'Comunidad',
      direccion: point.direccion || '',
      mapa_url: point.mapa_url || '',
      necesidades: point.necesidades || []
    });
    setShowPointModal(true);
  };

  const openNewPoint = () => {
    setEditingPoint(null);
    setPointForm({
      nombre: '',
      tipo: 'Comunidad',
      direccion: '',
      mapa_url: '',
      necesidades: []
    });
    setShowPointModal(true);
  };

  const handleDeletePoint = (id, nombre) => {
    setConfirmModal({
      title: 'Eliminar Punto de Ayuda',
      message: `¿Estás seguro de que deseas eliminar permanentemente el punto "${nombre}"?`,
      confirmText: 'Eliminar',
      type: 'danger',
      onConfirm: async () => {
        const { error } = await supabase.from('puntos_ayuda').delete().eq('id', id);
        if (error) alert("Error al eliminar: " + error.message);
        refreshData();
      }
    });
  };

  const toggleNeed = (catName) => {
    setPointForm(prev => {
      const alreadyHas = prev.necesidades.includes(catName);
      return {
        ...prev,
        necesidades: alreadyHas 
          ? prev.necesidades.filter(n => n !== catName)
          : [...prev.necesidades, catName]
      };
    });
  };

  const formatTime = (dateString) => {
    const date = new Date(dateString);
    const datePart = date.toLocaleDateString([], { day: '2-digit', month: '2-digit' });
    const timePart = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    return `${datePart} - ${timePart}`;
  };

  return (
    <div className="min-h-screen p-4 max-w-7xl mx-auto flex flex-col gap-6">
      
      {/* HEADER GLOBAL */}
      <header className="glass-panel p-6 text-slate-800 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-blue-600 text-white rounded-2xl shadow-lg">
            <Shield size={28} />
          </div>
          <div>
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block mb-0.5">
              Controlador Central
            </span>
            <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 leading-tight">
              Panel de Control Global
            </h1>
          </div>
        </div>
        <button 
          onClick={handleLogoutClick}
          className="btn bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold px-4 py-2.5 rounded-xl flex items-center justify-center gap-2 transition-colors text-sm w-full md:w-auto"
        >
          <LogOut size={18} /> Cerrar Sesión
        </button>
      </header>

      {/* TABS DE SUPER ADMINISTRACIÓN */}
      <div className="sticky top-0 bg-white/95 backdrop-blur-sm border-b border-slate-200/80 flex overflow-x-auto md:overflow-visible flex-nowrap py-3 z-40 px-4 -mx-4 shadow-sm gap-2 shrink-0 transition-all duration-300 rounded-2xl scrollbar-none">
        <button 
          onClick={() => setActiveTab('centros')}
          className={`flex-1 min-w-[145px] md:min-w-0 flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs md:text-sm font-bold transition-all whitespace-nowrap ${
            activeTab === 'centros' ? 'bg-blue-50 text-blue-600 shadow-sm border border-blue-100' : 'text-slate-500 hover:bg-slate-50'
          }`}
        >
          <Settings size={18} />
          <span>Centros de Acopio</span>
        </button>
        <button 
          onClick={() => setActiveTab('puntos')}
          className={`flex-1 min-w-[135px] md:min-w-0 flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs md:text-sm font-bold transition-all whitespace-nowrap ${
            activeTab === 'puntos' ? 'bg-blue-50 text-blue-600 shadow-sm border border-blue-100' : 'text-slate-500 hover:bg-slate-50'
          }`}
        >
          <MapPin size={18} />
          <span>Puntos de Ayuda</span>
        </button>
        <button 
          onClick={() => setActiveTab('despachos')}
          className={`flex-1 min-w-[170px] md:min-w-0 flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs md:text-sm font-bold transition-all whitespace-nowrap ${
            activeTab === 'despachos' ? 'bg-blue-50 text-blue-600 shadow-sm border border-blue-100' : 'text-slate-500 hover:bg-slate-50'
          }`}
        >
          <Truck size={18} />
          <span>Monitor de Rutas ({rutasActivas.length})</span>
        </button>
        <button 
          onClick={() => setActiveTab('feed')}
          className={`flex-1 min-w-[135px] md:min-w-0 flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs md:text-sm font-bold transition-all whitespace-nowrap ${
            activeTab === 'feed' ? 'bg-blue-50 text-blue-600 shadow-sm border border-blue-100' : 'text-slate-500 hover:bg-slate-50'
          }`}
        >
          <Activity size={18} />
          <span>Historial Global</span>
        </button>
      </div>

      {loading ? (
        <div className="flex-1 flex flex-col items-center justify-center py-20 text-slate-500 gap-3">
          <Loader2 size={32} className="animate-spin text-blue-600" />
          <p className="font-semibold text-sm">Cargando centro de control...</p>
        </div>
      ) : (
        <main className="flex-1">
          
          {/* TAB 1: CENTROS DE ACOPIO */}
          {activeTab === 'centros' && (
            <div className="flex flex-col gap-6">
              <div className="flex justify-between items-center bg-white/40 p-4 border border-slate-200/50 rounded-2xl">
                <div>
                  <h2 className="text-xl font-bold text-slate-900 m-0">Centros de Acopio</h2>
                  <p className="text-xs text-slate-500 m-0">Gestiona las sedes autorizadas y sus coordinadores.</p>
                </div>
                <button 
                  onClick={openNewCenter}
                  className="btn bg-green-600 hover:bg-green-700 text-white font-bold px-4 py-2 rounded-xl flex items-center gap-2 text-sm shadow-sm transition-all"
                >
                  <Plus size={16} /> Agregar Centro
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {centros.map(c => (
                  <div key={c.id} className="glass-panel p-5 flex flex-col gap-4 bg-white/70 hover:shadow-md transition-shadow">
                    <div className="h-28 rounded-xl overflow-hidden bg-slate-100 border border-slate-200/60 relative">
                      {c.imagen_url ? (
                        <img src={c.imagen_url} alt={c.nombre} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 gap-1 p-2">
                          <Package size={24} />
                          <span className="text-[9px] font-bold uppercase tracking-wider">Sin Imagen</span>
                        </div>
                      )}
                    </div>
                    <div>
                      <h3 className="text-base font-extrabold text-slate-800 m-0 line-clamp-1">{c.nombre}</h3>
                      <p className="text-xs text-slate-500 line-clamp-2 mt-1 min-h-[32px]">{c.descripcion || 'Sin descripción registrada.'}</p>
                    </div>
                    <div className="text-xs border-t border-slate-200/60 pt-3 flex flex-col gap-1.5 text-slate-600">
                      <div>
                        <span className="text-[10px] text-slate-400 font-bold block uppercase">Encargado / RIF</span>
                        <span className="font-bold text-slate-700">{c.encargado || '---'} {c.documento_identidad ? `(${c.documento_identidad})` : ''}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 font-bold block uppercase">Dirección Física</span>
                        {c.mapa_url ? (
                          <a href={c.mapa_url} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline font-semibold block truncate">
                            {c.direccion}
                          </a>
                        ) : (
                          <span className="truncate block font-semibold">{c.direccion}</span>
                        )}
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 font-bold block uppercase">ID de Administrador (UUID)</span>
                        <span className="font-mono text-[10px] block truncate text-slate-500 bg-slate-100 px-2 py-0.5 rounded border border-slate-200 mt-0.5">{c.admin_id || 'SIN COORD. ASIGNADO'}</span>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2 mt-2 pt-2 border-t border-slate-200/60">
                      <button 
                        onClick={() => openEditCenter(c)}
                        className="btn bg-blue-50 hover:bg-blue-100 text-blue-600 font-bold py-2 rounded-lg text-xs flex items-center justify-center gap-1 transition-all"
                      >
                        <Pencil size={12} /> Editar
                      </button>
                      <button 
                        onClick={() => handleDeleteCenter(c.id, c.nombre)}
                        className="btn bg-red-50 hover:bg-red-100 text-red-600 font-bold py-2 rounded-lg text-xs flex items-center justify-center gap-1 transition-all"
                      >
                        <Trash2 size={12} /> Eliminar
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 2: PUNTOS DE AYUDA */}
          {activeTab === 'puntos' && (
            <div className="flex flex-col gap-6">
              <div className="flex justify-between items-center bg-white/40 p-4 border border-slate-200/50 rounded-2xl">
                <div>
                  <h2 className="text-xl font-bold text-slate-900 m-0">Puntos de Ayuda / Destinos</h2>
                  <p className="text-xs text-slate-500 m-0">Define los hospitales, refugios o comunidades que necesitan socorro.</p>
                </div>
                <button 
                  onClick={openNewPoint}
                  className="btn bg-green-600 hover:bg-green-700 text-white font-bold px-4 py-2 rounded-xl flex items-center gap-2 text-sm shadow-sm transition-all"
                >
                  <Plus size={16} /> Agregar Punto
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {puntosAyuda.map(p => (
                  <div key={p.id} className="glass-panel p-5 flex flex-col gap-4 bg-white/70 hover:shadow-md transition-shadow">
                    <div className="flex justify-between items-start">
                      <div>
                        <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                          p.tipo === 'Hospital' ? 'bg-rose-50 text-rose-700 border-rose-200' :
                          p.tipo === 'Refugio' ? 'bg-amber-50 text-amber-700 border-amber-200' :
                          'bg-indigo-50 text-indigo-700 border-indigo-200'
                        }`}>
                          {p.tipo}
                        </span>
                        <h3 className="text-base font-extrabold text-slate-900 mt-2 m-0">{p.nombre}</h3>
                      </div>
                      
                      {/* Estado logístico dinámico */}
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold shadow-sm ${
                        p.estado_abastecimiento === 'Pendiente' ? 'bg-red-50 text-red-700 border border-red-200' :
                        p.estado_abastecimiento === 'En Camino' ? 'bg-blue-50 text-blue-700 border border-blue-200 animate-pulse' :
                        'bg-green-50 text-green-700 border border-green-200'
                      }`}>
                        {p.estado_abastecimiento === 'Pendiente' ? 'Necesita Ayuda' : p.estado_abastecimiento === 'En Camino' ? 'En Camino' : 'Abastecido'}
                      </span>
                    </div>

                    <div className="text-xs border-t border-slate-200/60 pt-3 text-slate-600">
                      <span className="text-[10px] text-slate-400 font-bold block uppercase mb-1">Ubicación</span>
                      {p.mapa_url ? (
                        <a href={p.mapa_url} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline font-bold inline-flex items-center gap-1">
                          <MapPin size={12} /> {p.direccion}
                        </a>
                      ) : (
                        <span className="font-semibold block">{p.direccion}</span>
                      )}
                    </div>

                    <div className="text-xs border-t border-slate-200/60 pt-3">
                      <span className="text-[10px] text-slate-400 font-bold block uppercase mb-2">Necesidades Registradas por Coordinador</span>
                      <div className="flex flex-wrap gap-1.5">
                        {p.necesidades && p.necesidades.length > 0 ? (
                          p.necesidades.map(n => (
                            <span key={n} className="bg-slate-100 text-slate-800 px-2 py-0.5 rounded border border-slate-200 text-[10px] font-bold">
                              {n}
                            </span>
                          ))
                        ) : (
                          <span className="text-slate-400 italic text-[11px]">Ningún insumo crítico marcado.</span>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 mt-2 pt-2 border-t border-slate-200/60">
                      <button 
                        onClick={() => openEditPoint(p)}
                        className="btn bg-blue-50 hover:bg-blue-100 text-blue-600 font-bold py-2 rounded-lg text-xs flex items-center justify-center gap-1 transition-all"
                      >
                        <Pencil size={12} /> Editar Punto / Necesidades
                      </button>
                      <button 
                        onClick={() => handleDeletePoint(p.id, p.nombre)}
                        className="btn bg-red-50 hover:bg-red-100 text-red-600 font-bold py-2 rounded-lg text-xs flex items-center justify-center gap-1 transition-all"
                      >
                        <Trash2 size={12} /> Eliminar
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 3: MONITOR DE RUTAS */}
          {activeTab === 'despachos' && (
            <div className="glass-panel p-6 bg-white/70 flex flex-col gap-6">
              <div>
                <h2 className="text-xl font-bold text-slate-900 m-0">Monitor de Rutas Activas</h2>
                <p className="text-xs text-slate-500 m-0">Vigila los despachos en tránsito en toda la región.</p>
              </div>

              {rutasActivas.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-slate-400 gap-2 border-2 border-dashed border-slate-200 rounded-2xl bg-white/30">
                  <Truck size={36} className="text-slate-300" />
                  <p className="font-semibold text-sm">No hay ninguna ruta de despacho activa en este momento.</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs md:text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-400 font-bold uppercase tracking-wider">
                        <th className="py-3 px-4">Origen (Centro)</th>
                        <th className="py-3 px-4">Destino (Punto de Ayuda)</th>
                        <th className="py-3 px-4">Vehículo / Chofer</th>
                        <th className="py-3 px-4">Salida</th>
                        <th className="py-3 px-4">Estado</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rutasActivas.map(r => (
                        <tr key={r.id} className="border-b border-slate-100 hover:bg-white/40 transition-colors">
                          <td className="py-3.5 px-4 font-bold text-slate-800">{r.centros_acopio?.nombre}</td>
                          <td className="py-3.5 px-4">
                            <span className="font-semibold text-blue-600 block">{r.puntos_ayuda?.nombre}</span>
                          </td>
                          <td className="py-3.5 px-4 text-slate-600 font-medium">
                            {r.conductor_nombre} <span className="text-[10px] text-slate-400 block font-mono">{r.vehiculo_placa}</span>
                          </td>
                          <td className="py-3.5 px-4 text-slate-500 font-medium">{formatTime(r.created_at)}</td>
                          <td className="py-3.5 px-4">
                            <span className="inline-flex items-center gap-1 bg-blue-50 text-blue-700 px-2 py-0.5 rounded-full text-[10px] font-extrabold animate-pulse border border-blue-200 shadow-sm">
                              En Camino
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* TAB 4: HISTORIAL GLOBAL */}
          {activeTab === 'feed' && (
            <div className="glass-panel p-6 bg-white/70 flex flex-col gap-6">
              <div>
                <h2 className="text-xl font-bold text-slate-900 m-0">Línea de Tiempo Global</h2>
                <p className="text-xs text-slate-500 m-0">Registro consolidado de todas las donaciones y despachos.</p>
              </div>

              {movimientos.length === 0 ? (
                <p className="text-slate-500 italic text-center py-10">No hay registros de movimientos recientes.</p>
              ) : (
                <div className="relative pl-6 border-l-2 border-slate-200 ml-3 flex flex-col gap-6 py-2">
                  {movimientos.map((mov) => {
                    const isIngreso = mov.tipo === 'ingreso';
                    return (
                      <div key={mov.id} className="relative">
                        <span className={`absolute -left-[35px] top-0.5 flex items-center justify-center w-7 h-7 rounded-full border-2 border-white shadow-md ${
                          isIngreso ? 'bg-green-500 text-white' : 'bg-amber-500 text-white'
                        }`}>
                          {isIngreso ? <Package size={12} /> : <Truck size={12} />}
                        </span>
                        <div className="flex flex-col gap-1 bg-white border border-slate-100 rounded-2xl p-4 hover:bg-white/80 transition-colors shadow-sm max-w-xl">
                          <div className="flex justify-between items-center w-full">
                            <span className="font-extrabold text-xs text-slate-700">
                              {mov.centros_acopio?.nombre || 'Centro'}
                            </span>
                            <span className="text-[10px] text-slate-400 font-semibold">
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
          )}

        </main>
      )}

      {/* MODAL DE CENTROS DE ACOPIO */}
      {showCenterModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white/95 rounded-2xl w-full max-w-lg p-6 shadow-2xl flex flex-col gap-4 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b pb-3">
              <h3 className="text-lg font-bold text-slate-900 m-0">
                {editingCenter ? 'Editar Centro de Acopio' : 'Registrar Nuevo Centro'}
              </h3>
              <button onClick={() => setShowCenterModal(false)} className="text-slate-400 hover:text-slate-600">
                <X size={20} />
              </button>
            </div>
            
            <form onSubmit={handleSaveCenter} className="flex flex-col gap-4">
              <div>
                <label className={labelClass}>Nombre del Centro</label>
                <input 
                  type="text" required value={centerForm.nombre}
                  onChange={e => setCenterForm({ ...centerForm, nombre: e.target.value })}
                  className={inputClass} placeholder="Ej. Centro de Acopio La Victoria"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={labelClass}>Encargado / Responsable</label>
                  <input 
                    type="text" value={centerForm.encargado}
                    onChange={e => setCenterForm({ ...centerForm, encargado: e.target.value })}
                    className={inputClass} placeholder="Ej. Juan Pérez"
                  />
                </div>
                <div>
                  <label className={labelClass}>Cédula / RIF</label>
                  <input 
                    type="text" value={centerForm.documento_identidad}
                    onChange={e => setCenterForm({ ...centerForm, documento_identidad: e.target.value })}
                    className={inputClass} placeholder="Ej. J-12345678-9"
                  />
                </div>
              </div>

              <div>
                <label className={labelClass}>Descripción / Horarios</label>
                <textarea 
                  rows={2} value={centerForm.descripcion}
                  onChange={e => setCenterForm({ ...centerForm, descripcion: e.target.value })}
                  className={`${inputClass} resize-none`} placeholder="Horarios de atención, insumos que reciben..."
                />
              </div>

              <div>
                <label className={labelClass}>Dirección Física</label>
                <input 
                  type="text" required value={centerForm.direccion}
                  onChange={e => setCenterForm({ ...centerForm, direccion: e.target.value })}
                  className={inputClass} placeholder="Ej. Av. Principal de La Mora, local #4"
                />
              </div>

              <div>
                <label className={labelClass}>Enlace de Google Maps</label>
                <input 
                  type="url" value={centerForm.mapa_url}
                  onChange={e => setCenterForm({ ...centerForm, mapa_url: e.target.value })}
                  className={inputClass} placeholder="https://maps.google.com/..."
                />
              </div>

              <div>
                <label className={labelClass}>ID Administrador (UUID de Supabase Auth)</label>
                <input 
                  type="text" value={centerForm.admin_id}
                  onChange={e => setCenterForm({ ...centerForm, admin_id: e.target.value })}
                  className={inputClass} placeholder="Dejar vacío si no se ha asignado una cuenta aún"
                />
              </div>

              <div>
                <label className={labelClass}>Fotografía del Centro</label>
                <input 
                  type="file" accept="image/*" onChange={handleImageUpload}
                  className="text-xs file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                />
                {isUploadingImage && <span className="text-xs text-blue-600 font-bold block mt-1 animate-pulse">Subiendo...</span>}
                {centerForm.imagen_url && (
                  <div className="mt-2 w-20 h-20 rounded-lg overflow-hidden border">
                    <img src={centerForm.imagen_url} alt="Miniatura" className="w-full h-full object-cover" />
                  </div>
                )}
              </div>

              <button 
                type="submit" disabled={isUploadingImage}
                className="btn bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 rounded-xl flex items-center justify-center gap-2 mt-2 transition-all shadow"
              >
                <Save size={16} /> Guardar Centro
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MODAL DE PUNTOS DE AYUDA */}
      {showPointModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white/95 rounded-2xl w-full max-w-lg p-6 shadow-2xl flex flex-col gap-4 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b pb-3">
              <h3 className="text-lg font-bold text-slate-900 m-0">
                {editingPoint ? 'Editar Punto de Ayuda' : 'Registrar Nuevo Punto de Ayuda'}
              </h3>
              <button onClick={() => setShowPointModal(false)} className="text-slate-400 hover:text-slate-600">
                <X size={20} />
              </button>
            </div>
            
            <form onSubmit={handleSavePoint} className="flex flex-col gap-4">
              <div>
                <label className={labelClass}>Nombre del Destino</label>
                <input 
                  type="text" required value={pointForm.nombre}
                  onChange={e => setPointForm({ ...pointForm, nombre: e.target.value })}
                  className={inputClass} placeholder="Ej. Hospital Central Benítez o Refugio Escuela Básica"
                />
              </div>

              <div>
                <label className={labelClass}>Tipo de Punto</label>
                <select 
                  value={pointForm.tipo}
                  onChange={e => setPointForm({ ...pointForm, tipo: e.target.value })}
                  className={inputClass}
                >
                  <option value="Hospital">Hospital / Centro de Salud</option>
                  <option value="Refugio">Refugio / Albergue</option>
                  <option value="Comunidad">Comunidad Afectada</option>
                </select>
              </div>

              <div>
                <label className={labelClass}>Dirección Física</label>
                <input 
                  type="text" required value={pointForm.direccion}
                  onChange={e => setPointForm({ ...pointForm, direccion: e.target.value })}
                  className={inputClass} placeholder="Ej. Calle 3 del sector Las Colinas"
                />
              </div>

              <div>
                <label className={labelClass}>Enlace de Google Maps</label>
                <input 
                  type="url" value={pointForm.mapa_url}
                  onChange={e => setPointForm({ ...pointForm, mapa_url: e.target.value })}
                  className={inputClass} placeholder="https://maps.google.com/..."
                />
              </div>

              {/* Categorías específicas necesarias */}
              <div>
                <label className={labelClass}>Seleccionar Insumos Críticos Requeridos</label>
                <div className="grid grid-cols-2 gap-2 bg-slate-50 p-4 border border-slate-200/60 rounded-xl max-h-40 overflow-y-auto">
                  {categorias.map(c => {
                    const isChecked = pointForm.necesidades.includes(c.nombre);
                    return (
                      <label key={c.id} className="flex items-center gap-2 text-xs font-bold text-slate-700 select-none cursor-pointer">
                        <input 
                          type="checkbox" 
                          checked={isChecked}
                          onChange={() => toggleNeed(c.nombre)}
                          className="w-4 h-4 text-blue-600 border-slate-300 rounded focus:ring-blue-500"
                        />
                        {c.nombre}
                      </label>
                    );
                  })}
                </div>
                <p className="text-[10px] text-slate-400 mt-1.5">Los centros de acopio verán marcados estos insumos como críticos para cargarlos en sus camiones de despacho.</p>
              </div>

              <button 
                type="submit"
                className="btn bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 rounded-xl flex items-center justify-center gap-2 mt-2 transition-all shadow"
              >
                <Save size={16} /> Guardar Punto
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MODAL DE CONFIRMACIÓN */}
      {confirmModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white p-6 rounded-2xl w-full max-w-sm shadow-xl flex flex-col gap-4">
            <h3 className="text-lg font-bold text-slate-900 m-0">{confirmModal.title}</h3>
            <p className="text-sm text-slate-600 leading-relaxed m-0">{confirmModal.message}</p>
            <div className="flex justify-end gap-3 mt-2">
              <button 
                onClick={() => setConfirmModal(null)}
                className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-50 transition-colors"
              >
                Cancelar
              </button>
              <button 
                onClick={() => {
                  confirmModal.onConfirm();
                  setConfirmModal(null);
                }}
                className={`px-4 py-2 rounded-xl text-xs font-bold text-white transition-colors ${
                  confirmModal.type === 'danger' ? 'bg-red-600 hover:bg-red-700' : 'bg-blue-600 hover:bg-blue-700'
                }`}
              >
                {confirmModal.confirmText}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
