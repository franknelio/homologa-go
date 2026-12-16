"use strict";
/* ---------------- RT lembrado entre projetos ---------------- */
const RT_KEYS=["rtCpf","rtEmailEq","rtNome","rtTit","rtReg","rtTel","rtEmail","rtEmp","rtCidade","assinaCli"];
function guardarRT(o){const rt={},ant=load("hgo_rt")||{};RT_KEYS.forEach(x=>rt[x]=o[x]||ant[x]||"");store("hgo_rt",rt);if(sb&&sessao&&navigator.onLine)sb.auth.updateUser({data:{rt}})}
document.addEventListener("input",e=>{const k=e.target.dataset&&e.target.dataset.k;if(k&&RT_KEYS.includes(k)){const rt={},ant=load("hgo_rt")||{};RT_KEYS.forEach(x=>rt[x]=P[x]||ant[x]||"");rt[k]=e.target.value;store("hgo_rt",rt);clearTimeout(window._rtT);window._rtT=setTimeout(()=>{if(sb&&sessao&&navigator.onLine)sb.auth.updateUser({data:{rt}})},1500)}});

function blobToB64(b){return new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(String(r.result).split(",")[1]);r.onerror=rej;r.readAsDataURL(b)})}
async function initAI(){
  if(window.pdfjsLib&&window.pdfjsWorker)pdfjsLib.GlobalWorkerOptions.workerSrc="";
  imgLimits={maxCount:5};
  sample={json:async(_prompt,{images,tipo,texto})=>{
    if(!navigator.onLine)throw new Error("sem internet; a leitura automática precisa de conexão");
    if(!sessao)throw new Error("entre na sua conta para usar a leitura automática");
    const body={images:await Promise.all((images||[]).map(blobToB64)),tipo:tipo||"",texto:texto||""};
    const r=await fetch("api/ler-documentos",{method:"POST",headers:{"content-type":"application/json",authorization:"Bearer "+sessao.access_token},body:JSON.stringify(body)});
    const j=await r.json().catch(()=>({}));
    if(!r.ok)throw new Error(j.error||("erro "+r.status));
    return j.dados||{};
  }};
}

/* ---------------- login ---------------- */
function mostrarUsuario(){$("#who").textContent=sessao?sessao.user.email:modoLocal?"Sem login (só neste aparelho)":"";$("#bSair").hidden=!sessao}
async function initAuth(){
  let cfg=null;
  try{const r=await fetch("api/config");if(r.ok){cfg=await r.json();store("hgo_cfg",cfg)}}catch(e){}
  cfg=cfg||load("hgo_cfg");
  if(!cfg||!window.supabase){modoLocal=true;mostrarUsuario();return}
  sb=window.supabase.createClient(cfg.supabaseUrl,cfg.supabaseAnonKey,{auth:{persistSession:true,autoRefreshToken:true}});
  const {data}=await sb.auth.getSession();sessao=data.session;
  sb.auth.onAuthStateChange((_ev,s)=>{sessao=s;mostrarUsuario();if(s){$("#login").hidden=true;sincronizar();carregarAssin().catch(()=>{});carregarDocRT().catch(()=>{});carregarBiblioteca().catch(()=>{})}});
  if(!sessao){$("#login").hidden=false;$("#lOffline").hidden=navigator.onLine}
  else{$("#login").hidden=true;sincronizar();
    // o RT salvo na conta vale em qualquer aparelho e prevalece sobre o guardado no navegador
    carregarAssin().catch(()=>{});carregarDocRT().catch(()=>{});carregarBiblioteca().catch(()=>{});setTimeout(()=>{inmetroAuto();plantaAuto()},1500);
    sb.auth.getUser().then(({data:u})=>{const rt=u&&u.user&&u.user.user_metadata&&u.user.user_metadata.rt;if(rt)store("hgo_rt",{...(load("hgo_rt")||{}),...rt})}).catch(()=>{})}
  mostrarUsuario();
}
$("#loginForm").addEventListener("submit",async e=>{
  e.preventDefault();const m=$("#lMsg");m.textContent="";
  if(!navigator.onLine){m.textContent="Sem internet. Conecte-se para entrar.";return}
  $("#lGo").disabled=true;
  const {error}=await sb.auth.signInWithPassword({email:$("#lEmail").value.trim(),password:$("#lSenha").value});
  $("#lGo").disabled=false;
  if(error)m.textContent=error.message==="Invalid login credentials"?"E-mail ou senha incorretos.":"Não foi possível entrar: "+error.message;
});
$("#lNova").addEventListener("click",async()=>{
  const m=$("#lMsg");m.textContent="";const email=$("#lEmail").value.trim(),senha=$("#lSenha").value;
  if(!email||senha.length<8){m.textContent="Informe o e-mail e uma senha com pelo menos 8 caracteres.";return}
  if(!navigator.onLine){m.textContent="Sem internet. Conecte-se para criar a conta.";return}
  const {data,error}=await sb.auth.signUp({email,password:senha,options:{emailRedirectTo:location.origin}});
  if(error){m.textContent="Não foi possível criar a conta: "+error.message;return}
  if(!data.session)m.textContent="Conta criada. Abra o e-mail de confirmação que enviamos e depois entre aqui (se o link abrir uma página de erro, a conta já foi confirmada: é só voltar e entrar).";
});
$("#lOffline").addEventListener("click",()=>{modoLocal=true;$("#login").hidden=true;mostrarUsuario()});
$("#bSair").addEventListener("click",async()=>{if(sb)await sb.auth.signOut();sessao=null;$("#drawer").hidden=true;$("#login").hidden=false;mostrarUsuario()});
if("serviceWorker" in navigator&&location.protocol!=="file:")window.addEventListener("load",()=>navigator.serviceWorker.register("sw.js").catch(()=>{}));

