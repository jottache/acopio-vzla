import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import { LogOut, Plus, MapPin, Truck, Pencil, Trash2, Save, X, Loader2, Package } from 'lucide-react';

export default function AdminDashboard() {
  const { user, logout } = useAuth();
  const [miCentro, setMiCentro] = useState(null);
  const [inventario, setInventario] = useState([]);
  const [puntosAyuda, setPuntosAyuda] = useState([]);
  const [categorias, setCategorias] = useState([]);

  // Forms state
  const [selectedCat, setSelectedCat] = useState('');
  const [itemName, setItemName] = useState('');
  const [addQty, setAddQty] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [rutasActivas, setRutasActivas] = useState([]);
  const [selectedLoc, setSelectedLoc] = useState('');
  // Edit/Delete state
  const [editingItem, setEditingItem] = useState(null);
  const [deleteItem, setDeleteItem] = useState(null);
  const [deletePassword, setDeletePassword] = useState('');
  const [showRecibirModal, setShowRecibirModal] = useState(false);
  const [confirmModal, setConfirmModal] = useState(null);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [profileForm, setProfileForm] = useState({
    nombre: '',
    direccion: '',
    encargado: '',
    documento_identidad: '',
    imagen_url: '',
    descripcion: '',
    mapa_url: ''
  });
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [activeTab, setActiveTab] = useState('insumos');

  const refreshInventario = async (centroId) => {
    const { data: inv } = await supabase
      .from('inventario')
      .select('*, categorias(nombre)')
      .eq('centro_id', centroId);
    if (inv) setInventario(inv);
  };

  const refreshRutas = async () => {
    const { data } = await supabase
      .from('rutas_despacho')
      .select('*, centros_acopio(nombre), puntos_ayuda(nombre)')
      .eq('status', 'activa');
    if (data) setRutasActivas(data);
  };

  useEffect(() => {
    if (!user) return;

    const fetchData = async () => {
      // 1. Obtener mi centro
      const { data: centro } = await supabase
        .from('centros_acopio')
        .select('*')
        .eq('admin_id', user.id)
        .single();

      if (centro) {
        setMiCentro(centro);

        // 2. Obtener mi inventario
        await refreshInventario(centro.id);

        // 3. Obtener rutas activas
        await refreshRutas();
      }

      // 4. Obtener categorias para form
      const { data: cats } = await supabase.from('categorias').select('*');
      if (cats) setCategorias(cats);

      // 5. Obtener puntos de ayuda
      const { data: locs } = await supabase.from('puntos_ayuda').select('*');
      if (locs) setPuntosAyuda(locs);
    };

    fetchData();

    // Tiempo real para puntos de ayuda y rutas
    const locSub = supabase
      .channel('admin:logistica')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'puntos_ayuda' }, () => {
        supabase.from('puntos_ayuda').select('*').then(({ data }) => setPuntosAyuda(data));
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'rutas_despacho' }, () => {
        refreshRutas();
      })
      .subscribe();

    return () => supabase.removeChannel(locSub);
  }, [user]);

  useEffect(() => {
    if (miCentro) {
      setProfileForm({
        nombre: miCentro.nombre || '',
        direccion: miCentro.direccion || '',
        encargado: miCentro.encargado || '',
        documento_identidad: miCentro.documento_identidad || '',
        imagen_url: miCentro.imagen_url || '',
        descripcion: miCentro.descripcion || '',
        mapa_url: miCentro.mapa_url || ''
      });
    }
  }, [miCentro]);

  const handleAddInventario = async (e) => {
    e.preventDefault();
    if (!miCentro || !selectedCat || !itemName || Number(addQty) <= 0) return;

    setIsSubmitting(true);

    // Llamada a la función RPC que maneja el JSONB
    const { error } = await supabase.rpc('registrar_ingreso_detalle', {
      p_centro_id: miCentro.id,
      p_categoria_id: selectedCat,
      p_item_nombre: itemName,
      p_cantidad: Number(addQty)
    });

    if (error) {
      console.error('Error actualizando inventario:', error);
      alert('Error al registrar inventario');
      return;
    }

    // Registrar en historial
    const catName = categorias.find(c => c.id === selectedCat)?.nombre;
    const itemUpper = itemName.trim().toUpperCase();
    await supabase.from('historial_movimientos').insert({
      centro_id: miCentro.id,
      descripcion: `Recibidas ${addQty} unidades de ${catName} (${itemUpper})`,
      tipo: 'ingreso'
    });

    // Refrescar localmente para UI más rápida
    setAddQty('');
    setItemName('');
    await refreshInventario(miCentro.id);
    setIsSubmitting(false);
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (!miCentro) return;

    const { error } = await supabase
      .from('centros_acopio')
      .update({
        nombre: profileForm.nombre,
        direccion: profileForm.direccion,
        encargado: profileForm.encargado,
        documento_identidad: profileForm.documento_identidad,
        imagen_url: profileForm.imagen_url,
        descripcion: profileForm.descripcion,
        mapa_url: profileForm.mapa_url
      })
      .eq('id', miCentro.id);

    if (error) {
      console.error(error);
      alert('Error al guardar el perfil');
    } else {
      setMiCentro({
        ...miCentro,
        ...profileForm
      });
      setShowProfileModal(false);
      alert('Perfil actualizado con éxito');
    }
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files[0];
    if (!file || !miCentro) return;

    setIsUploadingImage(true);
    
    const fileExt = file.name.split('.').pop();
    const fileName = `${miCentro.id}-${Date.now()}.${fileExt}`;
    const filePath = `${fileName}`;

    const { error: uploadError } = await supabase.storage
      .from('centros-imagenes')
      .upload(filePath, file, {
        cacheControl: '3600',
        upsert: true
      });

    if (uploadError) {
      console.error('Error subiendo imagen:', uploadError);
      alert('Error al subir la imagen');
      setIsUploadingImage(false);
      return;
    }

    const { data } = supabase.storage
      .from('centros-imagenes')
      .getPublicUrl(filePath);

    setProfileForm(prev => ({
      ...prev,
      imagen_url: data.publicUrl
    }));
    setIsUploadingImage(false);
  };

  const handleToggleRecibiendo = async (catId, invRow, currentVal) => {
    const newVal = !currentVal;
    if (invRow) {
      const { error } = await supabase
        .from('inventario')
        .update({ recibiendo: newVal })
        .eq('id', invRow.id);
      if (error) {
        console.error(error);
        alert('Error al actualizar');
      }
    } else {
      const { error } = await supabase
        .from('inventario')
        .insert({
          centro_id: miCentro.id,
          categoria_id: catId,
          cantidad: 0,
          recibiendo: newVal
        });
      if (error) {
        console.error(error);
        alert('Error al guardar configuración');
      }
    }
    await refreshInventario(miCentro.id);
  };

  const handleSaveEdit = async () => {
    if (!editingItem || !editingItem.newName || editingItem.qty < 0) return;
    const { error } = await supabase.rpc('modificar_item_inventario', {
      p_centro_id: miCentro.id,
      p_categoria_id: editingItem.catId,
      p_old_item_nombre: editingItem.oldName,
      p_new_item_nombre: editingItem.newName,
      p_new_cantidad: Number(editingItem.qty)
    });
    if (error) {
      console.error(error);
      alert('Error al editar');
    } else {
      setEditingItem(null);
      await refreshInventario(miCentro.id);
    }
  };

  const handleDelete = async () => {
    if (!deleteItem || !deletePassword) return;

    const { error: authError } = await supabase.auth.signInWithPassword({
      email: user.email,
      password: deletePassword
    });

    if (authError) {
      alert('Contraseña incorrecta');
      return;
    }

    const { error } = await supabase.rpc('modificar_item_inventario', {
      p_centro_id: miCentro.id,
      p_categoria_id: deleteItem.catId,
      p_old_item_nombre: deleteItem.itemName,
      p_new_item_nombre: deleteItem.itemName, // Requerido pero ignorado si qty=0
      p_new_cantidad: 0
    });

    if (error) {
      console.error(error);
      alert('Error al eliminar');
    } else {
      setDeleteItem(null);
      setDeletePassword('');
      await refreshInventario(miCentro.id);
    }
  };

  const handleDispatch = (e) => {
    e.preventDefault();
    if (!miCentro || !selectedLoc) return;

    const loc = puntosAyuda.find(l => l.id === selectedLoc);
    if (loc?.estado_abastecimiento === 'En Camino' || loc?.estado_abastecimiento === 'Abastecida') {
      alert('Este punto ya está recibiendo ayuda de otro centro. Por favor, selecciona otro para optimizar recursos.');
      return;
    }

    setConfirmModal({
      title: 'Iniciar Despacho',
      message: `¿Estás seguro de que deseas iniciar un despacho hacia ${loc?.nombre}? Esto bloqueará este destino para que otros centros no dupliquen recursos.`,
      confirmText: 'Iniciar despacho',
      type: 'info',
      onConfirm: () => executeDispatch(loc)
    });
  };

  const executeDispatch = async (loc) => {
    const { error } = await supabase.from('rutas_despacho').insert({
      centro_id: miCentro.id,
      punto_ayuda_id: loc.id,
      status: 'activa'
    });

    if (error) {
      console.error('Error al crear despacho:', error);
      alert('Error al registrar despacho.');
      return;
    }

    await supabase.from('historial_movimientos').insert({
      centro_id: miCentro.id,
      descripcion: `Despacho en camino a ${loc?.nombre}`,
      tipo: 'egreso'
    });

    setSelectedLoc('');
    await refreshRutas();
    const { data: locs } = await supabase.from('puntos_ayuda').select('*');
    if (locs) setPuntosAyuda(locs);
  };

  const handleCompleteRoute = (route) => {
    setConfirmModal({
      title: 'Completar Entrega',
      message: `¿Confirmas que el despacho ha sido entregado en ${route.puntos_ayuda?.nombre}? El destino se marcará como Abastecido.`,
      confirmText: 'Confirmar Entrega',
      type: 'success',
      onConfirm: () => executeCompleteRoute(route)
    });
  };

  const executeCompleteRoute = async (route) => {
    const { error } = await supabase
      .from('rutas_despacho')
      .update({ status: 'completada' })
      .eq('id', route.id);

    if (error) {
      console.error(error);
      alert('Error al completar despacho');
    } else {
      await supabase.from('historial_movimientos').insert({
        centro_id: miCentro.id,
        descripcion: `Entregado cargamento de ayuda en ${route.puntos_ayuda?.nombre}`,
        tipo: 'egreso'
      });
      await refreshRutas();
      const { data: locs } = await supabase.from('puntos_ayuda').select('*');
      if (locs) setPuntosAyuda(locs);
    }
  };

  const handleCancelRoute = (route) => {
    setConfirmModal({
      title: 'Cancelar Despacho',
      message: `¿Estás seguro de que deseas cancelar el despacho hacia ${route.puntos_ayuda?.nombre}? El destino volverá a estar "Necesita Ayuda" inmediatamente.`,
      confirmText: 'Confirmar Cancelación',
      type: 'danger',
      onConfirm: () => executeCancelRoute(route)
    });
  };

  const executeCancelRoute = async (route) => {
    const { error } = await supabase
      .from('rutas_despacho')
      .delete()
      .eq('id', route.id);

    if (error) {
      console.error(error);
      alert('Error al cancelar despacho');
    } else {
      await supabase.from('historial_movimientos').insert({
        centro_id: miCentro.id,
        descripcion: `Cancelado despacho hacia ${route.puntos_ayuda?.nombre}`,
        tipo: 'egreso'
      });
      await refreshRutas();
      const { data: locs } = await supabase.from('puntos_ayuda').select('*');
      if (locs) setPuntosAyuda(locs);
    }
  };

  const inputClass = "p-3 rounded-lg border border-slate-400/30 bg-white/80 text-base outline-none flex-1 focus:ring-2 focus:ring-blue-500 transition-shadow placeholder-slate-400";
  const labelClass = "text-sm text-slate-500 font-medium";

  const handleLogoutClick = () => {
    setConfirmModal({
      title: 'Cerrar Sesión',
      message: '¿Estás seguro de que deseas salir del panel de administración?',
      confirmText: 'Cerrar Sesión',
      type: 'danger',
      onConfirm: logout
    });
  };

  return (
    <div className="min-h-screen p-4 max-w-7xl mx-auto">
      <header className="glass-panel p-6 mb-8 text-slate-800 flex flex-col gap-6">
        {/* Fila Superior: Título y Botones */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-slate-200/60 pb-4">
          <div>
            <span className="text-xs md:text-sm font-bold text-slate-400 uppercase tracking-wider block mb-0.5">
              Panel de Administración
            </span>
            <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 leading-tight">
              {miCentro ? miCentro.nombre : 'Cargando centro...'}
            </h1>
          </div>
          <div className="grid grid-cols-2 md:flex gap-3 w-full md:w-auto mt-2 md:mt-0">
            <button onClick={() => setShowProfileModal(true)} className="btn bg-blue-50 hover:bg-blue-100 text-blue-600 font-bold px-4 py-2.5 rounded-xl flex items-center justify-center gap-2 transition-colors text-sm w-full md:w-auto">
              <Pencil size={16} /> Editar Perfil
            </button>
            <button onClick={handleLogoutClick} className="btn bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold px-4 py-2.5 rounded-xl flex items-center justify-center gap-2 transition-colors text-sm w-full md:w-auto">
              <LogOut size={18} /> Cerrar Sesión
            </button>
          </div>
        </div>

        {/* Fila Inferior: Información del Centro */}
        {miCentro && (
          <div className="flex flex-col md:flex-row gap-6">
            {/* Imagen del Centro */}
            <div className="w-full md:w-[130px] shrink-0 h-28 md:h-auto rounded-2xl overflow-hidden bg-slate-100 border border-slate-200">
              {miCentro.imagen_url ? (
                <img src={miCentro.imagen_url} alt={miCentro.nombre} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 gap-1 p-2">
                  <Package size={20} />
                  <span className="text-[9px] font-bold uppercase tracking-wider">Sin Imagen</span>
                </div>
              )}
            </div>

            {/* Detalles de Información */}
            <div className="flex-1 flex flex-col gap-2">
              {miCentro.descripcion ? (
                <p className="text-sm text-slate-600 leading-relaxed m-0">{miCentro.descripcion}</p>
              ) : (
                <p className="text-sm text-slate-400 italic m-0">Sin descripción registrada. Edita tu perfil para añadir información adicional.</p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs border-t border-slate-200/60 pt-3 mt-1">
                <div>
                  <span className="text-slate-400 font-semibold block uppercase">Encargado</span>
                  <span className="text-slate-700 font-bold">{miCentro.encargado || 'No registrado'}</span>
                </div>
                <div>
                  <span className="text-slate-400 font-semibold block uppercase">Cédula / RIF</span>
                  <span className="text-slate-700 font-bold">{miCentro.documento_identidad || 'No registrado'}</span>
                </div>
                <div>
                  <span className="text-slate-400 font-semibold block uppercase">Dirección Física</span>
                  {miCentro.mapa_url ? (
                    <a 
                      href={miCentro.mapa_url} 
                      target="_blank" 
                      rel="noopener noreferrer" 
                      className="text-blue-600 hover:text-blue-800 font-bold hover:underline inline-flex items-center gap-1"
                    >
                      <MapPin size={12} /> Ver Mapa
                    </a>
                  ) : (
                    <span className="text-slate-700 font-semibold">{miCentro.direccion || 'No registrada'}</span>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Barra de pestañas sticky para Móvil en Admin */}
      <div className="sticky top-0 bg-white/95 backdrop-blur-sm border-b border-slate-200/80 flex justify-around py-3 lg:hidden z-40 mb-6 px-4 -mx-4 shadow-sm gap-2 shrink-0 transition-all duration-300">
        <button 
          onClick={() => setActiveTab('insumos')}
          className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-bold transition-all ${
            activeTab === 'insumos' ? 'bg-blue-50 text-blue-600 shadow-sm border border-blue-100' : 'text-slate-500 hover:bg-slate-50'
          }`}
        >
          <Package size={16} />
          <span>Gestión de Insumos</span>
        </button>
        <button 
          onClick={() => setActiveTab('despachos')}
          className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-bold transition-all ${
            activeTab === 'despachos' ? 'bg-blue-50 text-blue-600 shadow-sm border border-blue-100' : 'text-slate-500 hover:bg-slate-50'
          }`}
        >
          <Truck size={16} />
          <span>Despacho Logístico</span>
        </button>
      </div>

      <main className="grid grid-cols-1 lg:grid-cols-2 gap-8">

        <section className={`glass-panel flex flex-col gap-6 p-8 h-auto lg:h-[750px] ${activeTab === 'insumos' ? 'flex' : 'hidden lg:flex'}`}>
          <div className="flex items-center gap-3 border-b border-slate-400/20 pb-4 shrink-0">
            <Plus size={24} className="text-green-500" />
            <h2 className="text-xl font-semibold text-slate-900">Registrar Ingreso (Donación)</h2>
          </div>
          <form onSubmit={handleAddInventario} className="grid grid-cols-1 sm:grid-cols-2 gap-4 shrink-0">
            <select
              required
              value={selectedCat}
              onChange={e => setSelectedCat(e.target.value)}
              className={inputClass}
              disabled={isSubmitting}
            >
              <option value="" disabled>Selecciona Categoría</option>
              {categorias.map(c => (
                <option key={c.id} value={c.id}>{c.nombre}</option>
              ))}
            </select>

            <input
              type="text"
              required
              value={itemName}
              onChange={e => setItemName(e.target.value)}
              className={inputClass}
              placeholder="Nombre del insumo"
              disabled={isSubmitting}
            />

            <input
              type="number"
              required
              min="1"
              value={addQty}
              onChange={e => setAddQty(e.target.value)}
              className={inputClass}
              placeholder="Cantidad"
              disabled={isSubmitting}
            />

            <button
              type="submit"
              className="btn btn-primary w-full"
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <>
                  <Loader2 size={18} className="animate-spin" /> Registrando...
                </>
              ) : (
                'Registrar Ingreso'
              )}
            </button>
          </form>

          <div className="flex-1 flex flex-col min-h-0 border-t border-slate-400/20 pt-4 mt-2">
            <div className="flex justify-between items-center mb-4 shrink-0">
              <h3 className="text-base text-slate-500 m-0">Mi Inventario Actual</h3>
              <button
                type="button"
                onClick={() => setShowRecibirModal(true)}
                className="btn bg-blue-50 hover:bg-blue-100 text-blue-600 text-xs px-2.5 py-1.5"
              >
                Configurar Recepción
              </button>
            </div>
            <div className="overflow-y-auto pr-2 flex-1">
              {inventario.filter(i => i.cantidad > 0 || i.recibiendo === false).length === 0 ? <p className="text-center text-slate-500 italic">Vacío</p> : (
                <ul className="flex flex-col gap-2">
                  {inventario.filter(i => i.cantidad > 0 || i.recibiendo === false).map(i => (
                    <li key={i.id} className="flex flex-col py-3 bg-white/40 rounded-md px-4">
                      <div className="flex justify-between items-center w-full">
                        <span className="font-medium text-slate-800 flex items-center gap-2">
                          {i.categorias?.nombre}
                          {i.recibiendo === false && (
                            <span className="bg-red-100 text-red-700 px-2 py-0.5 rounded text-[10px] font-bold">NO RECIBIENDO</span>
                          )}
                        </span>
                        <span className="bg-blue-600 text-white px-2 py-0.5 rounded-full font-bold text-sm">{i.cantidad} unidades</span>
                      </div>
                      {i.detalles && Object.keys(i.detalles).length > 0 && (
                        <ul className="flex flex-col gap-2 pl-4 mt-3 border-l-2 border-slate-400/20">
                          {Object.entries(i.detalles).map(([item, qty]) => (
                            <li key={item} className="flex justify-between items-center text-sm">
                              {editingItem?.catId === i.categoria_id && editingItem?.oldName === item ? (
                                <div className="flex gap-2 w-full items-center bg-white/60 p-2 rounded-lg border border-slate-200">
                                  <input type="text" value={editingItem.newName} onChange={e => setEditingItem({ ...editingItem, newName: e.target.value })} className="bg-white border border-slate-300 rounded px-3 py-1.5 flex-1 text-sm outline-none focus:ring-2 focus:ring-blue-500" />
                                  <input type="number" value={editingItem.qty} onChange={e => setEditingItem({ ...editingItem, qty: e.target.value })} className="bg-white border border-slate-300 rounded px-3 py-1.5 w-20 text-sm outline-none focus:ring-2 focus:ring-blue-500" />
                                  <div className="flex gap-1 ml-2">
                                    <button onClick={handleSaveEdit} className="p-2 bg-blue-100 hover:bg-blue-200 text-blue-700 rounded-md transition-colors" title="Guardar">
                                      <Save size={16} />
                                    </button>
                                    <button onClick={() => setEditingItem(null)} className="p-2 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-md transition-colors" title="Cancelar">
                                      <X size={16} />
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                <div className="flex justify-between w-full items-center p-1.5 hover:bg-white/40 rounded-lg transition-colors group">
                                  <span className="bg-white/80 border border-slate-200 px-3 py-1.5 rounded-md text-sm text-slate-800 font-medium inline-flex items-center gap-3 shadow-sm">
                                    {item} <span className="bg-blue-600 text-white px-2 py-0.5 rounded-full font-bold text-xs">{qty}</span>
                                  </span>
                                  <div className="flex gap-2 transition-opacity">
                                    <button onClick={() => setEditingItem({ catId: i.categoria_id, oldName: item, newName: item, qty })} className="p-2 bg-blue-50 hover:bg-blue-100 text-blue-600 rounded-md transition-colors" title="Editar">
                                      <Pencil size={16} />
                                    </button>
                                    <button onClick={() => setDeleteItem({ catId: i.categoria_id, itemName: item })} className="p-2 bg-red-50 hover:bg-red-100 text-red-600 rounded-md transition-colors" title="Eliminar">
                                      <Trash2 size={16} />
                                    </button>
                                  </div>
                                </div>
                              )}
                            </li>
                          ))}
                        </ul>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </section>

        <section className={`glass-panel flex flex-col gap-6 p-8 h-auto lg:h-[750px] ${activeTab === 'despachos' ? 'flex' : 'hidden lg:flex'}`}>
          <div className="flex items-center gap-3 border-b border-slate-400/20 pb-4 shrink-0">
            <Truck size={24} className="text-amber-500" />
            <h2 className="text-xl font-semibold text-slate-900">Logística de Despacho Cruzado</h2>
          </div>
          <p className="text-sm text-slate-500 leading-relaxed shrink-0">
            Selecciona un Punto de Ayuda afectado. Si otro centro ya está despachando para allá, el sistema lo bloqueará para evitar duplicidad.
          </p>
          <form onSubmit={handleDispatch} className="flex flex-col sm:flex-row gap-4 items-stretch sm:items-center shrink-0">
            <select
              required
              value={selectedLoc}
              onChange={e => setSelectedLoc(e.target.value)}
              className={inputClass}
            >
              <option value="" disabled>Selecciona Punto de Ayuda Destino</option>
              {puntosAyuda.filter(l => l.estado_abastecimiento !== 'En Camino' && l.estado_abastecimiento !== 'Abastecida').map(l => (
                <option
                  key={l.id}
                  value={l.id}
                >
                  {l.nombre} ({l.tipo})
                </option>
              ))}
            </select>
            <button type="submit" className="btn btn-primary w-full sm:w-auto whitespace-nowrap">Iniciar Despacho</button>
          </form>

          {/* Mostrar Necesidades específicas del punto de ayuda seleccionado */}
          {(() => {
            const selectedPoint = puntosAyuda.find(p => p.id === selectedLoc);
            if (!selectedPoint) return null;
            return (
              <div className="text-xs bg-slate-50 border border-slate-200/60 rounded-xl p-3 shrink-0 flex flex-col gap-1">
                <span className="text-slate-400 font-bold uppercase tracking-wider block text-[10px]">
                  Necesidades del Punto de Ayuda ({selectedPoint.tipo})
                </span>
                <div className="flex flex-wrap gap-1.5 mt-1">
                  {selectedPoint.necesidades && selectedPoint.necesidades.length > 0 ? (
                    selectedPoint.necesidades.map(n => (
                      <span key={n} className="bg-blue-50 text-blue-700 border border-blue-100 px-2 py-0.5 rounded text-[10px] font-bold">
                        {n}
                      </span>
                    ))
                  ) : (
                    <span className="text-slate-500 italic">No hay necesidades específicas críticas registradas por el centro de control.</span>
                  )}
                </div>
              </div>
            );
          })()}

          {/* NUESTROS DESPACHOS ACTIVOS */}
          {rutasActivas.filter(r => r.centro_id === miCentro?.id).length > 0 && (
            <div className="shrink-0 flex flex-col gap-2 border-t border-slate-400/20 pt-4">
              <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Nuestros Despachos Activos</h3>
              <div className="flex flex-col gap-2 max-h-[120px] overflow-y-auto pr-1">
                {rutasActivas.filter(r => r.centro_id === miCentro?.id).map(r => (
                  <div key={r.id} className="flex justify-between items-center py-2 px-3 bg-blue-50/50 border border-blue-200/50 rounded-xl text-sm">
                    <span className="font-semibold text-slate-700 flex items-center gap-1.5">
                      <Truck size={14} className="text-blue-500" />
                      {r.puntos_ayuda?.nombre}
                    </span>
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleCompleteRoute(r)}
                        className="px-2.5 py-1 bg-green-100 hover:bg-green-200 text-green-700 text-xs font-bold rounded-lg transition-colors"
                      >
                        Entregado
                      </button>
                      <button
                        onClick={() => handleCancelRoute(r)}
                        className="px-2.5 py-1 bg-red-100 hover:bg-red-200 text-red-700 text-xs font-bold rounded-lg transition-colors"
                      >
                        Cancelar
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex-1 flex flex-col min-h-0 border-t border-slate-400/20 pt-4 mt-2">
            <h3 className="text-base text-slate-500 mb-4 shrink-0">Estado de Destinos en Tiempo Real</h3>
            <div className="overflow-y-auto pr-2 flex-1">
              <ul className="flex flex-col gap-2">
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
                    <li key={l.id} className="flex justify-between items-center py-3 px-4 bg-white/40 border border-slate-100 rounded-xl text-sm">
                      <div className="flex flex-col gap-0.5 text-slate-800">
                        <span className="flex items-center gap-2 font-semibold text-slate-800">
                          <MapPin size={14} className="text-slate-400" />
                          {l.nombre} <span className="text-[10px] font-bold text-slate-400 bg-slate-100 border px-1.5 py-0.5 rounded-full">{l.tipo}</span>
                        </span>
                        {helperCenter && (
                          <span className="text-[11px] text-slate-500 font-medium pl-5">
                            Atendido por: <span className="font-semibold text-blue-600 text-xs">{helperCenter}</span>
                          </span>
                        )}
                      </div>
                      <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${getBadgeStyles()}`}>
                        {realEstado === 'Pendiente' ? 'Necesita Ayuda' : realEstado === 'En Camino' ? 'En Camino' : 'Abastecido'}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        </section>

      </main>

      {deleteItem && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-white p-8 rounded-2xl w-[90%] max-w-sm shadow-xl flex flex-col gap-4">
            <h3 className="text-xl font-bold text-slate-900 m-0">Confirmar Eliminación</h3>
            <p className="text-slate-600">Para eliminar <strong>{deleteItem.itemName}</strong>, ingresa tu contraseña.</p>
            <input
              type="password"
              value={deletePassword}
              onChange={e => setDeletePassword(e.target.value)}
              className={inputClass}
              placeholder="Contraseña"
            />
            <div className="flex gap-4 mt-2">
              <button onClick={handleDelete} className="btn bg-red-500 hover:bg-red-600 text-white flex-1">Eliminar</button>
              <button onClick={() => { setDeleteItem(null); setDeletePassword(''); }} className="btn bg-slate-200 hover:bg-slate-300 text-slate-800 flex-1">Cancelar</button>
            </div>
          </div>
        </div>
      )}

      {showRecibirModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-white p-8 rounded-2xl w-[90%] max-w-md shadow-xl flex flex-col gap-4">
            <div className="flex justify-between items-center border-b pb-3">
              <h3 className="text-lg font-bold text-slate-900 m-0">Configuración de Recepción</h3>
              <button onClick={() => setShowRecibirModal(false)} className="text-slate-400 hover:text-slate-600">
                <X size={20} />
              </button>
            </div>
            <p className="text-sm text-slate-500 leading-relaxed">
              Desactiva las categorías que tu centro ya no pueda recibir por falta de espacio o exceso de stock.
            </p>
            <div className="flex flex-col gap-2 max-h-[300px] overflow-y-auto pr-1">
              {categorias.map(cat => {
                const invRow = inventario.find(i => i.categoria_id === cat.id);
                const isAceptando = invRow ? invRow.recibiendo !== false : true;
                return (
                  <div key={cat.id} className="flex justify-between items-center py-2.5 border-b border-slate-100 last:border-0">
                    <span className="font-semibold text-slate-800 text-sm">{cat.nombre}</span>
                    <button
                      type="button"
                      onClick={() => handleToggleRecibiendo(cat.id, invRow, isAceptando)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${isAceptando
                        ? 'bg-green-100 hover:bg-green-200 text-green-700'
                        : 'bg-red-100 hover:bg-red-200 text-red-700'
                        }`}
                    >
                      {isAceptando ? 'Recibiendo' : 'Bloqueado'}
                    </button>
                  </div>
                );
              })}
            </div>
            <button
              onClick={() => setShowRecibirModal(false)}
              className="btn btn-primary w-full mt-4"
            >
              Listo
            </button>
          </div>
        </div>
      )}

      {confirmModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-white p-8 rounded-2xl w-[90%] max-w-sm shadow-xl flex flex-col gap-4">
            <h3 className="text-xl font-bold text-slate-900 m-0">{confirmModal.title}</h3>
            <p className="text-slate-600 text-sm leading-relaxed">{confirmModal.message}</p>
            <div className="flex gap-4 mt-2">
              <button
                onClick={() => {
                  confirmModal.onConfirm();
                  setConfirmModal(null);
                }}
                className={`btn flex-1 text-white ${confirmModal.type === 'danger'
                  ? 'bg-red-600 hover:bg-red-700'
                  : confirmModal.type === 'success'
                    ? 'bg-green-600 hover:bg-green-700'
                    : 'bg-blue-600 hover:bg-blue-700'
                  }`}
              >
                {confirmModal.confirmText}
              </button>
              <button
                onClick={() => setConfirmModal(null)}
                className="btn bg-slate-200 hover:bg-slate-300 text-slate-800 flex-1"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}

      {showProfileModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white p-6 sm:p-8 rounded-2xl w-full max-w-2xl shadow-xl flex flex-col gap-4 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b pb-3 shrink-0">
              <h3 className="text-lg font-bold text-slate-900 m-0">Editar Perfil del Centro</h3>
              <button onClick={() => setShowProfileModal(false)} className="text-slate-400 hover:text-slate-600">
                <X size={20} />
              </button>
            </div>
            
            <form onSubmit={handleSaveProfile} className="flex flex-col gap-4 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="flex flex-col gap-1">
                  <label className={labelClass}>Nombre del Centro</label>
                  <input 
                    type="text" 
                    required 
                    className={inputClass}
                    value={profileForm.nombre}
                    onChange={e => setProfileForm({...profileForm, nombre: e.target.value})}
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className={labelClass}>Encargado / Responsable</label>
                  <input 
                    type="text" 
                    placeholder="Ej. Juan Pérez" 
                    className={inputClass}
                    value={profileForm.encargado}
                    onChange={e => setProfileForm({...profileForm, encargado: e.target.value})}
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className={labelClass}>Documento (Cédula / RIF)</label>
                  <input 
                    type="text" 
                    placeholder="Ej. J-12345678-9" 
                    className={inputClass}
                    value={profileForm.documento_identidad}
                    onChange={e => setProfileForm({...profileForm, documento_identidad: e.target.value})}
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className={labelClass}>Dirección Física</label>
                  <input 
                    type="text" 
                    required
                    className={inputClass}
                    value={profileForm.direccion}
                    onChange={e => setProfileForm({...profileForm, direccion: e.target.value})}
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className={labelClass}>Enlace de Google Maps (Dirección)</label>
                  <input 
                    type="url" 
                    placeholder="Ej. https://maps.google.com/?q=..." 
                    className={inputClass}
                    value={profileForm.mapa_url}
                    onChange={e => setProfileForm({...profileForm, mapa_url: e.target.value})}
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className={labelClass}>Imagen del Centro</label>
                  <div className="flex items-center gap-4">
                    {/* Previsualización */}
                    <div className="w-16 h-16 rounded-xl overflow-hidden bg-slate-100 border border-slate-200 shrink-0">
                      {profileForm.imagen_url ? (
                        <img src={profileForm.imagen_url} alt="Centro Preview" className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-slate-300">
                          <Plus size={20} />
                        </div>
                      )}
                    </div>
                    
                    {/* Botón/Input de Carga */}
                    <div className="flex-1">
                      <input 
                        type="file" 
                        accept="image/*" 
                        onChange={handleImageUpload}
                        className="hidden" 
                        id="profile-image-upload"
                        disabled={isUploadingImage}
                      />
                      <label 
                        htmlFor="profile-image-upload" 
                        className={`inline-flex items-center justify-center gap-2 px-4 py-2 border border-slate-300 rounded-lg text-sm font-semibold cursor-pointer shadow-sm transition-colors w-full text-center ${
                          isUploadingImage 
                            ? 'bg-slate-50 text-slate-400 border-slate-200 cursor-not-allowed' 
                            : 'bg-white hover:bg-slate-50 text-slate-700'
                        }`}
                      >
                        {isUploadingImage ? 'Subiendo...' : 'Seleccionar Imagen'}
                      </label>
                      <p className="text-[10px] text-slate-400 mt-1">PNG, JPG de hasta 5MB</p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <label className={labelClass}>Descripción o Información Adicional</label>
                <textarea 
                  rows="4" 
                  placeholder="Información sobre horarios, tipos de ayuda específicos que se gestionan, etc..."
                  className="p-3 rounded-lg border border-slate-400/30 bg-white/80 text-base outline-none focus:ring-2 focus:ring-blue-500 transition-shadow placeholder-slate-400 resize-none text-slate-800"
                  value={profileForm.descripcion}
                  onChange={e => setProfileForm({...profileForm, descripcion: e.target.value})}
                />
              </div>

              <div className="flex gap-4 mt-4 border-t pt-4 shrink-0">
                <button type="submit" className="btn btn-primary flex-1">Guardar Cambios</button>
                <button type="button" onClick={() => setShowProfileModal(false)} className="btn bg-slate-200 hover:bg-slate-300 text-slate-800 flex-1">Cancelar</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
