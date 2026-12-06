import React, { useEffect, useRef, useState } from 'react';
import { Check, CheckCircle2, Download, FileArchive, FileVideo, FolderOpen, LoaderCircle, MessageSquareText, Play, UploadCloud, X } from 'lucide-react';
import { MAX_NOTE_LENGTH, readableStorageError, validateUpload } from './store.js';
import { workspaceStore } from './useWorkspace.js';
import { formatQuantity, parseQuantity } from '../domain.js';

export function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  const exponent = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), 3);
  return `${(bytes / 1024 ** exponent).toLocaleString('es-CO', { maximumFractionDigits: 1 })} ${['B', 'KB', 'MB', 'GB'][exponent]}`;
}
const labels = { pending: 'Pendiente de revisión', approved: 'Aprobado', rejected: 'Rechazado' };

function FileCard({ file, projectId, actor }) {
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  const [previewError, setPreviewError] = useState(false);
  const [note, setNote] = useState(file.note);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  useEffect(() => { setNote(file.note); }, [file.note]);
  useEffect(() => {
    let active = true, objectUrl;
    workspaceStore.getBlob(projectId, file.id).then(blob => {
      if (active) { objectUrl = URL.createObjectURL(blob); setUrl(objectUrl); }
    }).catch(reason => { if (active) setError(readableStorageError(reason)); });
    return () => { active = false; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [projectId, file.id]);
  async function review(status) {
    setSaving(true); setSaved(false); setError('');
    try { await workspaceStore.reviewFile(projectId, file.id, actor, status, note); setSaved(true); }
    catch (reason) { setError(readableStorageError(reason)); }
    finally { setSaving(false); }
  }
  return <article className="file-card" aria-label={file.name}>
    <div className={`file-preview ${file.isArchive ? 'archive-preview' : ''}`}>
      {file.isArchive ? <><FileArchive size={40} strokeWidth={1.3} /><span>PAQUETE ZIP</span></> : url && !previewError ? <video controls preload="metadata" playsInline src={url} aria-label={`Reproducir ${file.name}`} onError={() => setPreviewError(true)} /> : <><FileVideo size={34} strokeWidth={1.4} /><span>{previewError ? 'Vista previa no compatible' : 'Cargando video…'}</span>{previewError && <small>Puedes descargar el archivo original.</small>}</>}
      <span className="file-type">{file.name.split('.').pop().toUpperCase()}</span>
    </div>
    <div className="file-info"><div className="file-name-row"><h3 title={file.name}>{file.name}</h3>{url && <a className="file-download" href={url} download={file.name} aria-label={`Descargar ${file.name}`} title="Descargar archivo"><Download size={16} /></a>}</div><p>{formatSize(file.size)}<span>·</span>{file.actor === 'client' ? 'Subido por el cliente' : 'Entregado por el editor'}</p><time dateTime={file.createdAt}>{new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(file.createdAt))}</time></div>
    {file.kind === 'edited' && <div className="file-review"><span className={`review-status review-${file.status}`}>{file.status === 'approved' ? <CheckCircle2 size={12} /> : file.status === 'rejected' ? <X size={12} /> : <span className="review-dot" />}{labels[file.status]}</span>
      <span className="delivery-accounting">{file.deliveryQuantity ? `${formatQuantity(file.deliveryQuantity)} ${file.deliveryQuantity === '1' ? 'video' : 'videos'} · ${file.status === 'rejected' ? (file.deliveryQuantity === '1' ? 'Devuelto al saldo pendiente' : 'Devueltos al saldo pendiente') : (file.deliveryQuantity === '1' ? 'Descontado del saldo pendiente' : 'Descontados del saldo pendiente')}` : 'Entrega anterior al registro de pedidos'}</span>
      {actor === 'client' ? <><label htmlFor={`note-${file.id}`}><MessageSquareText size={13} />Nota para el editor</label><textarea id={`note-${file.id}`} value={note} maxLength={MAX_NOTE_LENGTH} rows={2} onChange={event => { setNote(event.target.value); setSaved(false); }} placeholder="Ej. Está bueno, pero falta agregar los subtítulos…" disabled={saving} /><div className="note-actions"><span role="status">{saving ? 'Guardando…' : saved ? 'Revisión guardada' : note !== file.note ? 'Nota sin guardar' : 'Nota guardada por video'}</span><button onClick={() => review(null)} disabled={saving || note === file.note}>Guardar nota</button></div><div className="review-actions"><button className="approve-button" aria-pressed={file.status === 'approved'} disabled={saving} onClick={() => review('approved')}><Check size={14} />Aprobar</button><button className="reject-button" aria-pressed={file.status === 'rejected'} disabled={saving} onClick={() => review('rejected')}><X size={14} />Rechazar</button></div></> : <div className="editor-note"><span><MessageSquareText size={13} />Nota del cliente</span><p>{file.note || 'El cliente todavía no ha dejado una nota.'}</p></div>}
    </div>}
    {error && <p className="file-error error-text" role="alert">{error}</p>}
  </article>;
}

export function VideoLibrary({ project, kind, actor, files, loading, error, onRetry }) {
  const input = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState('');
  const [uploadError, setUploadError] = useState('');
  const [dragging, setDragging] = useState(false);
  const [queued, setQueued] = useState([]);
  const [archiveCounts, setArchiveCounts] = useState({});
  const uploadLock = useRef(false);
  const allowed = actor === (kind === 'raw' ? 'client' : 'editor');
  const current = files.filter(file => file.kind === kind);
  const reviewed = current.filter(file => file.status === 'approved').length;
  function upload(selected) {
    if (!allowed || uploadLock.current || queued.length || loading || error) return;
    const queue = Array.from(selected);
    if (!queue.length) return;
    if (kind === 'edited' && queue.some(file => /\.zip$/i.test(file.name))) {
      setQueued(queue); setArchiveCounts({}); setUploadError(''); setProgress('');
    } else commitUpload(queue);
  }
  async function commitUpload(queue, counts = {}) {
    if (uploadLock.current) return;
    uploadLock.current = true;
    setUploading(true); setUploadError(''); setProgress('');
    const failures = [];
    let success = 0;
    for (let index = 0; index < queue.length; index++) {
      const file = queue[index];
      setProgress(`Guardando ${index + 1} de ${queue.length}…`);
      try { validateUpload(file, kind, actor); await workspaceStore.addFile(project.id, kind, actor, file, counts[index]); success++; }
      catch (reason) { failures.push(`${file.name}: ${readableStorageError(reason)}`); }
    }
    setProgress(success ? `${success} ${success === 1 ? 'archivo guardado' : 'archivos guardados'}` : '');
    setUploadError(failures.join('\n')); setUploading(false); setQueued([]); uploadLock.current = false;
    if (input.current) input.current.value = '';
  }
  return <section className="video-library" aria-labelledby="library-title" id={`library-${kind}`}>
    <div className="library-heading"><div><div className="eyebrow">{kind === 'raw' ? 'EL PUNTO DE PARTIDA' : 'LISTOS PARA TU REVISIÓN'}</div><h2 id="library-title">{kind === 'raw' ? 'Videos no editados' : 'Videos editados'}<span>{current.length}</span></h2><p>{kind === 'raw' ? 'Todo el material crudo de este proyecto, en un solo lugar.' : 'Cada entrega descuenta videos pendientes. Si la rechazas, vuelven al saldo.'}</p></div>{allowed && <button className="button button-primary upload-button" disabled={uploading || loading || !!error || !!queued.length} onClick={() => input.current.click()}><UploadCloud size={16} />{kind === 'raw' ? 'Subir material' : 'Subir entrega'}</button>}</div>
    <input ref={input} type="file" accept="video/*,.mp4,.mov,.webm,.mkv,.avi,.m4v,.mpeg,.mpg,.mxf,.mts,.m2ts,.zip" multiple hidden aria-label={kind === 'raw' ? 'Seleccionar videos no editados' : 'Seleccionar videos editados'} onChange={event => upload(event.target.files)} />
    {current.some(file => file.demo) && <div className="sample-video-note"><FileVideo size={14} />Videos sintéticos de prueba · Puedes reproducirlos, descargarlos y probar las anotaciones.</div>}
    {kind === 'edited' && current.length > 0 && <div className="review-progress"><span><CheckCircle2 size={14} />{reviewed} de {current.length} entregas aprobadas</span><span>Las notas y decisiones se guardan por archivo</span></div>}
    {!allowed && <div className="library-role-note"><FolderOpen size={15} /><span>{kind === 'raw' ? 'El cliente sube el material crudo. Puedes descargarlo aquí.' : 'El editor sube aquí sus entregas. Para probar una subida, cambia arriba a la vista Editor.'}</span></div>}
    {uploadError && <div role="alert" className="upload-errors error-text">{uploadError}</div>}
    {progress && <div className="upload-progress" role="status">{uploading ? <LoaderCircle size={14} className="spinning" /> : <CheckCircle2 size={14} />}{progress}</div>}
    {queued.length > 0 && <form className="archive-counts" aria-label="Videos incluidos en los paquetes" onSubmit={event => { event.preventDefault(); commitUpload(queued, archiveCounts); }}>
      <h3>¿Cuántos videos editados incluye cada ZIP?</h3><p>Se descontará esa cantidad del saldo pendiente. Cada archivo de video individual cuenta como uno.</p>
      {queued.map((file, index) => /\.zip$/i.test(file.name) && <label key={index}><span>{file.name}</span><input aria-label={`Videos en ${file.name}`} type="text" inputMode="numeric" required value={archiveCounts[index] || ''} disabled={uploading} onChange={event => setArchiveCounts(values => ({ ...values, [index]: event.target.value }))} /></label>)}
      <div className="archive-count-actions"><button type="submit" className="button button-primary" disabled={uploading || queued.some((file, index) => /\.zip$/i.test(file.name) && !parseQuantity(archiveCounts[index]))}>Confirmar entrega</button><button type="button" className="text-button" disabled={uploading} onClick={() => { setQueued([]); if (input.current) input.current.value = ''; }}>Cancelar</button></div>
    </form>}
    {loading ? <div className="library-loading"><LoaderCircle className="spinning" size={22} />Cargando archivos…</div> : error ? <div className="library-loading error-text"><p>{error}</p><button className="text-button" onClick={onRetry}>Reintentar</button></div> : <>
      {allowed && <div className={`upload-zone ${dragging ? 'dragging' : ''} ${current.length ? 'upload-zone-compact' : ''}`} onDragOver={event => { event.preventDefault(); if (!uploading) setDragging(true); }} onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget)) setDragging(false); }} onDrop={event => { event.preventDefault(); setDragging(false); upload(event.dataTransfer.files); }}>
        <span className="upload-zone-icon"><UploadCloud size={current.length ? 22 : 30} strokeWidth={1.4} /></span><div><h3>{uploading ? 'Guardando tus archivos…' : 'Arrastra tus videos aquí'}</h3><p>o <button onClick={() => input.current.click()} disabled={uploading}>selecciona archivos</button> desde tu equipo</p><span>Videos o paquetes ZIP · Puedes subir varios a la vez</span></div>
      </div>}
      {!allowed && current.length === 0 && <div className="library-empty"><span><Play size={30} strokeWidth={1.3} /></span><h3>{kind === 'raw' ? 'Aún no hay material crudo' : 'Las próximas entregas aparecerán aquí'}</h3><p>{kind === 'raw' ? 'Cuando el cliente suba sus videos, podrás verlos en esta sección.' : 'Cada video tendrá su vista previa, aprobación y espacio para notas.'}</p></div>}
      <div className="files-grid">{current.map(file => <FileCard key={file.id} file={file} projectId={project.id} actor={actor} />)}</div>
    </>}
    <p className="library-footnote">Los archivos se guardan en este navegador. La reproducción depende del formato y códec del video; siempre puedes descargar el original.</p>
  </section>;
}