/* ---------------- CRM SolarCity → Homologa (documentos do grupo de WhatsApp) ----------------
   O CRM abre esta página com ?crm=1. Quando ela fica pronta, avisa o CRM ("hgo-crm-pronto");
   o CRM responde com os dados da venda e os arquivos do grupo, que entram no "Novo projeto". */
if(/[?&]crm=1/.test(location.search)&&window.opener){
  const ORIGEM_CRM=/^https:\/\/(solarcity-crm\.web\.app|solarcity-crm\.firebaseapp\.com)$|^http:\/\/localhost(:\d+)?$/;
  let recebido=false;
  const aviso=t=>{let b=$("#crmAviso");if(!b){b=document.createElement("div");b.id="crmAviso";b.style.cssText="background:#ECFDF5;border:1px solid #A7F3D0;color:#065F46;border-radius:10px;padding:10px 12px;margin:0 0 10px;font-size:13px;font-weight:600";const q=$(".quick");q.insertBefore(b,q.children[1]||null)}b.textContent=t};
  // arquivos do CRM em qualquer formato: {nome,mime,b64|base64|data(URL)|url} ou File/Blob/ArrayBuffer, em qualquer chave da mensagem
  const dataUrl=s=>/^data:[^;,]*(;base64)?,/i.test(String(s||""));
  const deB64=(b64,nome,mime)=>{const bin=atob(String(b64).replace(/^data:[^,]*,/,"").replace(/\s/g,"")),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return new File([u],nome||"arquivo",{type:mime||"application/octet-stream"})};
  const mimeDoNome=nm=>/\.pdf$/i.test(nm)?"application/pdf":/\.png$/i.test(nm)?"image/png":/\.webp$/i.test(nm)?"image/webp":/\.(jpe?g|jfif)$/i.test(nm)?"image/jpeg":"";
  function achaArquivos(o,fora=[],vistos=new Set(),prof=0){
    if(o==null||typeof o!=="object"||vistos.has(o)||prof>6)return fora;vistos.add(o);
    if(o instanceof Blob){fora.push({blob:o,nome:o.name||"arquivo"});return fora}
    if(Array.isArray(o)){o.forEach(x=>achaArquivos(x,fora,vistos,prof+1));return fora}
    const conteudo=o.b64||o.base64||o.conteudo||o.content||(dataUrl(o.data)?o.data:null)||(dataUrl(o.dataUrl)?o.dataUrl:null)||(dataUrl(o.url)?o.url:null);
    const bin=o.buf||o.buffer||o.bytes||(o.data instanceof ArrayBuffer||ArrayBuffer.isView(o.data)?o.data:null)||(o.blob instanceof Blob?o.blob:null)||(o.file instanceof Blob?o.file:null);
    const url=!conteudo&&typeof o.url==="string"&&/^https:\/\//i.test(o.url)?o.url:null;
    if(conteudo||bin||url){const leg=[o.legenda,o.caption,o.texto,o.text,o.mensagem,o.descricao,typeof o.body==="string"&&o.body.length<300?o.body:""].filter(x=>typeof x==="string").join(" ");
      fora.push({leg,nome:o.nome||o.name||o.fileName||o.filename||"arquivo",mime:o.mime||o.mimeType||o.mimetype||o.type||o.tipoArquivo||"",papel:String(o.papel||o.role||o.categoria||o.tipo||"").toLowerCase(),conteudo,bin,url});return fora}
    for(const [k,v] of Object.entries(o))if(v&&typeof v==="object")achaArquivos(v,fora,vistos,prof+1);
    return fora;
  }
  async function viraFile(a){
    let nome=a.nome,mime=a.mime||mimeDoNome(a.nome);
    if(a.blob)return new File([a.blob],nome,{type:a.blob.type||mime});
    if(a.conteudo){const m=String(a.conteudo).match(/^data:([^;,]*)/);return deB64(a.conteudo,nome,mime||(m&&m[1]))}
    if(a.bin){const b=a.bin instanceof Blob?a.bin:new Blob([a.bin]);return new File([b],nome,{type:mime||b.type})}
    const r=await fetch(a.url);if(!r.ok)throw new Error("download "+r.status);const b=await r.blob();return new File([b],nome,{type:mime||b.type})
  }
  // papel do arquivo: o que o CRM disse, o nome do arquivo, e se nada disso servir, a IA olha o arquivo
  const papelDe=a=>{const t=(a.papel+" "+a.nome).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[_\-.()]+/g," ");
    if(/contrato/.test(t)&&!/procura/.test(t))return "contrato";
    if(/procura/.test(t)||a.papel==="proc")return "proc";
    if(/fatura|conta (de )?(luz|energia)|equatorial|\bconta\b|^fat/.test(t)||a.papel==="fatura")return "fatura";
    if(/\b(rg|cnh|identidade|documento.?pessoal|doc)\b|^doc$/.test(t)||a.papel==="doc")return "doc";
    return ""};
  async function classifica(f){
    if(!sample||!(f.type.startsWith("image/")||f.type==="application/pdf"))return "";
    try{const imgs=await fileToImages(f,1);const r=await sample.json("",{images:imgs.slice(0,1),tipo:"classificar"});return ({rg_cnh:"doc",fatura:"fatura",procuracao:"proc",contrato:"contrato",outro:"outro"})[String(r.tipo||"").trim()]||""}catch(_){return ""}
  }
  // textos do grupo (legendas e respostas como "Geradora"/"Receptora" citando o PDF), na ordem em que chegaram
  const textosCRM=[];
  const juntaTextos=o=>{const v=new Set(),go=(x,p)=>{if(x==null||p>8)return;if(typeof x==="string"){if(x.length<400&&!dataUrl(x))textosCRM.push(x)}else if(typeof x==="number")textosCRM.push(String(x));
    else if(typeof x==="object"&&!(x instanceof Blob)&&!(x instanceof ArrayBuffer)&&!ArrayBuffer.isView(x)&&!v.has(x)){v.add(x);for(const [k,y] of Object.entries(x))if(!/b64|base64|conteudo|content|buf|bytes|dataurl/i.test(k))go(y,p+1)}};go(o,0)};
  const rotulo=t=>{t=String(t||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"");return /\bgerador|\bgeracao\b|\bgerad\b/.test(t)?"ger":/receptor|benefici|recebe(dor)?a?\b|rateio/.test(t)?"rec":""};
  function rotuloConta(a){
    const direto=rotulo(a.leg+" "+a.nome+" "+a.papel);if(direto)return direto;
    const base=String(a.nome||"").replace(/\.[a-z0-9]{2,4}$/i,""),dig=base.replace(/\D/g,"");
    const casa=t=>(base.length>=5&&t.includes(base))||(dig.length>=8&&t.replace(/\D/g,"").includes(dig));
    let melhor="",dist=9;
    textosCRM.forEach((t,i)=>{if(!casa(t))return;for(let k=Math.max(0,i-2);k<=Math.min(textosCRM.length-1,i+3);k++){if(k===i||casa(textosCRM[k]))continue;const r=rotulo(textosCRM[k]);if(r&&Math.abs(k-i)<dist){melhor=r;dist=Math.abs(k-i)}}});
    return melhor}
  const usados={doc:0,fatura:0,proc:0};
  async function usaArquivos(lista){
    const res={doc:0,fatura:0,proc:0,outros:0,erros:[]};
    for(const a of lista){
      let f;try{f=await viraFile(a)}catch(er){res.erros.push(a.nome+": "+er.message);continue}
      if(!f.size){res.erros.push(a.nome+": vazio");continue}
      if(!f.type){const t=mimeDoNome(f.name);if(t)f=new File([f],f.name,{type:t})}
      let p=papelDe(a);if(!p)p=await classifica(f);
      // "fatura" só pelo nome/marcação do grupo não basta: print do e-mail da reprova da Equatorial chegava como conta de energia
      else if(p==="fatura"&&/^image\//.test(f.type)){const q=await classifica(f);if(q==="outro")p="outro"}
      // o robô do grupo também marca a foto da fatura como RG (Elmy 04/12, Josemar 16/12): toda foto "doc" é conferida pela IA
      else if(p==="doc"&&/^image\/|pdf/.test(f.type)){const q=await classifica(f);if(q==="fatura"||q==="proc"||q==="contrato")p=q}
      if(p==="doc"&&!$("#q_docTit").files.length&&!usados.doc){arquivoNoCampo("#q_docTit",f);usados.doc++;res.doc++}
      else if(p==="fatura"){const r=rotuloConta(a);
        if(r==="rec")addRatFiles([f],true);else{addFiles([f]);if(r==="ger")qGerFile=f}
        usados.fatura++;res.fatura++}
      else if(p==="proc"&&!ehContrato(f.name)&&!usados.proc){arquivoNoCampo("#q_proc",f);usados.proc++;res.proc++}
      else res.outros++;
    }
    return res;
  }
  const poe=(id,v)=>{if(v!=null&&v!==""&&$(id)){$(id).value=String(v);$(id).dispatchEvent(new Event("input",{bubbles:true}))}};
  const arquivoNoCampo=(id,f)=>{const dt=new DataTransfer();dt.items.add(f);$(id).files=dt.files;$(id).dispatchEvent(new Event("change",{bubbles:true}))};
  let dadosCRM=null,nomeCRM="cliente",arqsCRM=[];
  const avisoFinal=(d,extra="")=>{const falta=[];if(!usados.doc)falta.push("RG/CNH");if(!usados.fatura)falta.push("conta de energia");if(!(n(d.iP)&&n(d.mP)&&n(d.mQ)))falta.push("equipamentos");
    aviso(`📥 Recebido do CRM: ${nomeCRM} · ${arqsCRM.length} arquivo(s) do grupo de WhatsApp (RG/CNH ${usados.doc}, conta ${usados.fatura}, procuração ${usados.proc}).`+(falta.length?` Falta: ${falta.join(", ")}. Complete e clique em Gerar projeto.`:" Gerando o projeto…")+extra);return falta};
  addEventListener("message",async e=>{
    if(!ORIGEM_CRM.test(e.origin)||!e.data||typeof e.data!=="object"||!/^hgo-crm/.test(String(e.data.tipo||""))||/pronto|recebido|projeto/.test(e.data.tipo))return;
    // arquivos que chegam depois, numa mensagem separada
    if(recebido){juntaTextos(e.data);const L=achaArquivos(e.data);if(!L.length)return;arqsCRM.push(...L);const r=await usaArquivos(L);try{e.source.postMessage({tipo:"hgo-crm-recebido",n:arqsCRM.length},e.origin)}catch(_){}
      const falta=avisoFinal(dadosCRM||{},r.erros.length?` (não abri: ${r.erros.join("; ")})`:"");if(!falta.length)gerarCRM();else abreExistente(falta);return}
    if(e.data.tipo!=="hgo-crm-dados")return;
    recebido=true;
    const d=e.data.dados||{};dadosCRM=d;nomeCRM=d.cliente||d.nome||"cliente";
    juntaTextos(e.data);const arqs=achaArquivos(e.data);arqsCRM=arqs;
    try{
      $("#bNew").click();
      aviso("📥 Recebido do CRM: "+nomeCRM+". Separando os "+arqs.length+" arquivo(s)…");
      const r=await usaArquivos(arqs);
      poe("#q_iP",d.iP);poe("#q_iQ",d.iQ||1);poe("#q_mP",d.mP);poe("#q_mQ",d.mQ);
      poe("#q_iFab",d.iFab);poe("#q_iMod",d.iMod);poe("#q_mFab",d.mFab);poe("#q_mMod",d.mMod);
      poe("#q_loc",d.loc);
      // link do Google Maps: abre o link e troca pelas coordenadas
      if(/^https?:\/\//i.test(String(d.loc||"").trim())&&sessao){aviso("📥 Recebido do CRM: "+nomeCRM+". Abrindo o link da localização…");
        try{const rr=await fetch("api/local?q="+encodeURIComponent(String(d.loc).trim()),{headers:{authorization:"Bearer "+sessao.access_token}});const j=await rr.json();if(rr.ok&&isFinite(j.lat))poe("#q_loc",`${(+j.lat).toFixed(7)}, ${(+j.lon).toFixed(7)}`)}catch(_){}}
      // equipamentos: se o CRM não mandou separados, a IA lê das mensagens do grupo
      if((!(n(d.iP)&&n(d.mP)&&n(d.mQ))||!d.iMod||!d.mMod)&&sample){
        aviso("📥 Recebido do CRM: "+nomeCRM+". Lendo os equipamentos nas mensagens do grupo…");
        const textos=[];const junta=(o,p="")=>{if(o==null)return;if(typeof o==="string"||typeof o==="number"){if(String(o).length<5000&&!dataUrl(o))textos.push((p?p+": ":"")+o)}else if(Array.isArray(o))o.forEach(x=>junta(x,p));else if(typeof o==="object"&&!(o instanceof Blob))for(const [k,v] of Object.entries(o))if(!/b64|base64|conteudo|content|buf|bytes/i.test(k))junta(v,k)};
        junta(d);for(const [k,v] of Object.entries(e.data))if(!["tipo","dados"].includes(k))junta(v,k);
        try{const rr=await sample.json("",{images:[],tipo:"material",texto:textos.join("\n")});
          for(const k of ["iP","iQ","mP","mQ","iFab","iMod","mFab","mMod"])if(rr[k]!=null&&rr[k]!==""&&!d[k])d[k]=String(rr[k]).replace(",",".");
          poe("#q_iP",d.iP);poe("#q_iQ",d.iQ||1);poe("#q_mP",d.mP);poe("#q_mQ",d.mQ);poe("#q_iFab",d.iFab);poe("#q_iMod",d.iMod);poe("#q_mFab",d.mFab);poe("#q_mMod",d.mMod);
        }catch(_){}
      }
      // cliente que já tem projeto no HomologaGO (ex. reenvio depois de reprova): o que o CRM não mandou
      // (módulo, quantidade, inversor, localização, modalidade) vem do projeto que já existe, e ele é atualizado
      {const ex=projetoDoCliente(d,await projetosComNuvem());exCRM=ex;
        if(ex){const usou=[];
          for(const k of ["iP","iQ","mP","mQ","iFab","iMod","mFab","mMod"])if((d[k]==null||d[k]===""||(/P|Q$/.test(k)&&!n(d[k])))&&ex[k]!=null&&ex[k]!==""){d[k]=ex[k];usou.push(k)}
          poe("#q_iP",d.iP);poe("#q_iQ",d.iQ||1);poe("#q_mP",d.mP);poe("#q_mQ",d.mQ);poe("#q_iFab",d.iFab);poe("#q_iMod",d.iMod);poe("#q_mFab",d.mFab);poe("#q_mMod",d.mMod);
          if(!$("#q_loc").value.trim()){const l=ex.loc||(n(ex.lat)&&n(ex.lon)?`${ex.lat}, ${ex.lon}`:"");if(l)poe("#q_loc",l)}
          if(!d.modalidade&&ex.modalidade&&MODS.includes(ex.modalidade))d.modalidade=ex.modalidade;
          aviso("📥 Recebido do CRM: "+nomeCRM+". Projeto que já existe: "+ex.nome+(usou.length?" (equipamentos que o CRM não mandou vieram dele)":"")+".")}}
      if(d.modalidade&&MODS.includes(d.modalidade)){qModSel=d.modalidade;desenharQMod()}
      // o CRM manda os dados na hora e os documentos do grupo logo depois ("hgo-crm-arquivos"), quando termina de baixar
      const diag=!arqs.length?" Aguardando os documentos do grupo que o CRM está baixando…":r.erros.length?` (não abri: ${r.erros.join("; ")})`:"";
      const falta=avisoFinal(d,diag);
      if(falta.length&&arqs.length)abreExistente(falta);
      if(!arqs.length)setTimeout(()=>{if(!arqsCRM.length)avisoFinal(d," O CRM não mandou nenhum documento do grupo. Veja o aviso na aba do CRM: normalmente o robô ainda não recebeu a CNH/RG e a conta no grupo. Reenvie lá e abra pelo CRM de novo, ou arraste os arquivos nos quadros 1 e 2.");if(!arqsCRM.length)abreExistente(["documentos do grupo"])},60000);
      try{e.source.postMessage({tipo:"hgo-crm-recebido",n:arqs.length},e.origin)}catch(_){}
      crmJanela=e.source;crmOrigem=e.origin;botaoCRM();
      if(!falta.length)gerarCRM();
    }catch(er){aviso("Não consegui usar os dados do CRM: "+er.message)}
  });
  // projeto já existente do mesmo cliente: CPF, UC ou nome (o nome do CRM pode vir curto ou com uma letra trocada: "Manoel Isidorio")
  function projetoDoCliente(d,todos=projects()){
    const dg=x=>String(x||"").replace(/\D/g,""),cpf=dg(d.cpf||d.doc||d.cpfCnpj),uc=dg(d.uc),
      tk=x=>String(x||"").toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^A-Z ]/g," ").split(/\s+/).filter(w=>w.length>2&&!/^(DOS|DAS)$/.test(w)),
      perto=(a,b)=>{if(a===b)return true;if(Math.abs(a.length-b.length)>1||a.length<4)return false;let i=0,j=0,e=0;while(i<a.length&&j<b.length){if(a[i]===b[j]){i++;j++;continue}if(++e>1)return false;if(a.length>b.length)i++;else if(b.length>a.length)j++;else{i++;j++}}return e+(a.length-i)+(b.length-j)<=1},
      alvo=tk(d.cliente||d.nome);
    const nota=x=>{if(!x||!x.nome)return 0;if(cpf.length>=11&&dg(x.doc)===cpf)return 3;if(uc.length>=6&&dg(x.uc)===uc)return 3;
      const t=tk(x.nome);if(alvo.length<2||!perto(alvo[0],t[0]||""))return 0;return alvo.slice(1).every(w=>t.slice(1).some(v=>perto(w,v)))?2:0};
    const L=Object.values(todos).map(x=>[nota(x),x]).filter(([s])=>s>0).sort((a,b)=>b[0]-a[0]||String(b[1]._saved||"").localeCompare(String(a[1]._saved||"")));
    return L.length?L[0][1]:null;
  }
  // reenvio de cliente que já tem projeto e o grupo não trouxe RG/CNH ou conta (ou o robô trocou um pelo outro):
  // abre o projeto que já existe, completo, em vez de deixar um projeto novo em branco
  // o CRM nem sempre manda a modalidade: sem conta de rateio é Autoconsumo local; antes o app dizia "Gerando o projeto…" e parava (Breno, 14/12)
  function gerarCRM(){
    if(!qModSel){if([...$("#q_rat").files].length){aviso(`📥 Recebido do CRM: ${nomeCRM}. Escolha a modalidade de compensação e clique em Gerar projeto.`);$("#qMod").classList.add("falta");return}
      qModSel="Autoconsumo local";desenharQMod()}
    setTimeout(()=>$("#qGo").click(),400)}
  let exCRM=null,abriu=false;
  function abreExistente(falta){
    if(!exCRM||abriu)return;abriu=true;
    const id=exCRM._id;P={...exCRM,_id:id};delete P._pendente;delete P._soNuvem;delete P._nuvemEm;plantaImg=P.planta||null;
    const a=projects();if(!a[id]){a[id]={...semImagemGrande(P),_pendente:false};store("hgo_projects",a)}
    afterLoad();
    aviso(`📥 Recebido do CRM: ${nomeCRM}. Os arquivos do grupo não bastam para um projeto novo (falta: ${falta.join(", ")}), então abri o projeto que já existe de ${P.nome}, completo. Confira e clique em Gerar todos.`);
  }
  let crmJanela=null,crmOrigem="";
  function botaoCRM(){
    if($("#bCRM"))return;
    const bt=document.createElement("button");bt.id="bCRM";bt.type="button";bt.className="btn primary";bt.style.margin="0 0 10px";bt.textContent="📤 Enviar projeto ao CRM (etapa 4)";
    $(".quick").insertBefore(bt,$("#crmAviso").nextSibling);
    bt.onclick=async()=>{
      if(!crmJanela||crmJanela.closed){alert("A aba do CRM foi fechada. Abra o projeto pelo CRM de novo.");return}
      if(!P.nome){alert("Gere o projeto primeiro.");return}
      bt.disabled=true;const c=calc(),arqs=[],erros=[];
      for(const d of activeDocs()){bt.textContent=`Gerando ${d.short}…`;
        try{const blob=await docPdfBlob(d.id,c);arqs.push({nome:`${NAMES[d.id]}.pdf`,mime:"application/pdf",b64:await blobToB64(blob)})}catch(er){erros.push(d.short)}}
      if(artArq){try{arqs.push({nome:"00_ART_TRT_assinada.pdf",mime:"application/pdf",b64:await blobToB64(await artAssinadaBlob())})}catch(er){erros.push("ART/TRT")}}
      bt.textContent="Enviando ao CRM…";
      try{crmJanela.postMessage({tipo:"hgo-crm-projeto",cliente:P.nome,uc:P.uc||"",arquivos:arqs},crmOrigem)}catch(er){erros.push("envio: "+er.message)}
      bt.disabled=false;bt.textContent="📤 Enviar projeto ao CRM (etapa 4)";
      aviso(`✓ ${arqs.length} PDF(s) enviados para a etapa 4 do CRM.`+(erros.length?` Não gerou: ${erros.join(", ")}.`:""));
    };
  }
  // avisa o CRM até ele responder
  let tent=0;const ping=setInterval(()=>{if(recebido||++tent>40){clearInterval(ping);return}try{window.opener.postMessage({tipo:"hgo-crm-pronto"},"*")}catch(_){}},500);
}

/* ---------------- início ---------------- */
plantaImg=P.planta||null;
buildForm();render();initAI();initAuth();
