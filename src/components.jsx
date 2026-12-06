import React from 'react';
import { Check } from 'lucide-react';

export const statusNames = { briefing: 'En briefing', editing: 'En edición', review: 'Para revisar', completed: 'Proyecto finalizado' };
export const steps = ['Briefing', 'Edición', 'Revisión', 'Entrega'];
export const initials = name => name.trim().split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase();
export const dateLabel = value => value ? new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(`${value}T12:00:00`)) : 'Por definir';

export function AppLink({ href, children, className, ...props }) {
  return <a href={href} className={className} {...props} onClick={event => {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault(); window.history.pushState({}, '', href);
    window.dispatchEvent(new PopStateEvent('popstate')); window.scrollTo({ top: 0 });
  }}>{children}</a>;
}
export function Status({ status }) { return <span className={`status status-${status}`}><span />{statusNames[status]}</span>; }
export function Timeline({ status }) {
  const active = ['briefing', 'editing', 'review', 'completed'].indexOf(status);
  return <ol className="timeline" aria-label="Progreso del proyecto">{steps.map((step, index) => <li key={step} className={index < active ? 'done' : index === active ? 'current' : ''} aria-current={index === active ? 'step' : undefined}><span className="step-dot">{index < active ? <Check size={13} strokeWidth={2.7} /> : index === active ? <span /> : index + 1}</span><span className="step-label">{step}</span></li>)}</ol>;
}
