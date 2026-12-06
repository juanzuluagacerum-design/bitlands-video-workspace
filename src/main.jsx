import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowLeft, ArrowRight, Bell, BriefcaseBusiness, Check, CheckCheck, ChevronDown, CircleCheck, Clock3, Clapperboard, FileText, Folder, Gamepad2, LayoutDashboard, LogOut, Menu, Minus, Plus, Search, ShieldCheck, ShoppingCart, Sparkles, Star, TrendingUp, UserRound, Video, X } from 'lucide-react';
import '@fontsource/dm-sans/latin-400.css';
import '@fontsource/dm-sans/latin-500.css';
import '@fontsource/dm-sans/latin-600.css';
import '@fontsource/dm-sans/latin-700.css';
import '@fontsource/manrope/latin-600.css';
import '@fontsource/manrope/latin-700.css';
import '@fontsource/manrope/latin-800.css';
import { formatMoney, matchRoute, parseRate, projectUrl } from './domain.js';
import { createRepository, seedProjects, STORAGE_PREFIX } from './repository.js';
import { AppLink, Status, Timeline, initials, dateLabel } from './components.jsx';
import Workspace from './workspace/Workspace.jsx';
import './styles.css';
import './workspace/workspace.css';
import './workspace/clean-layout.css';
import './workspace/orders.css';

const repository = createRepository({
  getItem: key => window.localStorage.getItem(key),
  setItem: (key, value) => window.localStorage.setItem(key, value),
});
function Sidebar({ open, close }) {
  const nav = [
    [Folder, 'Mis Proyectos', null], [BriefcaseBusiness, 'Mis Ofertas', '2'],
    [ShoppingCart, 'Biblioteca de marca', null], [Sparkles, 'Video desde 0', null],
    [ShoppingCart, 'Comprar Packs', null], [FileText, 'Asignar Proyectos', null],
    [FileText, 'Facturación', null], [Bell, 'Notificaciones', '40'], [UserRound, 'Perfil', null],
  ];
  return <>
    {open && <button className="sidebar-scrim" aria-label="Cerrar menú" onClick={close} />}
    <aside className={`sidebar ${open ? 'is-open' : ''}`} aria-label="Navegación principal">
      <div className="brand"><img src="/favicon.svg" alt="" /><span>VIDLANZE</span><button className="icon-button mobile-only" aria-label="Cerrar menú" onClick={close}><X size={20} /></button></div>
      <div className="profile"><div className="profile-avatar"><Gamepad2 size={27} /></div><div><strong>Espana2011 Zulu…</strong><span>Cliente</span></div></div>
      <nav>{nav.map(([Icon, label, badge], index) => index === 0
        ? <AppLink key={label} href="/dashboard/projects" className="nav-item active" aria-current="page"><Icon size={20} /><span>{label}</span></AppLink>
        : <span key={label} className="nav-placeholder" title="Módulo de la aplicación original, fuera de esta entrega"><button disabled className="nav-item"><Icon size={20} /><span>{label}</span>{badge && <b>{badge}</b>}</button></span>)}</nav>
      <div className="sidebar-bottom"><div className="demo-note"><span className="demo-dot" /><strong>Entorno de pruebas</strong><p>Workspace y pedidos de video.<br />Tus cambios se guardan en este navegador.</p></div><button disabled className="nav-item logout"><LogOut size={20} />Cerrar sesión</button></div>
    </aside>
  </>;
}

