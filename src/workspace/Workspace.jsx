import React, { useEffect, useRef, useState } from 'react';
import { CheckCheck, Clock3, Clapperboard, Film, FolderOpen, LayoutDashboard, LoaderCircle, Menu, MessageCircle, Minus, Plus, ShoppingBag } from 'lucide-react';
import { dateLabel, Status, steps, Timeline } from '../components.jsx';
import { formatMoney, formatQuantity, parseQuantity, totalCents } from '../domain.js';
import { createRepository, STORAGE_PREFIX } from '../repository.js';
import { ChatPanel } from './ChatPanel.jsx';
import { VideoLibrary } from './VideoLibrary.jsx';
import { useWorkspace, workspaceStore } from './useWorkspace.js';
import { readableStorageError } from './store.js';

const repository = createRepository({ getItem: key => localStorage.getItem(key), setItem: (key, value) => localStorage.setItem(key, value) });

export default function Workspace({ project, onMenuOpen, menuOpen }) {
  const [quantity, setQuantity] = useState('1');
  const [draft, setDraft] = useState('1');
  const [saveError, setSaveError] = useState('');
  const [loadError, setLoadError] = useState('');
  const [kind, setKind] = useState('raw');
  const [actor, setActor] = useState('client');
  const [mobileChat, setMobileChat] = useState(false);
  const [ordering, setOrdering] = useState(false);
  const [ordered, setOrdered] = useState(false);
  const [orderError, setOrderError] = useState('');
  const orderAttempt = useRef(null), orderLocked = useRef(false), orderCompleted = useRef(false);
  const collaboration = useWorkspace(project.id);
  const content = useRef(null), input = useRef(null);
  const validDraft = parseQuantity(draft);
  const total = validDraft ? totalCents(validDraft, project.unitPriceCents) : null;
  useEffect(() => {
    function load() {
      try { const value = repository.getQuantity(project.id); setQuantity(value); setDraft(value); setLoadError(''); }
      catch { setLoadError('No se pudo leer la cantidad guardada. La cantidad mostrada es temporal.'); }
    }
    load();
    const sync = event => { if (event.key === `${STORAGE_PREFIX}quantity:${project.id}` || event.key === null) load(); };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, [project.id]);
  function update(value) {
    if (orderLocked.current) return;
    orderAttempt.current = null; orderCompleted.current = false; setOrdered(false); setOrderError('');
    setDraft(value);
    const valid = parseQuantity(value);
    if (!valid) return;
    setQuantity(valid);
    try { repository.saveQuantity(project.id, valid); setSaveError(''); setLoadError(''); }
    catch { setSaveError('No se pudo guardar en este navegador. El cálculo sigue disponible.'); }
  }
  function step(amount) { const value = BigInt(validDraft || quantity) + amount; update((value < 1n ? 1n : value).toString()); }
  function changeSection(value) { setKind(value); if (content.current) content.current.scrollTop = 0; }
  async function placeOrder() {
    if (orderLocked.current || orderCompleted.current || !validDraft || actor !== 'client' || collaboration.loading || collaboration.error) return;
    orderLocked.current = true; setOrdering(true); setOrderError('');
    if (!orderAttempt.current) orderAttempt.current = { id: crypto.randomUUID(), quantity: validDraft, rate: project.unitPriceCents };
    const attempt = orderAttempt.current;
    try {
      await workspaceStore.placeOrder(project.id, actor, attempt.quantity, attempt.rate, attempt.id);
      orderCompleted.current = true; setOrdered(true);
      await collaboration.refresh();
    } catch (reason) { setOrderError(readableStorageError(reason)); }
    finally { orderLocked.current = false; setOrdering(false); }
  }
  const lastOrder = collaboration.orders[0];
  const error = !validDraft ? 'Escribe una cantidad entera de 1 o más videos.' : '';
  return <div className="workspace-v2">
    <header className="workspace-fixed-header" data-testid="workspace-header">
      <div className="fixed-project-heading"><div className="workspace-title-group"><button className="icon-button mobile-only workspace-menu-button" aria-label="Abrir menú" aria-expanded={menuOpen} onClick={onMenuOpen}><Menu size={21} /></button><h1>{project.title}</h1></div><div className="workspace-heading-options"><Status status={project.status} /><label className="demo-role">Vista de prueba<select aria-label="Vista de prueba" value={actor} onChange={event => setActor(event.target.value)}><option value="client">Cliente</option><option value="editor">Editor</option></select></label></div></div>
      <div className="workspace-order-row">
        <div className="workspace-file-tabs" role="tablist" aria-label="Archivos del proyecto">
          <button id="tab-raw" role="tab" aria-selected={kind === 'raw'} aria-controls="workspace-files-panel" onClick={() => changeSection('raw')}><FolderOpen size={17} /><span>Videos no editados</span><b>{collaboration.files.filter(file => file.kind === 'raw').length}</b></button>
          <button id="tab-edited" role="tab" aria-selected={kind === 'edited'} aria-controls="workspace-files-panel" onClick={() => changeSection('edited')}><Film size={17} /><span>Videos editados</span><b>{collaboration.files.filter(file => file.kind === 'edited').length}</b></button>
        </div>
        <section className="order-controls" aria-label="Configuración del pedido"><div className="quantity-field"><label htmlFor="video-quantity">Cantidad de videos</label><div className={`stepper ${error ? 'invalid' : ''}`}><button aria-label="Disminuir cantidad de videos" disabled={ordering || BigInt(validDraft || quantity) <= 1n} onClick={() => step(-1n)}><Minus size={17} /></button><input id="video-quantity" ref={input} disabled={ordering} type="text" inputMode="numeric" autoComplete="off" spellCheck="false" aria-invalid={!!error} aria-describedby="quantity-feedback" value={draft} onChange={event => update(event.target.value)} onFocus={event => event.target.select()} onBlur={() => { if (validDraft) setDraft(validDraft); }} onKeyDown={event => { if (event.key === 'ArrowUp' || event.key === 'ArrowDown') { event.preventDefault(); step(event.key === 'ArrowUp' ? 1n : -1n); } if (event.key === 'Escape') { setDraft(quantity); input.current?.blur(); } if (event.key === 'Enter' && validDraft) input.current?.blur(); }} /><button aria-label="Aumentar cantidad de videos" disabled={ordering} onClick={() => step(1n)}><Plus size={17} /></button></div></div><div className="toolbar-total"><span>Total del pedido <small>USD</small></span><output htmlFor="video-quantity" aria-live="polite" data-testid="order-total">{total === null ? '—' : formatMoney(total)}</output></div><div className="place-order-actions"><button className="button button-primary place-order-button" onClick={placeOrder} disabled={ordering || ordered || !validDraft || actor !== 'client' || collaboration.loading || !!collaboration.error}>{ordering ? <LoaderCircle size={16} className="spinning" /> : ordered ? <CheckCheck size={16} /> : <ShoppingBag size={16} />}{ordering ? 'Registrando…' : ordered ? 'Pedido realizado' : 'Hacer pedido'}</button>{ordered && <button className="text-button" onClick={() => update('1')}>Nuevo pedido</button>}{actor === 'editor' && <small>El cliente hace los pedidos</small>}</div></section>
      </div>
      <section className="video-balance-bar" aria-label="Saldo de videos" aria-live="polite">
        <div className="pending-video-total"><div><span>Total de videos pendientes</span><small>Disminuye con cada entrega</small></div><strong data-testid="pending-videos">{collaboration.loading || collaboration.error ? '—' : formatQuantity(collaboration.balance.pending)}</strong></div>
        {!collaboration.loading && !collaboration.error && (lastOrder ? <div className="last-order-breakdown"><span className="last-order-label">{lastOrder.demo ? 'Pedido de prueba' : 'Último pedido'}</span><div><span>Videos que tenías</span><strong data-testid="order-before">{formatQuantity(lastOrder.before)}</strong></div><b>+</b><div><span>Videos que pediste</span><strong data-testid="order-added">{formatQuantity(lastOrder.quantity)}</strong></div><b>=</b><div><span>Total al pedir</span><strong data-testid="order-after">{formatQuantity(lastOrder.after)}</strong></div></div> : <p className="no-orders">Elige la cantidad y haz tu primer pedido.</p>)}
        {collaboration.error && <div className="error-text" role="alert">{collaboration.error}<button className="text-button" onClick={collaboration.refresh}>Reintentar</button></div>}
      </section>
      {orderError && <p className="order-submit-error error-text" role="alert">{orderError}</p>}
      <div className="workspace-order-feedback"><span id="quantity-feedback" className={error ? 'error-text' : ''} role={error ? 'alert' : undefined}>{error || `${formatMoney(project.unitPriceCents)} USD por video · Edita la cantidad directamente`}</span><span className={saveError || loadError ? 'error-text' : 'saved-status'} role="status">{saveError || loadError ? <>{saveError || loadError}<button className="text-button" onClick={() => update(quantity)}>Reintentar</button></> : <><CheckCheck size={13} />Guardado local</>}</span></div>
    </header>
    <div className={`workspace-body ${mobileChat ? 'show-mobile-chat' : ''}`}>
      <div className="workspace-content" ref={content} tabIndex={0} role="region" aria-label="Contenido del proyecto">
        <section className="panel project-progress-panel"><div className="panel-heading"><h2><LayoutDashboard size={18} />Estado del proyecto</h2><span className="subtle">{steps[['briefing', 'editing', 'review', 'completed'].indexOf(project.status)]}</span></div><Timeline status={project.status} /><div className="project-details"><div><span>Entrega estimada</span><strong><Clock3 size={15} />{dateLabel(project.deliveryDate)}</strong></div><div><span>Tipo de proyecto</span><strong><Clapperboard size={15} />Edición de video</strong></div></div></section>
        <div id="workspace-files-panel" role="tabpanel" aria-labelledby={`tab-${kind}`}><VideoLibrary key={`${project.id}:${kind}:${actor}`} project={project} kind={kind} actor={actor} files={collaboration.files} loading={collaboration.loading} error={collaboration.error} onRetry={collaboration.refresh} /></div>
      </div>
      <ChatPanel key={`${project.id}:${actor}`} project={project} actor={actor} messages={collaboration.messages} loading={collaboration.loading} loadError={collaboration.error} onRetry={collaboration.refresh} onClose={() => setMobileChat(false)} />
      {!mobileChat && <button className="mobile-chat-button" onClick={() => setMobileChat(true)}><MessageCircle size={18} />Chat con el editor{collaboration.messages.length > 0 && <span>{collaboration.messages.length}</span>}</button>}
    </div>
  </div>;
}
