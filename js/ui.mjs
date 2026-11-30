export const $=s=>document.querySelector(s);
export const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function toast(msg){const t=$('#toast');t.textContent=msg;clearTimeout(toast.timer);toast.timer=setTimeout(()=>t.textContent='',5200)}
export const icons={roster:'M3 4h18v16H3z M6 9h4 M6 14h4 M13 9h5 M13 14h5',home:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',key:'M4 3h16v18H4z M4 9h16 M4 15h16 M10 3v18',scan:'M3 8V4h4 M17 4h4v4 M3 16v4h4 M17 20h4v-4 M2 12h20',answers:'M4 4h16v16H4z M7 8h2 M12 8h5 M7 12h2 M12 12h5 M7 16h2 M12 16h5',report:'M5 3h14v18H5z M8 16v-3 M12 16V8 M16 16v-5',download:'M12 3v12 M7 10l5 5 5-5 M4 16v5h16v-5'};
export const icon=k=>`<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="${icons[k]}"/></svg>`;
export function popup(html){const d=$('#dialog');d.innerHTML=html;if(!d.open)d.showModal();return d}
export function subjectOptions(subjects,code,{showCode=true}={}){return subjects.map(([c,s])=>`<option value="${c}" ${c===code?'selected':''}>${showCode?c+' · ':''}${s}</option>`).join('')}
