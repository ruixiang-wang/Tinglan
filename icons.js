const paths={
 plus:'M12 4v16M4 12h16',expand:'M8 4H4v4m12-4h4v4M4 16v4h4m12-4v4h-4',close:'M5 5l14 14M19 5L5 19',
 heart:'M12 21S2 15.4 2 8.6C2 3 9 1 12 6c3-5 10-3 10 2.6C22 15.4 12 21 12 21Z',
 addlist:'M3 5h17M3 11h11M3 17h7m8-4v8m-4-4h8',list:'M3 5h17M3 11h10M3 17h7m7-6v9l6-4.5Z',
 shuffle:'M3 6h2c6 0 8 12 14 12h2m-3-3 3 3-3 3M3 18h2c2 0 3-1 5-3.5M14 9c2-2 3-3 5-3h2m-3-3 3 3-3 3',
 loop:'M17 2l3 3-3 3m3-3H7a4 4 0 0 0-4 4v3m4 10-3-3 3-3m-3 3h13a4 4 0 0 0 4-4v-3',
 one:'M17 2l3 3-3 3m3-3H7a4 4 0 0 0-4 4v3m4 10-3-3 3-3m-3 3h13a4 4 0 0 0 4-4v-3m-10-2 2-1v6',
 order:'M3 8h18m-3-3 3 3-3 3M3 17h18m-3-3 3 3-3 3',
 prev:'M5 5v14H3V5z M20 5v14L9 12Z',next:'M19 5v14h2V5z M4 5v14l11-7Z',
 play:'M6.5 4.5Q6.5 3 8 3.8l12 7.35q1 .85 0 1.7L8 20.2q-1.5.8-1.5-.7Z',pause:'M6 5h3v14H6zM15 5h3v14h-3z',
 volume:'M3 9h4l5-5v16l-5-5H3ZM16 8q4 4 0 8m3-11q7 7 0 14',quiet:'M3 9h4l5-5v16l-5-5H3ZM16 9l6 6m0-6-6 6',
 orbit:'M20 12a8 8 0 1 1-16 0 8 8 0 0 1 16 0ZM4 11C-8 24 32 6 20 7',
 tune:'M5 3v7m0 4v7M12 3v11m0 4v3M19 3v3m0 4v11M2 10h6v4H2zM9 14h6v4H9zM16 6h6v4h-6z',
 music:'M9 17V5l12-2v12M9 17a3.5 3 0 1 1 0-.1M21 15a3.5 3 0 1 1 0-.1',
 edit:'M4 16l13-13 4 4-13 13-5 1zM14 6l4 4',more:'M5 12h.1m6.9 0h.1m6.9 0h.1',
 tray:'M3 14l3-9h12l3 9v5H3zM3 14h5l2 2h4l2-2h5M12 2v8m-3-3 3 3 3-3',
 power:'M12 2v9M6.5 5.5a9 9 0 1 0 11 0',
 check:'M3 12l6 6L21 5'
};
const $=id=>document.getElementById(id),A=$('audio'),by=(root,s)=>root.querySelectorAll(s);
function svg(k){return '<svg viewBox="0 0 24 24" aria-hidden="true" stroke="currentColor" stroke-width="'+(k=='more'?4:1.8)+'" stroke-linecap="round" stroke-linejoin="round" fill="'+(['play','pause','next','prev'].includes(k)?'currentColor':'none')+'"><path d="'+paths[k]+'"/></svg>'}
by(document,'[data-i]').forEach(b=>{b.insertAdjacentHTML('afterbegin',svg(b.dataset.i));if(b.title)b.setAttribute('aria-label',b.title)});
function icon(id,k,title){let b=$(id);b.innerHTML=svg(k);b.title=title;b.setAttribute('aria-label',title)}
function el(tag,cls='',text=''){const e=document.createElement(tag);e.className=cls;e.textContent=text;return e}
function btn(title,k,fn,cls='',show=false){const e=el('button',cls);if(k)e.innerHTML=svg(k);if(show||!k)e.append(title);e.title=title;e.setAttribute('aria-label',title);e.onclick=fn;return e}
function on(id,b){$(id).classList.toggle('on',b);$(id).setAttribute('aria-pressed',b)}
function clock(t){t=Math.max(0,Math.floor(t||0));return String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0')}
let tip;
function toast(s){clearTimeout(tip);$('toast').textContent=s;$('toast').style.opacity=1;tip=setTimeout(()=>$('toast').style.opacity=0,2100)}
function modal(title,html=''){$('caption').textContent=title;$('panel').innerHTML=html;$('err').textContent='';if(!$('modal').open)$('modal').showModal();$('modal').scrollTop=0;return $('panel')}
const closePanel=()=>$('modal').close();$('close').onclick=closePanel;$('modal').onclick=e=>{if(e.target===$('modal')&&!$('modal').matches(':hover'))closePanel()};