function Dashboard({ projects, onNew }) {
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('recent');
  const [period, setPeriod] = useState('month');
  const [favorites, setFavorites] = useState(new Set());
  const today = new Date();
  const days = period === 'week' ? 7 : period === 'month' ? 30 : 90;
  const invested = projects.filter(project => {
    const elapsed = today - new Date(project.createdAt);
    return elapsed >= 0 && elapsed <= days * 86400000;
  }).reduce((sum, project) => sum + BigInt(project.investedCents), 0n);
  const normalize = text => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const filtered = projects.filter(project => normalize(`${project.title} ${project.editor}`).includes(normalize(search))).sort((a, b) => sort === 'az' ? a.title.localeCompare(b.title, 'es') : sort === 'oldest' ? a.createdAt.localeCompare(b.createdAt) : b.createdAt.localeCompare(a.createdAt));
  return <div className="page dashboard">
    <div className="page-heading"><div><div className="eyebrow">TU ESPACIO CREATIVO</div><h1>Mis Proyectos</h1></div><div className="heading-actions"><span title="Módulo de la aplicación original"><button className="button button-purple" disabled><Sparkles size={19} />Video desde 0</button></span><button className="button button-primary" onClick={onNew}><Plus size={20} />Nuevo Proyecto</button></div></div>
    <div className="stats-grid">
      <Stat icon={Video} label="Videos en Curso" value={projects.filter(p => p.status === 'editing').length} foot="En producción" />
      <Stat icon={Clock3} label="Para Revisar" value={projects.filter(p => p.status === 'review').length} foot="Pendientes de ti" />
      <Stat icon={CircleCheck} label="Completados" value={projects.filter(p => p.status === 'completed').length} foot="Total histórico" />
      <section className="stat-card investment"><div className="stat-label"><TrendingUp size={20} />Total Invertido</div><strong className="stat-value">{formatMoney(invested)}</strong><div className="investment-bottom"><span>{period === 'week' ? 'Últimos 7 días' : period === 'month' ? 'Últimos 30 días' : 'Últimos 90 días'}</span><div className="periods" aria-label="Período de inversión">{[['week', 'Semana'], ['month', 'Mes'], ['quarter', '3 Meses']].map(([value, label]) => <button key={value} onClick={() => setPeriod(value)} aria-pressed={period === value}>{label}</button>)}</div></div></section>
    </div>
    <div className="filter-row"><label className="sort-control"><span>Ordenar por</span><select value={sort} onChange={event => setSort(event.target.value)}><option value="recent">Más reciente</option><option value="oldest">Más antiguo</option><option value="az">Nombre: A–Z</option></select><ChevronDown size={17} /></label><label className="search-control"><Search size={21} /><input aria-label="Buscar proyectos" placeholder="Buscar un proyecto o editor…" value={search} onChange={event => setSearch(event.target.value)} />{search && <button className="icon-button" onClick={() => setSearch('')} aria-label="Limpiar búsqueda"><X size={17} /></button>}</label></div>
    <div className="list-heading"><span>{filtered.length} {filtered.length === 1 ? 'proyecto' : 'proyectos'}</span><span>Todo tu trabajo, en un solo lugar</span></div>
    <div className="project-list">{filtered.map(project => <article className="project-card" key={project.id}>
      <div className="project-art"><Gamepad2 size={36} strokeWidth={1.4} /><span>VIDEO PROJECT</span></div>
      <div className="project-main"><div className="project-top"><AppLink href={projectUrl(project.id)} className="project-title"><span className="title-emoji">🎮</span>{project.title}</AppLink><span className="editor-inline"><span className="mini-avatar">{initials(project.editor)}</span>{project.editor}</span><Status status={project.status} /></div><Timeline status={project.status} /><div className="project-bottom"><span className="delivery-label">Entrega estimada: <strong>{dateLabel(project.deliveryDate)}</strong></span><div className="project-actions"><AppLink href={projectUrl(project.id)} className="button button-outline">Abrir workspace<ArrowRight size={17} /></AppLink><button className={`favorite-button ${favorites.has(project.id) ? 'selected' : ''}`} aria-label={favorites.has(project.id) ? 'Quitar de favoritos' : 'Marcar como favorito'} aria-pressed={favorites.has(project.id)} onClick={() => setFavorites(previous => { const next = new Set(previous); next.has(project.id) ? next.delete(project.id) : next.add(project.id); return next; })}><Star size={19} /></button></div></div></div>
    </article>)}</div>
    {filtered.length === 0 && <div className="empty-state"><Search size={30} /><h2>No encontramos proyectos</h2><p>Prueba con otro título o nombre de editor.</p><button className="button button-outline" onClick={() => setSearch('')}>Ver todos los proyectos</button></div>}
    <p className="dashboard-hint"><Folder size={15} />Haz clic en el título de un proyecto para abrir su workspace.</p>
  </div>;
}

function Stat({ icon: Icon, label, value, foot }) {
  return <section className="stat-card"><div className="stat-label"><Icon size={20} />{label}</div><strong className="stat-value">{value}</strong><span className="stat-foot">{foot}</span></section>;
}

