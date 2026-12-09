'use client';
import {useEffect,useRef,type ReactNode} from 'react';
import {X} from 'lucide-react';

export function AccessibleDialog({open,onClose,title,id,children}:{open:boolean;onClose:()=>void;title:string;id:string;children:ReactNode}){
 const ref=useRef<HTMLDialogElement>(null);
 useEffect(()=>{
  const dialog=ref.current;if(!open||!dialog)return;
  const trigger=document.activeElement instanceof HTMLElement?document.activeElement:null;
  const overflow=document.body.style.overflow;
  dialog.showModal();document.body.style.overflow='hidden';
  return()=>{dialog.close();document.body.style.overflow=overflow;if(trigger?.isConnected)trigger.focus();else document.getElementById('screen-title')?.focus()};
 },[open]);
 return <dialog ref={ref} className="modal accessible-dialog" aria-labelledby={`${id}-title`} aria-modal="true" onKeyDown={e=>{
  if(e.key!=='Tab')return;
  const items=Array.from(e.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),select:not(:disabled),a[href],[tabindex="0"]')).filter(el=>el.getClientRects().length>0);
  const first=items[0],last=items[items.length-1];
  if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus()}
  else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus()}
 }} onCancel={e=>{e.preventDefault();onClose()}}>
  <button type="button" autoFocus className="modal-close icon-btn" aria-label={`Fechar ${title.toLowerCase()}`} onClick={onClose}><X aria-hidden="true"/></button>
  <h2 id={`${id}-title`}>{title}</h2>{children}
 </dialog>;
}
