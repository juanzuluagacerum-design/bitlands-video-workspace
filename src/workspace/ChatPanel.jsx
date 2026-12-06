import React, { useEffect, useRef, useState } from 'react';
import { CheckCheck, ChevronDown, GripHorizontal, Maximize2, MessageCircle, Minimize2, Send, X } from 'lucide-react';
import { MAX_MESSAGE_LENGTH, readableStorageError } from './store.js';
import { workspaceStore } from './useWorkspace.js';

const clock = value => new Intl.DateTimeFormat('es-CO', { hour: '2-digit', minute: '2-digit' }).format(new Date(value));
const dayLabel = value => new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(value));

export function ChatPanel({ project, actor, messages, loading, loadError, onRetry, onClose }) {
  const [draft, setDraft] = useState('');
  const [height, setHeight] = useState(156);
  const [maxHeight, setMaxHeight] = useState(380);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [draftError, setDraftError] = useState('');
  const [newMessages, setNewMessages] = useState(false);
  const panel = useRef(null), history = useRef(null), textarea = useRef(null), drag = useRef(null);
  const nearBottom = useRef(true);
  const draftKey = `vidlanze-chat-draft:v1:${project.id}:${actor}`;
  useEffect(() => {
    try { setDraft(localStorage.getItem(draftKey) || ''); setDraftError(''); }
    catch { setDraftError('El borrador no se puede guardar en este navegador.'); }
  }, [draftKey]);
  useEffect(() => {
    const observer = new ResizeObserver(() => {
      const max = Math.max(112, Math.min(420, panel.current.clientHeight * .57));
      setMaxHeight(max); setHeight(previous => Math.min(previous, max));
    });
    observer.observe(panel.current);
    return () => observer.disconnect();
  }, []);
  function latest() {
    if (history.current) history.current.scrollTop = history.current.scrollHeight;
    nearBottom.current = true; setNewMessages(false);
  }
  useEffect(() => {
    if (nearBottom.current) latest(); else setNewMessages(true);
  }, [messages]);
  function changeDraft(value) {
    setDraft(value);
    try { localStorage.setItem(draftKey, value); setDraftError(''); }
    catch { setDraftError('No se pudo guardar el borrador; el texto sigue aquí.'); }
  }
  async function send(event) {
    event?.preventDefault();
    if (sending || !draft.trim() || loadError) return;
    const text = draft;
    setSending(true); setError('');
    try {
      nearBottom.current = true;
      await workspaceStore.sendMessage(project.id, actor, text);
      changeDraft(''); textarea.current?.focus();
    } catch (reason) { setError(readableStorageError(reason)); }
    finally { setSending(false); }
  }
  const resize = value => setHeight(Math.max(100, Math.min(maxHeight, value)));
  const initials = project.editor.split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase();
  return <aside className="chat-panel" ref={panel} aria-label="Chat con el editor" data-testid="editor-chat">
    <header className="chat-header"><div className="chat-avatar">{initials}<span /></div><div className="chat-person"><h2>Chat con el editor</h2><p>{project.editor}</p></div><button className="icon-button chat-mobile-close" onClick={onClose} aria-label="Cerrar chat"><X size={19} /></button><MessageCircle className="chat-header-icon" size={19} /></header>
    <div className="chat-context"><span className="chat-local-dot" />Historial de este proyecto<span>Demo local</span></div>
    <div className="chat-history" ref={history} role="log" aria-label="Historial del chat" aria-live="polite" aria-relevant="additions" onScroll={() => {
      const box = history.current; nearBottom.current = box.scrollHeight - box.scrollTop - box.clientHeight < 60;
      if (nearBottom.current) setNewMessages(false);
    }}>
      {loading ? <p className="chat-loading">Cargando historial…</p> : loadError ? <div className="chat-empty error-text"><p>{loadError}</p><button className="text-button" onClick={onRetry}>Reintentar</button></div> : messages.length === 0 ? <div className="chat-empty"><span className="chat-empty-icon"><MessageCircle size={28} strokeWidth={1.4} /></span><h3>Hablemos de tu proyecto</h3><p>Comparte indicaciones, resuelve dudas y conserva toda la conversación aquí.</p><span>No hay mensajes todavía.</span></div> : messages.map((message, index) => {
        const newDay = index === 0 || new Date(message.createdAt).toDateString() !== new Date(messages[index - 1].createdAt).toDateString();
        const mine = message.actor === actor;
        return <React.Fragment key={message.id}>{newDay && <div className="chat-date"><span>{dayLabel(message.createdAt)}</span></div>}<article className={`message ${mine ? 'message-mine' : ''}`}><span className="message-author">{mine ? 'Tú' : message.actor === 'editor' ? project.editor : 'Cliente'}</span><p>{message.text}</p><div className="message-meta"><time dateTime={message.createdAt} title={dayLabel(message.createdAt)}>{clock(message.createdAt)}</time><CheckCheck size={12} aria-label="Guardado localmente" /></div></article></React.Fragment>;
      })}
    </div>
    {newMessages && <button className="new-messages" onClick={latest}><ChevronDown size={14} />Ver últimos mensajes</button>}
    <form className="chat-composer" style={{ height }} onSubmit={send}>
      <div className="composer-resizer" role="separator" tabIndex={0} aria-label="Cambiar altura del mensaje" aria-orientation="horizontal" aria-valuemin={100} aria-valuemax={Math.round(maxHeight)} aria-valuenow={Math.round(height)} title="Mantén pulsado y arrastra arriba o abajo" onDoubleClick={() => resize(156)} onPointerDown={event => { drag.current = { y: event.clientY, height }; event.currentTarget.setPointerCapture(event.pointerId); event.preventDefault(); }} onPointerMove={event => { if (drag.current) resize(drag.current.height + drag.current.y - event.clientY); }} onPointerUp={event => { drag.current = null; event.currentTarget.releasePointerCapture(event.pointerId); }} onPointerCancel={() => { drag.current = null; }} onKeyDown={event => { if (['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) { event.preventDefault(); resize(event.key === 'Home' ? 100 : event.key === 'End' ? maxHeight : height + (event.key === 'ArrowUp' ? 20 : -20)); } }}><GripHorizontal size={22} /></div>
      <div className="composer-heading"><label htmlFor="chat-message">{actor === 'client' ? 'Mensaje para tu editor' : 'Mensaje para el cliente'}</label><button type="button" className="icon-button" aria-label={height >= maxHeight - 5 ? 'Reducir campo del mensaje' : 'Ampliar campo del mensaje'} onClick={() => resize(height >= maxHeight - 5 ? 120 : maxHeight)}>{height >= maxHeight - 5 ? <Minimize2 size={13} /> : <Maximize2 size={13} />}</button></div>
      <textarea id="chat-message" ref={textarea} value={draft} disabled={sending} onChange={event => changeDraft(event.target.value)} placeholder="Escribe tu mensaje…" maxLength={MAX_MESSAGE_LENGTH} onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); send(); } }} />
      <div className="composer-bottom"><span>Shift + Enter: nueva línea</span><button type="submit" className="send-button" disabled={sending || loading || !!loadError || !draft.trim()} aria-label="Enviar mensaje">{sending ? 'Guardando…' : 'Enviar'}<Send size={14} /></button></div>
    </form>
    {(error || draftError) && <p className="chat-error error-text" role="alert">{error || draftError}</p>}
    <footer className="chat-footnote">Mensajes guardados en este navegador.</footer>
  </aside>;
}