function NewProjectDialog({ onClose, onCreate }) {
  const dialog = useRef(null);
  const [error, setError] = useState('');
  useEffect(() => { dialog.current.showModal(); }, []);
  function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const title = form.get('title').trim();
    const editor = form.get('editor').trim();
    const rate = parseRate(form.get('rate'));
    if (!title || !editor || !rate) { setError('Completa el título, el editor y una tarifa mayor que 0 con máximo dos decimales.'); return; }
    const project = { id: crypto.randomUUID(), title, editor, unitPriceCents: rate, status: 'briefing', createdAt: new Date().toISOString(), deliveryDate: null, investedCents: '0', brief: form.get('brief').trim() };
    const result = onCreate(project);
    if (result) setError(result);
  }
  return <dialog ref={dialog} className="project-dialog" onCancel={onClose} onClick={event => { if (event.target === event.currentTarget) onClose(); }}><form onSubmit={submit}><div className="dialog-heading"><div><div className="eyebrow">UN NUEVO COMIENZO</div><h2>Nuevo proyecto</h2></div><button type="button" className="icon-button" onClick={onClose} aria-label="Cerrar formulario"><X size={21} /></button></div><p className="dialog-description">Crea un proyecto de prueba con su propio workspace y tarifa de editor.</p><label>Título del proyecto<input name="title" required maxLength={180} placeholder="Ej. Edición de videos para mi canal" autoFocus /></label><div className="form-grid"><label>Nombre del editor<input name="editor" required maxLength={80} placeholder="Nombre del editor" /></label><label>Precio por video (USD)<input name="rate" inputMode="decimal" required placeholder="12.00" defaultValue="12.00" /></label></div><label>Briefing <span className="subtle">(opcional)</span><textarea name="brief" rows={3} maxLength={5000} placeholder="Cuéntanos qué necesitas para este proyecto…" /></label>{error && <p className="error-text" role="alert">{error}</p>}<div className="dialog-actions"><button type="button" className="button button-quiet" onClick={onClose}>Cancelar</button><button className="button button-primary" type="submit">Crear proyecto<ArrowRight size={17} /></button></div></form></dialog>;
}

function App() {
  const [route, setRoute] = useState(() => matchRoute(window.location.pathname));
  const [projects, setProjects] = useState(seedProjects);
  const [storageError, setStorageError] = useState('');
  const [newProject, setNewProject] = useState(false);
  const [menu, setMenu] = useState(false);
  useEffect(() => {
    function load() { try { setProjects(repository.listProjects()); setStorageError(''); } catch { setStorageError('No se pudieron leer los proyectos guardados. Se muestra el proyecto de ejemplo; no se sobrescribirán tus datos.'); } }
    load();
    const navigate = () => { setRoute(matchRoute(window.location.pathname)); setMenu(false); };
    const sync = event => { if (event.key === STORAGE_PREFIX + 'projects' || event.key === null) load(); };
    window.addEventListener('popstate', navigate);
    window.addEventListener('storage', sync);
    return () => { window.removeEventListener('popstate', navigate); window.removeEventListener('storage', sync); };
  }, []);
  const project = route.page === 'workspace' ? projects.find(item => item.id === route.id) : null;
  useEffect(() => { document.title = `${project ? project.title : route.page === 'projects' ? 'Mis Proyectos' : 'Proyecto no encontrado'} · VIDLANZE`; }, [route, project]);
  function createProject(project) {
    try {
      const current = repository.listProjects();
      const next = [...current, project];
      repository.saveProjects(next); setProjects(next); setNewProject(false);
      window.history.pushState({}, '', projectUrl(project.id));
      window.dispatchEvent(new PopStateEvent('popstate')); window.scrollTo({ top: 0 });
      return null;
    } catch { return 'No se pudo guardar el proyecto. Revisa que el almacenamiento del navegador esté disponible.'; }
  }
  return <><a className="skip-link" href="#main">Saltar al contenido</a><Sidebar open={menu} close={() => setMenu(false)} /><div className={`app-shell ${project ? 'workspace-shell' : ''}`}>{!project && <header className="topbar"><button className="icon-button mobile-only" aria-label="Abrir menú" aria-expanded={menu} onClick={() => setMenu(true)}><Menu size={23} /></button><span className="topbar-label">{route.page === 'projects' ? 'Panel del cliente' : 'Espacio de trabajo'}</span><div className="topbar-right"><span className="demo-pill">Demo funcional</span><span title="Notificaciones de la aplicación original" className="notification-icon"><Bell size={20} /><i /></span></div></header>}<main id="main">{storageError && <div className="storage-alert" role="alert">{storageError}</div>}{route.page === 'projects' ? <Dashboard projects={projects} onNew={() => setNewProject(true)} /> : project ? <Workspace key={project.id} project={project} onMenuOpen={() => setMenu(true)} menuOpen={menu} /> : <div className="page empty-state"><Folder size={40} /><h1>Proyecto no encontrado</h1><p>Este workspace no existe en este navegador.</p><AppLink href="/dashboard/projects" className="button button-primary">Volver a Mis Proyectos</AppLink></div>}</main></div>{newProject && <NewProjectDialog onClose={() => setNewProject(false)} onCreate={createProject} />}</>;
}

createRoot(document.getElementById('root')).render(<React.StrictMode><App /></React.StrictMode>);
