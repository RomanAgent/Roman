'use strict';
// A static, source-linked research directory. No keys, accounts or remote writes.
window.HardwareApp = (() => {
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const url = value => { try {const u = new URL(value);return u.protocol==='https:' ? esc(u.href) : '#';}catch{return '#';} };
  const externalLink = (href, label) => `<a href="${url(href)}" target="_blank" rel="noopener noreferrer">${esc(label)} ↗</a>`;
  const main = document.querySelector('main');
  const saleLabels={retail:'个人零售',preorder:'消费预订', 'consumer-fitting':'个人适配 / 验配',rental:'硬件租赁 / 订阅','assisted-program':'资格申请 · 资助发放',reservation:'付费预约 · 非正式订单'};
  const statusLabels = {on_sale:'在售',preorder:'预售 / 延期交付',needs_check:'待复核',discontinued:'停售',assisted_program:'资格申请 · 资助发放',reservation:'付费预约 · 非正式订单'};
  const chinaLabels = {official:'有官方购买渠道',domestic:'有国内购买渠道',import:'跨境 / 进口',unclear:'国内情况待确认',unavailable:'国内购买或服务受限'};
  const aiLabels = {generative:'生成式 AI',perception:'识别 / 决策 AI',hybrid:'混合 AI',undisclosed:'AI 能力待核实'};
  const nicheLabels = {crowded:'竞争密集',emerging:'新兴竞争',specialist:'细分专业'};
  const imageLabels = {product:'产品图',reference:'参考图','official-structure':'官方结构图','ai-exploded':'AI 爆炸示意'};
  const mediaSrc = path => /^assets\/hardware\/[a-z0-9-]+\/[a-zA-Z0-9._-]+\.(png|jpe?g|webp|avif|gif)$/i.test(path || '') ? esc(path) : '';
  const dimensions = [['demand','需求与市场','需求假设'],['userProfile','用户画像','目标用户推断'],['competition','竞争与替代','竞争判断'],['supplyChain','供应链','披露与推断'],['technology','技术路径','技术拆解'],['aesthetics','产品审美','设计观察'],['risks','关键风险','待验证事项'],['opportunity','市场空间','差异化判断']];
  let data, loading, fullCatalogLoading, renderVersion = 0;
  const detailCache=new Map();
  const PAGE_SIZE=24;
  const defaultFilters = {toyKind:'all',frameKind:'all',market:'all',currency:'all',category:'all',status:'available',china:'all',niche:'all',ai:'all',search:'',sort:'category',page:1};
  const state = {collection:'all',...defaultFilters};
  const compared = new Set();
  const categoryName = id => data.categories.find(c=>c.id===id)?.name || id;
  const productImage = p => p.images?.find(im=>im.kind==='product');
  function thumbnail(p, className='hw-product-thumbnail') {
    const im=productImage(p), photo=p.frameLinks?.image;
    const src=im?mediaSrc(im.path):photo?url(photo.url):'';
    const alt=im?.alt||`${p.name} 产品外观`;
    return src?`<img class="${className}" src="${src}" alt="${esc(alt)}" loading="lazy" decoding="async" width="120" height="120"${im?'':' referrerpolicy="no-referrer" data-frame-image'}>`:'';
  }
  function mediaCaption(im) {
    if(im.kind==='ai-exploded') return `<span class="hw-media-label hw-media-ai">AI 生成 · 非实物拆机</span><p>${esc(im.caption)}。内部布局及元件形状属于概念推断，不用于确认 BOM、精确尺寸或维修步骤。</p><a href="${esc(im.promptPath)}" target="_blank" rel="noopener noreferrer">查看生成提示词 ↗</a><a href="${mediaSrc(im.path)}" target="_blank" rel="noopener noreferrer">打开原图 ↗</a>`;
    return `<span class="hw-media-label">${imageLabels[im.kind]}</span><p>${esc(im.caption)}</p><a href="${url(im.sourceUrl)}" target="_blank" rel="noopener noreferrer">图片来源 · ${esc(im.credit)} ↗</a><a href="${mediaSrc(im.path)}" target="_blank" rel="noopener noreferrer">打开原图 ↗</a>`;
  }
  function imageGallery(p) {
    if(!p.images?.length) {
      const photo=p.frameLinks?.image;
      return photo?`<figure class="hw-frame-photo" id="hw-visuals"><img src="${url(photo.url)}" alt="${esc(p.name)} 产品外观" decoding="async" referrerpolicy="no-referrer" data-frame-image><figcaption><span>${esc(photo.note)}</span>${externalLink(photo.sourceUrl,photo.credit)}${externalLink(photo.url,'打开原图')}</figcaption></figure>`:'';
    }
    const first=Math.max(0,p.images.findIndex(im=>im.kind==='product')),im=p.images[first];
    return `<section class="hw-gallery" id="hw-visuals" aria-label="${esc(p.name)} 产品图库"><div class="hw-gallery-main"><button class="hw-gallery-zoom" data-hw-open-image="${p.id}" data-image-index="${first}" aria-label="放大当前图片"><img id="hw-gallery-image" src="${mediaSrc(im.path)}" alt="${esc(im.alt)}" decoding="async"><span>点击放大 ↗</span></button><div class="hw-gallery-caption" id="hw-gallery-caption">${mediaCaption(im)}</div></div><div class="hw-gallery-selector"><div class="hw-gallery-heading"><span>VISUAL DOSSIER</span><h2>产品视觉档案</h2><p>${p.images.length} 张图片 · 来源与推断分开看</p></div><div class="hw-gallery-thumbs" aria-label="选择图片">${p.images.map((img,i)=>`<button type="button" class="hw-gallery-thumb" data-hw-select-image="${p.id}" data-image-index="${i}" aria-pressed="${i===first}"><img src="${mediaSrc(img.path)}" alt="" loading="lazy" decoding="async"><span><b>${imageLabels[img.kind]}</b><small>${img.kind==='ai-exploded'?'AI 生成辅助理解':esc(img.credit)}</small></span></button>`).join('')}</div><p class="hw-gallery-note">产品图按来源呈现，开发中渲染或页面截图以图注为准。AI 图仅用于解释概念功能与结构。</p>${p.mediaNotes?.length?`<details class="hw-media-notes"><summary>图片核查说明</summary>${p.mediaNotes.map(n=>`<p>${esc(n)}</p>`).join('')}</details>`:''}</div></section>`;
  }
  let imageDialog=null, lightboxProduct=null, lightboxIndex=0;
  function ensureImageDialog(){
    if(imageDialog)return imageDialog;
    imageDialog=document.createElement('dialog');imageDialog.className='hw-lightbox';imageDialog.id='hw-image-dialog';imageDialog.setAttribute('aria-labelledby','hw-lightbox-title');
    imageDialog.innerHTML='<div class="hw-lightbox-bar"><h2 id="hw-lightbox-title"></h2><button type="button" data-lightbox="close" aria-label="关闭图片">关闭 ×</button></div><div class="hw-lightbox-image-wrap"><img id="hw-lightbox-image" alt=""></div><div id="hw-lightbox-caption" class="hw-lightbox-caption"></div><div class="hw-lightbox-nav"><button type="button" data-lightbox="previous" aria-label="上一张图片">← 上一张</button><span id="hw-lightbox-count" aria-live="polite"></span><button type="button" data-lightbox="next" aria-label="下一张图片">下一张 →</button></div>';
    document.body.append(imageDialog);
    imageDialog.addEventListener('click',ev=>{const action=ev.target.closest('[data-lightbox]')?.dataset.lightbox;if(action==='close')imageDialog.close();if(action==='previous')updateLightbox(-1);if(action==='next')updateLightbox(1);if(ev.target===imageDialog)imageDialog.close();});
    imageDialog.addEventListener('keydown',ev=>{if(ev.key==='ArrowLeft'){ev.preventDefault();updateLightbox(-1);}if(ev.key==='ArrowRight'){ev.preventDefault();updateLightbox(1);}});
    window.addEventListener('hashchange',()=>{if(imageDialog.open)imageDialog.close();});return imageDialog;
  }
  function updateLightbox(delta=0){
    if(!lightboxProduct)return;const images=lightboxProduct.images;lightboxIndex=(lightboxIndex+delta+images.length)%images.length;const im=images[lightboxIndex];
    const img=imageDialog.querySelector('#hw-lightbox-image');img.src=im.path;img.alt=im.alt;
    imageDialog.querySelector('#hw-lightbox-title').textContent=`${lightboxProduct.name} · ${imageLabels[im.kind]}`;
    imageDialog.querySelector('#hw-lightbox-caption').innerHTML=mediaCaption(im);
    imageDialog.querySelector('#hw-lightbox-count').textContent=`${lightboxIndex+1} / ${images.length}`;
  }
  function openImage(id,index){
    const p=data.products.find(p=>p.id===id);if(!p?.images?.[index])return;
    lightboxProduct=p;lightboxIndex=index;ensureImageDialog();updateLightbox();imageDialog.showModal();imageDialog.querySelector('[data-lightbox="close"]').focus();
  }
  function selectImage(id,index){
    const p=data.products.find(p=>p.id===id), im=p?.images?.[index];if(!im)return;
    const target=document.getElementById('hw-gallery-image');if(!target)return;
    target.src=im.path;target.alt=im.alt;document.getElementById('hw-gallery-caption').innerHTML=mediaCaption(im);
    document.querySelector('.hw-gallery-zoom').dataset.imageIndex=index;
    document.querySelectorAll('[data-hw-select-image]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.imageIndex)===index)));
  }
  function explodedFigure(p){
    const i=p.images?.findIndex(im=>im.kind==='ai-exploded')??-1;
    if(i<0)return architecture(p);
    const im=p.images[i];return `<figure class="hw-exploded-figure"><button data-hw-open-image="${p.id}" data-image-index="${i}" aria-label="放大 ${esc(p.name)} 的AI爆炸示意"><img src="${mediaSrc(im.path)}" alt="${esc(im.alt)}" loading="lazy" decoding="async"><span>放大查看 ↗</span></button><figcaption>${mediaCaption(im)}</figcaption></figure><details class="hw-architecture-details"><summary>对照文字功能分层与证据</summary>${architecture(p)}</details>`;
  }
  const isAvailable = p => ['on_sale','preorder'].includes(p.status);
  async function load() {
    if(data) return data;
    if(!loading) loading=fetch('content/hardware/index.json',{cache:'no-cache'}).then(r=>{if(!r.ok)throw new Error('目录读取失败');return r.json();}).then(d=>data=d).catch(err=>{loading=null;throw err;});
    return loading;
  }
  async function loadProduct(id){
    const index=data.products.findIndex(p=>p.id===id);if(index<0)return null;
    if(!detailCache.has(id))detailCache.set(id,fetch(`content/hardware/products/${id}.json`,{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error('产品详情读取失败');return r.json();}).then(p=>{data.products[index]=p;return p;}).catch(e=>{detailCache.delete(id);throw e;}));
    return detailCache.get(id);
  }
  const pill = (text,solid=false) => `<span class="hw-pill${solid?' hw-pill-solid':''}">${esc(text)}</span>`;
  const collectionRoutes = {innovation:'#hardware/innovations',toys:'#hardware/toys',frames:'#hardware/smart-frames'};
  const directoryRoute = (collection=state.collection) => collectionRoutes[collection] || '#hardware';
  const directoryName = (collection=state.collection) => ({innovation:'冷门创新专题',toys:'AI玩具目录',frames:'智能相框目录'})[collection] || '产品目录';
  function collectionProducts() {
    if(state.collection==='innovation') return data.products.filter(p=>data.discovery.innovationProductIds.includes(p.id));
    if(state.collection==='toys') return data.products.filter(p=>p.category==='ai-toys');
    if(state.collection==='frames') return data.products.filter(p=>p.frame);
    return data.products;
  }
  const tabs = active => `<nav class="hw-tabs" aria-label="市场研究导航"><a href="#hardware" ${active==='market'?'aria-current="page"':''}>产品目录</a><a href="#hardware/toys" ${active==='toys'?'aria-current="page"':''}>AI玩具</a><a href="#hardware/smart-frames" ${active==='frames'?'aria-current="page"':''}>智能相框</a><a href="#hardware/innovations" ${active==='innovation'?'aria-current="page"':''}>冷门创新</a><a href="#hardware/scenes" ${active==='scenes'?'aria-current="page"':''}>场景与差异</a><a href="#hardware/compare" ${active==='compare'?'aria-current="page"':''}>产品对比 <span data-compare-count>${compared.size}</span></a><a href="#supply-chain">供应链目录</a><a href="#hardware/insights" ${active==='insights'?'aria-current="page"':''}>市场观察</a><a href="#hardware/methodology" ${active==='methodology'?'aria-current="page"':''}>研究方法</a></nav>`;
  function intro(title,description,section='MARKET RESEARCH / 2026.11') {
    return `<header class="hw-intro"><a class="back-link" href="#home">← Roman 首页</a><div class="eyebrow">${section}</div><h1>${title}</h1><p>${description}</p></header>`;
  }
  function getFiltered() {
    const query=state.search.trim().toLocaleLowerCase();
    const list=collectionProducts().filter(p=>
      (state.category==='all'||p.category===state.category)&&
      (state.collection!=='toys'||state.toyKind==='all'||p.toyKind===state.toyKind)&&
      (state.frameKind==='all'||p.frame?.kind===state.frameKind)&&
      (state.market==='all'||p.regions.includes(state.market))&&
      (state.currency==='all'||(state.currency==='unpriced'?!p.frame?.currency:p.frame?.currency===state.currency))&&
      (state.status==='all'||(state.status==='available'?isAvailable(p):p.status===state.status))&&
      (state.china==='all'||p.china.availability===state.china)&&
      (state.niche==='all'||p.niche.level===state.niche)&&
      (state.ai==='all'||p.ai.type===state.ai)&&
      (!query||[p.name,p.brand,p.tagline,p.ai.description,categoryName(p.category),p.frame?.sharing,p.frame?.subscription,...p.regions,...p.highlights].join(' ').toLocaleLowerCase().includes(query)));
    if(state.sort==='category'&&state.collection==='frames') {
      const kinds=Object.keys(data.frameKinds);
      list.sort((a,b)=>kinds.indexOf(a.frame.kind)-kinds.indexOf(b.frame.kind)||a.brand.localeCompare(b.brand,'zh-CN'));
    }
    if(state.sort==='name') list.sort((a,b)=>a.name.localeCompare(b.name,'zh-CN'));
    if(state.sort==='checked') list.sort((a,b)=>b.checkedAt.localeCompare(a.checkedAt));
    if(state.sort==='price') list.sort((a,b)=>(a.frame?.currency||'ZZZ').localeCompare(b.frame?.currency||'ZZZ')||(a.frame?.priceAmount||0)-(b.frame?.priceAmount||0));
    return list;
  }
  function selectFilter(key,label,options) {
    return `<label class="hw-select"><span>${esc(label)}</span><select aria-label="${esc(label)}" data-hw-filter="${key}">${options.map(([id,text])=>`<option value="${esc(id)}" ${state[key]===id?'selected':''}>${esc(text)}</option>`).join('')}</select></label>`;
  }
  function renderScenes(){
    document.title='独立场景与产品差异 · Roman';
    const groups=(data.discovery?.groups||[]).filter(g=>g.available>0);
    main.innerHTML=`<div class="page hw-page">${intro('先看问题，再看产品。','按独立需求与使用场景整理，<br>比较不同实现的差异，寻找被忽略的用户任务。')}${tabs('scenes')}<aside class="sc-boundary"><h2>${groups.length} 个可订购产品场景</h2><p>${groups.reduce((sum,g)=>sum+g.available,0)} 款可订购产品，按任务分组比较实现差异。</p><p>${esc(data.discovery?.scope||'场景分组正在整理。')}</p><p>公司或产品自称创新，不等于已经验证需求。以下保留替代方案、技术与交付边界，不提供伪精确的创新分数。</p>${data.products.some(p=>p.status==='reservation')?'<a class="sc-doc-link" href="#hardware/status/reservation">查看付费预约项目（不计可订购） →</a>':''}</aside><label class="sc-scene-search" for="hw-scene-search">寻找场景、产品或具体差异<input type="search" id="hw-scene-search" placeholder="例如：纸面查词、宠物饮水、无屏语音、家庭能源"></label><div class="sc-scene-grid">${groups.map(g=>{const ps=g.productIds.map(id=>data.products.find(p=>p.id===id)).filter(isAvailable);return `<section class="sc-scene" data-scene-text="${esc([g.name,...ps.flatMap(p=>[p.name,p.deepDive.innovationProfile.difference])].join(' ').toLowerCase())}"><div class="sc-scene-heading"><span class="eyebrow">INDEPENDENT NEED</span><span>${ps.length} 种实现</span></div><h2>${esc(g.name)}</h2>${ps.slice(0,1).map(p=>`<div class="sc-scene-feature">${thumbnail(p)}<div><h3><a href="#hardware/product/${p.id}/analysis">${esc(p.name)} ↗</a></h3><p>${esc(p.deepDive.innovationProfile.difference.slice(0,180))}${p.deepDive.innovationProfile.difference.length>180?'…':''}</p><a href="#hardware/product/${p.id}/analysis">阅读完整差异与八维分析 →</a></div></div>`).join('')}${ps.length>1?`<details><summary>比较本场景的其他 ${ps.length-1} 种实现</summary>${ps.slice(1).map(p=>`<article><h3><a href="#hardware/product/${p.id}/analysis">${esc(p.name)} ↗</a></h3><p>${esc(p.deepDive.innovationProfile.difference)}</p></article>`).join('')}</details>`:''}</section>`;}).join('')}</div><p id="hw-scene-empty" hidden>没有匹配场景，试着换一个任务关键词。</p></div>`;
  }
  function marketNote(isToys,isFrames,isInnovation,collection) {
    if(isFrames) {
      const coverage=data.frameEvidence;
      const text=coverage?`产品图 ${coverage.photos} 款 · 品牌官网 ${coverage.brandSites} 款 · 零售渠道 ${coverage.retailChannels} 款 · 公版线索 ${coverage.oemLeads} 款`:'';
      return `<div class="hw-research-note"><div><p>${esc(data.frameScope)}</p>${text?`<p class="hw-frame-coverage">${text}</p>`:''}<details class="hw-toy-scope"><summary>查看收录范围与价格口径</summary><p>${esc(data.frameCoverage)}</p></details><p><a href="#hardware/smart-frames/insights">阅读市场分析 ↗</a></p></div></div>`;
    }
    if(isToys) return `<div class="hw-research-note"><span>收录口径</span><div><p>核查全球在售与正式预售的AI玩具。颜色、同硬件角色与套装合并；各产品列出国内购买、联网和服务条件。</p><details class="hw-toy-scope"><summary>查看收录范围与筛选记录</summary><p>${esc(data.toyScope)} ${esc(data.toyCoverage)} <a href="https://github.com/RomanAgent/Roman/blob/main/docs/ai-toy-screening.md" target="_blank" rel="noopener noreferrer">未纳入与待核线索 ↗</a></p></details></div></div><div class="hw-toy-kind">${selectFilter('toyKind','玩具玩法',[['all','全部玩法'],...Object.entries(data.toyKinds)])}<p>儿童与成人产品并列研究；适用年龄、订阅、联网、资料保留和家长控制按各产品说明核对。</p></div>`;
    const featured=['smart-frames','ai-toys','accessibility','astronomy','mobility','spatial','kitchen','pet-care','health-home'];
    return `<div class="hw-research-note"><span>${isInnovation?'专题说明':'阅读说明'}</span><p>${isInnovation?'按独立需求与实现差异筛选。“细分专业”反映研究判断。':'面向个人、家庭与创作者的消费硬件，包含智能相框专题。'}<a href="#hardware/methodology">查看研究边界 ↗</a></p></div><div class="hw-explore"><span>探索细分场景</span>${featured.filter(id=>collection.some(p=>p.category===id)).map(id=>`<button data-hw-category="${id}" aria-pressed="${state.category===id}">${esc(categoryName(id))} ↗</button>`).join('')}</div>`;
  }
  function marketSidebar(collection,categories,isToys,isFrames) {
    const link=(target,label)=>`<a class="hw-download-link" href="https://github.com/RomanAgent/Roman/blob/main/docs/${target}.md" target="_blank" rel="noopener noreferrer">${label} ↗</a>`;
    if(isFrames||isToys) {
      const key=isFrames?'framekind':'toykind', current=isFrames?state.frameKind:state.toyKind;
      const kinds=Object.entries(isFrames?data.frameKinds:data.toyKinds);
      const row=(id,label,count)=>`<button class="hw-category" data-hw-${key}="${id}" aria-pressed="${current===id}"><span>${esc(label)}</span><span>${count}</span></button>`;
      return `<aside class="hw-sidebar"><div class="hw-sidebar-label">${isFrames?'按形态查阅':'按玩法查阅'}</div>${row('all',isFrames?'全部相框':'全部玩具',collection.length)}${kinds.map(([id,label])=>row(id,label,collection.filter(p=>(isFrames?p.frame.kind:p.toyKind)===id).length)).join('')}${link(isFrames?'smart-frames':'ai-toys',isFrames?'GitHub 相框阅读版':'GitHub 玩具阅读版')}</aside>`;
    }
    const row=(id,label,count)=>`<button class="hw-category" data-hw-category="${id}" aria-pressed="${state.category===id}"><span>${esc(label)}</span><span>${count}</span></button>`;
    return `<aside class="hw-sidebar"><div class="hw-sidebar-label">产品分类</div>${row('all','全部分类',collection.length)}${[...new Set(categories.map(c=>c.group))].map(group=>`<p class="hw-group-label">${esc(group)}</p>${categories.filter(c=>c.group===group).map(c=>row(c.id,c.name,collection.filter(p=>p.category===c.id).length)).join('')}`).join('')}${link('hardware-market','GitHub 阅读版')}</aside>`;
  }
  function renderMarket() {
    const collection=collectionProducts();
    const isInnovation=state.collection==='innovation',isToys=state.collection==='toys',isFrames=state.collection==='frames';
    const available=collection.filter(isAvailable).length;
    const collectionCheckedAt=collection.map(p=>p.checkedAt).sort().at(-1)||data.checkedAt;
    const preorder=collection.filter(p=>p.status==='preorder').length;
    const categories=data.categories.filter(c=>collection.some(p=>p.category===c.id));
    const count=isFrames?new Set(collection.map(p=>p.brand)).size:isToys?new Set(collection.map(p=>p.toyKind)).size:categories.length;
    const title=isFrames?'智能相框目录':isToys?'AI玩具目录':isInnovation?'从小众需求，发现新产品。':'智能硬件目录';
    const description=isFrames?'比较各地相框的显示、外观、价格和照片分享方式。':isToys?'从毛绒对话，到会回应的机器人与实体游戏。<br>按玩法看产品，按证据看销售与服务。':isInnovation?'围绕具体任务精选：看差异、替代方案与落地门槛。<br>每款都有来源、图像、八维详析和供应链关联。':'个人、家庭与创作者可购买使用的消费硬件。<br>逐款核对产品、需求与服务。';
    const searchLabel=isFrames?'搜索品牌、型号、外观或分享方式':'搜索产品、品牌或 AI 能力';
    const sortOptions=[['category','按分类'],['name','按产品名'],['checked','按核查日期'],...(isFrames?[['price','按原币种及价格']]:[])];
    const options=(values)=>[...new Set(values.filter(Boolean))].sort((a,b)=>a.localeCompare(b,'zh-CN')).map(value=>[value,value]);
    const filters=isFrames
      ? `${selectFilter('market','已核查市场',[['all','全部市场'],...options(collection.flatMap(p=>p.regions))])}
         ${selectFilter('currency','价格币种',[['all','全部价格'],...options(collection.map(p=>p.frame.currency)),['unpriced','暂无可核价格']])}`
      : `${selectFilter('china','中国大陆',[['all','全部购买情况'],...Object.entries(chinaLabels)])}
         ${selectFilter('niche','赛道判断',[['all','全部竞争类型'],...Object.entries(nicheLabels)])}
         ${selectFilter('ai','AI 类型',[['all','全部 AI 类型'],...Object.entries(aiLabels)])}`;
    document.title=`${isInnovation?'冷门与创新硬件':title} · Roman`;
    main.innerHTML=`<div class="page hw-page${isFrames?' hw-frame-page':''}">
      ${intro(title,description)}
      <div class="hw-stats">
        <div><strong>${collection.length}</strong><span>${isFrames?'相框型号 / 系列':isToys?'AI玩具产品 / 系列':isInnovation?'专题产品 / 系列':'已研究消费产品 / 系列'}</span></div>
        <div><strong>${available}</strong><span>可订购消费产品 · 其中 ${preorder} 款预订 / 延期</span></div>
        <div><strong>${count}</strong><span>${isFrames?'品牌':isToys?'玩法分类':'产品分类'}</span></div>
        <div class="hw-stat-date"><strong>${esc(collectionCheckedAt.replaceAll('-','.'))}</strong><span>最新核查日期</span></div>
      </div>
      ${tabs(state.collection==='all'?'market':state.collection)}
      ${marketNote(isToys,isFrames,isInnovation,collection)}
      <div class="hw-directory">
        ${marketSidebar(collection,categories,isToys,isFrames)}
        <section class="hw-results" aria-label="产品搜索与目录">
          <div class="hw-search-row">
            <label class="hw-search"><span class="sr-only">${searchLabel}</span><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="6.5"/><path d="m15 15 6 6"/></svg><input type="search" id="hw-search" value="${esc(state.search)}" placeholder="${searchLabel}" autocomplete="off"></label>
            <button class="hw-outline" data-hw-action="export">导出筛选结果 ↓</button>
          </div>
          <div class="hw-filter-row">
            ${isFrames?selectFilter('frameKind','相框形态',[['all','全部形态'],...Object.entries(data.frameKinds)]):''}
            ${selectFilter('status','销售状态',[['available','在售与预售'],['all','全部状态'],...Object.entries(statusLabels).filter(([id])=>!isFrames||collection.some(p=>p.status===id))])}
            ${filters}
          </div>
          <div class="hw-list-toolbar"><p id="hw-results-count" role="status" aria-live="polite"></p><div><button class="hw-text-button" data-hw-action="reset">重置筛选</button>${selectFilter('sort','排序',sortOptions)}</div></div>
          <div id="hw-list"></div><div id="hw-pagination"></div>
          <div class="hw-list-end">价格、库存、订阅与服务地区以商家结算页为准。核查未包含实际下单。</div>
        </section>
      </div><div id="hw-compare-tray"></div>
    </div>`;
    renderList();
  }
  function productRow(p,isFrames) {
    const href=`#hardware/product/${p.id}`;
    const photo=thumbnail(p);
    const official=p.frameLinks?.official[0],channel=p.frameLinks?.channels[0];
    const links=isFrames&&(official||channel)?`<div class="hw-frame-row-links">${official?externalLink(official.url,official.scope==='model'?'型号官网':'品牌主页'):''}${channel?externalLink(channel.url,'零售渠道'):''}</div>`:'';
    return `<article class="hw-product-row">
      <div class="hw-product-main${photo?'':' hw-no-thumbnail'}">
        ${photo?`<a class="hw-product-thumb-link" href="${href}" aria-label="查看 ${esc(p.name)} 产品图">${photo}</a>`:''}
        <div class="hw-product-copy">
          <div class="hw-product-kicker">${esc(p.brand)} <span> / </span> ${esc(p.frame?data.frameKinds[p.frame.kind]:categoryName(p.category))}${p.toyKind?` · ${esc(data.toyKinds[p.toyKind])}`:''}</div>
          <h2><a href="${href}">${esc(p.name)} <span aria-hidden="true">↗</span></a></h2>
          <p>${esc(isFrames?p.frame.screen:p.tagline)}${isFrames?`<br>${esc(p.frame.design)}`:''}</p>
          <div class="hw-row-tags">${isFrames?`<span>${esc(p.frame.sharing)}</span>`:`${pill(aiLabels[p.ai.type])}<span>${esc(chinaLabels[p.china.availability])}</span>`}</div>
          ${links}
        </div>
      </div>
      <div class="hw-product-sale">${pill(statusLabels[p.status],isAvailable(p))}<strong>${esc(p.price.text)}</strong><span>${esc(p.regions.join(' / '))}</span>${['consumer-fitting','rental','assisted-program'].includes(p.saleMode)?`<small class="hw-fitting">${esc(saleLabels[p.saleMode])}</small>`:''}</div>
      <div class="hw-product-market"><span>${esc(nicheLabels[p.niche.level])}</span><a href="${href}">阅读 8 维分析 →</a></div>
      <label class="hw-compare-check"><input type="checkbox" data-hw-compare="${p.id}" ${compared.has(p.id)?'checked':''}><span class="sr-only">对比 ${esc(p.name)}</span></label>
    </article>`;
  }
  function renderList() {
    const filtered=getFiltered();
    const pages=Math.max(1,Math.ceil(filtered.length/PAGE_SIZE));state.page=Math.min(state.page,pages);
    const start=(state.page-1)*PAGE_SIZE,products=filtered.slice(start,start+PAGE_SIZE);
    const isFrames=state.collection==='frames';
    const label=isFrames?(data.frameKinds[state.frameKind]||'全部相框'):state.collection==='toys'?(data.toyKinds[state.toyKind]||'全部玩具'):state.category==='all'?'全部分类':categoryName(state.category);
    document.querySelector('#hw-results-count').textContent=`${label} · ${filtered.length} 个结果${filtered.length>PAGE_SIZE?` · 显示 ${start+1}–${start+products.length}`:''}`;
    document.querySelectorAll('[data-hw-category]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.hwCategory===state.category)));
    for(const [key,attribute] of [['toyKind','toykind'],['frameKind','framekind']]) {
      document.querySelectorAll(`[data-hw-${attribute}]`).forEach(b=>b.setAttribute('aria-pressed',String(b.getAttribute(`data-hw-${attribute}`)===state[key])));
      const select=main.querySelector(`[data-hw-filter="${key}"]`);
      if(select) select.value=state[key];
    }
    document.querySelector('#hw-list').innerHTML=products.length
      ? `<div class="hw-table-head" aria-hidden="true"><span>${isFrames?'产品 / 屏幕与传图':'产品 / AI 的实际作用'}</span><span>销售与参考价格</span><span>市场判断</span><span>对比</span></div>${products.map(p=>productRow(p,isFrames)).join('')}`
      : '<div class="hw-empty"><h2>没有匹配的产品</h2><p>试着放宽销售状态、分类或关键词。</p><button class="hw-outline" data-hw-action="reset">清除筛选</button></div>';
    document.querySelector('#hw-pagination').innerHTML=pages>1?`<nav class="hw-pagination" aria-label="产品结果分页"><button data-hw-action="previous-page" ${state.page===1?'disabled':''}>← 上一页</button><label>第 <select data-hw-page="true" aria-label="选择结果页">${Array.from({length:pages},(_,i)=>`<option value="${i+1}" ${state.page===i+1?'selected':''}>${i+1}</option>`).join('')}</select> / ${pages} 页</label><button data-hw-action="next-page" ${state.page===pages?'disabled':''}>下一页 →</button></nav>`:'';
    renderTray();
  }
  function renderTray() {
    document.querySelectorAll('[data-compare-count]').forEach(el=>el.textContent=compared.size);
    const tray=document.querySelector('#hw-compare-tray');
    if(!tray)return;
    tray.innerHTML=compared.size?`<aside class="hw-compare-tray" aria-label="已选对比产品"><span><b>${compared.size} / 3</b> ${[...compared].map(id=>esc(data.products.find(p=>p.id===id)?.name)).join(' · ')}</span><div><button data-hw-action="clear-compare">清空</button><a href="#hardware/compare">查看对比 →</a></div><p id="hw-compare-notice" role="status"></p></aside>`:'';
  }
  function architecture(product) {
    const layers=product.architecture;
    return `<div class="hw-architecture"><div class="hw-layer-visual" aria-hidden="true"><svg viewBox="0 0 360 ${layers.length*65+95}">${layers.map((a,i)=>`<g transform="translate(15,${35+i*65})"><path d="M25 55 165 0 305 55 165 110Z" fill="${i%2?'#e7e7e7':'#f8f8f8'}" stroke="#777"/><path d="M25 55v9l140 55 140-55v-9M165 110v9" fill="none" stroke="#999"/><text x="165" y="61" text-anchor="middle" font-family="monospace" font-size="20" fill="#333">${String(i+1).padStart(2,'0')}</text></g>`).join('')}</svg></div><ol class="hw-layer-list">${layers.map((a,i)=>`<li><span>${String(i+1).padStart(2,'0')}</span><div><h3>${esc(a.name)} <small>${a.evidence==='official'?'官方披露':a.evidence==='source'?'产品资料':'分析推断'}</small></h3><p>${esc(a.detail)}</p></div></li>`).join('')}</ol></div>`;
  }
  function deepAnalysis(p) {
    const d=p.deepDive;
    if(!d)return `<div class="hw-analysis-grid">${dimensions.map(([key,label,type],i)=>`<section><div class="hw-dimension-label">${String(i+1).padStart(2,'0')} / ${type}</div><h3>${label}</h3><p>${esc(p.analysis[key])}</p></section>`).join('')}</div>`;
    return `<div class="hw-deep-layout"><nav class="hw-deep-nav" aria-label="八维深度分析目录">${dimensions.map(([key,label],i)=>`<a href="#hardware/product/${p.id}/dimension-${key}"><span>${String(i+1).padStart(2,'0')}</span>${label}</a>`).join('')}<a href="#hardware/product/${p.id}/supply">对应供应链公司 ↗</a></nav><div class="hw-deep-body">${dimensions.map(([key,label,type],i)=>`<section class="hw-deep-dimension" id="hw-dimension-${key}"><div class="eyebrow">${String(i+1).padStart(2,'0')} / ${type}</div><h3>${label}</h3><p class="hw-deep-summary">${esc(p.analysis[key])}</p>${d.dimensions[key].map(b=>window.SupplyChainApp.blockHTML(b,d.sources)).join('')}${key==='supplyChain'?`<a class="hw-deep-supply-link" href="#hardware/product/${p.id}/supply">查看本产品对应的供应链公司 →</a>`:''}</section>`).join('')}<section class="hw-deep-source-list"><h3>深度分析引用资料</h3><ol class="sc-source-list">${d.sources.map(s=>`<li><a href="${url(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.title)} ↗</a><p>${esc(s.note)}</p></li>`).join('')}</ol></section></div></div>`;
  }
  function frameSpecifications(p) {
    const f=p.frame;
    if(!f) return '';
    const facts=[['形态',data.frameKinds[f.kind]],...(f.model?[['型号',f.model]]:[]),['屏幕',f.screen],['外观与摆放',f.design],['导入与分享',f.sharing],['服务与订阅',f.subscription]];
    return `<section class="hw-frame-specs"><h2>相框规格</h2><dl>${facts.map(([label,value])=>`<div><dt>${label}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl></section>`;
  }
  function frameChannels(links) {
    const {checkedAt, official, channels, oem}=links;
    const list=(items,summary)=>`<ul>${items.map(item=>`<li>${externalLink(item.url,item.title)}${summary(item)}<p>${esc(item.note)}</p></li>`).join('')}</ul>`;
    return `<section class="hw-frame-channels" id="hw-channels" aria-labelledby="hw-channels-title">
      <h2 id="hw-channels-title">官网与销售渠道</h2><p>核查 ${esc(checkedAt)}</p>
      <div class="hw-frame-channel-grid"><div><h3>品牌官网</h3>${official.length?list(official,item=>`<small>${item.scope==='model'?'厂商型号资料':'品牌主页'}</small>`):'<p>品牌官网待核查。</p>'}</div>
      <div><h3>消费销售</h3>${channels.length?list(channels,item=>`<small>${esc(item.market)} · ${esc(statusLabels[item.status])}</small>`):'<p>销售渠道待核查。</p>'}</div></div>
      ${oem.length?`<div class="hw-frame-oem"><h3>公版采购线索</h3><p>这些商品可用于比较和询样，供货关系待核实。</p>${list(oem,()=> '')}</div>`:''}
    </section>`;
  }
  function renderProduct(id) {
    const p=data.products.find(p=>p.id===id);
    if(!p){const archived=data.excludedProducts?.find(x=>x.id===id);main.innerHTML=archived?`<div class="page hw-empty"><h1>${esc(archived.name)} 已移入专业档案</h1><p>${esc(archived.reason)}</p><a href="https://github.com/RomanAgent/Roman/blob/main/docs/hardware/${archived.id}.md" target="_blank" rel="noopener noreferrer">查阅历史研究 ↗</a><p><a href="#hardware">返回消费目录 →</a></p></div>`:'<div class="page hw-empty"><h1>未找到这款产品</h1><a href="#hardware">返回产品目录 →</a></div>';return;}
    document.title=`${p.name} · 产品研究 · Roman`;
    const returnCollection=p.frame&&state.collection!=='innovation'?'frames':state.collection;
    const returnLink=`← 返回${directoryName(returnCollection)}`;
    const primaryLink=p.frameLinks?`<a class="button-primary" href="#hardware/product/${p.id}/channels">查看官网与销售渠道 ↓</a>`:`<a class="button-primary" href="${url(p.officialUrl)}" target="_blank" rel="noopener noreferrer">官方产品 / 商店 ↗</a>`;
    main.innerHTML=`<article class="page hw-page hw-detail"><a class="back-link" href="${directoryRoute(returnCollection)}">${returnLink}</a><div class="hw-detail-heading"><div><div class="eyebrow">${esc(categoryName(p.category))} / ${esc(p.brand)}</div><h1>${esc(p.name)}</h1><p>${esc(p.tagline)}</p></div><div class="hw-detail-actions">${primaryLink}<button class="hw-outline" data-hw-toggle-compare="${p.id}">${compared.has(p.id)?'从对比中移除':'加入产品对比'}</button></div></div><div class="hw-detail-meta">${pill(statusLabels[p.status],isAvailable(p))}${pill(aiLabels[p.ai.type])}<span>核查 ${esc(p.checkedAt)} · ${new Set([...p.sources,...(p.deepDive?.sources||[])].map(s=>s.url)).size} 条来源</span><a href="docs/hardware/${p.id}.md" target="_blank">Markdown 阅读版 ↗</a></div>${imageGallery(p)}${p.frameLinks?frameChannels(p.frameLinks):''}${frameSpecifications(p)}<div class="hw-fact-grid"><section><h2>销售与交付 <small>${esc(saleLabels[p.saleMode]||'公开信息')}</small></h2><strong>${esc(p.price.text)}</strong><p>${esc(p.price.note)}</p><p>${esc(p.statusEvidence)}</p><span>${esc(p.regions.join(' / '))}</span></section><section><h2>中国大陆购买 <small>地区核查</small></h2><strong>${esc(chinaLabels[p.china.availability])}</strong><p>${esc(p.china.note)}</p></section><section><h2>AI 实际做什么 <small>厂商披露</small></h2><p>${esc(p.ai.description)}</p><p class="hw-dependency">${esc(p.ai.dependency)}</p></section></div><nav class="hw-detail-nav" aria-label="本页目录"><a href="#hardware/product/${p.id}/analysis">8 维产品分析 ↓</a>${p.deepDive?.supplierLinks?.length?`<a href="#hardware/product/${p.id}/supply">对应供应链公司 ↓</a>`:''}<a href="#hardware/product/${p.id}/structure">${p.images?.some(im=>im.kind==='ai-exploded')?'AI 爆炸与结构示意':'功能分层'} ↓</a><a href="#hardware/product/${p.id}/sources">资料来源 ↓</a></nav><section class="hw-niche"><span class="eyebrow">IS IT A NICHE?</span><h2>${esc(nicheLabels[p.niche.level])}<small>研究判断，非市场份额统计</small></h2><p>${esc(p.niche.reason)}</p></section><section id="hw-analysis" class="hw-analysis-section"><div class="hw-section-header"><span>PRODUCT ANALYSIS / 08</span><h2>逐项拆开看。</h2><p>以下为公开资料基础上的案头分析；不代表实测、访谈或已验证的商业结果。</p></div>${deepAnalysis(p)}</section>${window.SupplyChainApp.productLinks(p)}<section id="hw-structure" class="hw-structure-section"><div class="hw-section-header"><span>FUNCTIONAL ARCHITECTURE</span><h2>从外观，看到可能的组成。</h2><p>概念功能分层示意，非真实拆机或物理爆炸图；不表示实际元件位置、层数、尺寸或 BOM。</p></div>${explodedFigure(p)}</section><section id="hw-sources" class="hw-sources"><div class="hw-section-header"><span>EVIDENCE & LIMITS</span><h2>资料来源与判断边界</h2></div><p class="hw-source-note">厂商资料用于确认产品声明与销售入口，不等于独立性能验证。具体代工厂、完整 BOM、销量与用户留存，未披露的部分不作事实断言。</p><ol>${p.sources.map(s=>`<li><a href="${url(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.title)} ↗</a><span>${s.kind==='official-store'?'官方商店':s.kind==='official-spec'?'官方产品 / 技术资料':s.kind==='product-source'?'产品资料 / 渠道':'第三方资料'}</span><p>${esc(s.note || s.supports.join(' / '))}${s.imageUrl?` <a href="${url(s.imageUrl)}" target="_blank" rel="noopener noreferrer">来源图片 ↗</a>`:''}</p></li>`).join('')}</ol></section><div class="hw-detail-end"><a href="${directoryRoute(returnCollection)}">${returnLink}</a><a href="#hardware/compare">查看产品对比（<span data-compare-count>${compared.size}</span>）→</a></div></article>`;
    const anchor=location.hash.split('/')[3];
    if(anchor?.startsWith('dimension-')) document.getElementById(`hw-${anchor}`)?.scrollIntoView({behavior:'instant'});
    if(['analysis','structure','sources','visuals','supply','channels'].includes(anchor)) document.getElementById(`hw-${anchor}`)?.scrollIntoView({behavior:'instant'});
  }
  function renderCompare() {
    const selected=data.products.filter(p=>compared.has(p.id));
    document.title='产品对比 · Roman';
    const frameFields=selected.some(p=>p.frame)?[
      ['相框形态',p=>data.frameKinds[p.frame?.kind]||'—'],['屏幕',p=>p.frame?.screen||'—'],
      ['外观与摆放',p=>p.frame?.design||'—'],['导入与分享',p=>p.frame?.sharing||'—'],
      ['服务与订阅',p=>p.frame?.subscription||'—'],
    ]:[];
    const fields=[...frameFields,['消费购买方式',p=>saleLabels[p.saleMode]||'以官方渠道为准'],['产品状态',p=>`${statusLabels[p.status]} · ${p.statusEvidence}`],['参考价格',p=>`${p.price.text}；${p.price.note}`],['中国大陆',p=>p.china.note],['AI 能力',p=>p.ai.description],['联网与订阅依赖',p=>p.ai.dependency],['赛道判断',p=>`${nicheLabels[p.niche.level]}：${p.niche.reason}`],...dimensions.map(([key,label])=>[label,p=>p.analysis[key]])];
    main.innerHTML=`<div class="page hw-page">${intro('把差异放在一起看。','最多选择 3 款产品。比较相近场景下的取舍，价格保留原币种，不做跨币种数值排名。')}${tabs('compare')}${selected.length?`<p class="hw-compare-hint">${selected.length===1?'当前仅选择 1 款，可返回目录继续添加。':'横向对比包含销售证据、需求、技术与设计判断。'}<a href="${directoryRoute()}">添加产品 ↗</a></p><div class="hw-comparison-scroll" tabindex="0" aria-label="可横向滚动的产品对比表"><table class="hw-comparison"><caption class="sr-only">AI 智能硬件产品对比</caption><thead><tr><th scope="col">比较维度</th>${selected.map(p=>`<th scope="col">${thumbnail(p,'hw-compare-thumbnail')}<span>${esc(categoryName(p.category))}</span><a href="#hardware/product/${p.id}">${esc(p.name)} ↗</a><button class="hw-text-button" data-hw-remove="${p.id}">移除</button></th>`).join('')}</tr></thead><tbody>${fields.map(([label,get])=>`<tr><th scope="row">${label}</th>${selected.map(p=>`<td>${esc(get(p))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`:`<div class="hw-empty"><h2>先挑选想比较的产品</h2><p>在市场目录中勾选产品右侧的对比框，最多可以放入 3 款。</p><a class="button-primary" href="${directoryRoute()}">${state.collection==='toys'?'去AI玩具目录':state.collection==='frames'?'去智能相框目录':'去产品目录'} →</a></div>`}</div>`;
  }
  function renderMethodology() {
    document.title='研究方法与覆盖范围 · Roman';
    main.innerHTML=`<div class="page hw-page">${intro('知道什么，也记录不知道什么。','目录用于理解产品与市场，不以漂亮的数字代替证据。')}${tabs('methodology')}<div class="hw-methodology"><section><span class="eyebrow">01 / COVERAGE</span><h2>覆盖与收录口径</h2><p>${esc(data.scope)}</p><p>纳入个人、家庭或个人创作者使用的实体设备。智能相框专题同时收录联网与离线数码相框，可按产品资料了解其 AI 能力。个人验配型助听或辅助设备单列渠道；企业专用设备、纯开发板、纯App和普通定时自动化不计入消费目标。</p><p>${esc(data.methodology)}</p>${data.discoveryTarget?.desiredProducts?`<p>扩展研究目标为 ${esc(data.discoveryTarget.desiredProducts)} 款。目前有 ${data.products.filter(isAvailable).length} 款可订购产品，完整档案共 ${data.products.length} 份。数量目标不代表市场总量或已覆盖比例，未核验线索、付费预约和资助申领均不计入可订购数量。</p><p><a href="#hardware/innovations">浏览冷门创新专题 ↗</a></p>`:""}</section><section><span class="eyebrow">02 / STATUS</span><h2>销售状态如何判断</h2><dl><dt>在售</dt><dd>核查地区有官方订购入口或明确购买渠道；不保证所有型号、颜色和地区有库存。</dd><dt>预售 / 延期交付</dt><dd>商家接受订单，但标注预购、backorder 或延后发货；不是现货，交付承诺尚未经独立验证。</dd><dt>待复核</dt><dd>只有产品介绍、库存矛盾、缺货或缺少可核查的购买入口，不计入可购产品数。</dd><dt>付费预约</dt><dd>只获得未来下单机会的可退定金，不构成正式产品订单，也不计入可订购产品数。</dd><dt>资格申请 · 资助发放</dt><dd>设备需经资格审核，通过特定资助计划发放；不能视为向所有人开放的零元零售，也不计入可订购数量。</dd><dt>硬件租赁 / 订阅</dt><dd>实体硬件随公开计划交付，必须说明归还、持续费用与服务条件，不把订阅价当作买断价。</dd><dt>停售</dt><dd>有停止销售或相关服务退出的公开证据，保留为市场观察样本。</dd></dl></section><section><span class="eyebrow">03 / COMPETITION</span><h2>如何回答“是否冷门”</h2><p>不虚构热度或成功概率评分。竞争密集：有成熟替代品与多个明确竞争者；新兴竞争：场景或形态仍在变化；细分专业：用户和任务较窄，通常有交付或技术门槛。</p><p>这些是定性分析，不是市场份额调查。“细分专业”可能意味着小市场、高获客成本或售后压力，不能直接等同于蓝海。</p></section><section><span class="eyebrow">04 / EVIDENCE</span><h2>事实、分析与待验证</h2><p>${esc(data.analysisNote)}</p><p>供应链分析拆分公开芯片、结构件、传感器、组装校准、认证和云服务成本。不以“常见方案”推定某款设备的真实供应商，不伪造拆机或精确 BOM 成本。</p><p>产品图、参考图和AI爆炸示意的归档覆盖情况见产品页。相框还提供所列产品资料或渠道图片入口。图库标明来源，AI图仅用于解释概念结构，不是实物拆机或制造图。需求验证建议后续补充任务访谈、替代方案比较、购买转化、退货原因与使用留存；目前没有这些一手数据。</p></section><section><span class="eyebrow">05 / GAPS</span><h2>尚未穷尽的范围</h2><div class="hw-gap-list">${data.coverageBacklog.map(b=>`<div><h3>${esc(b.category)}</h3><p>${esc(b.note)}</p></div>`).join('')}</div></section><section><span class="eyebrow">06 / REUSE</span><h2>开放阅读与后续更新</h2><p><a href="#supply-chain">供应链公司目录 ↗</a> · <a href="#hardware/scenes">按独立场景比较差异 ↗</a> · <a href="docs/hardware-discovery-log.md" target="_blank">发现线索与筛选记录 ↗</a></p><p>每款产品有稳定链接、核查日期和资料来源。网页、JSON 与 GitHub Markdown 阅读版使用同一份结构化研究内容。当前没有后台自动更新库存。</p><div class="hw-method-links"><a href="content/hardware/catalog.json" download>下载完整研究 JSON ↓</a><a href="https://github.com/RomanAgent/Roman/tree/main/content/hardware" target="_blank" rel="noopener noreferrer">查看研究源文件 ↗</a></div></section></div></div>`;
  }
  function renderInsights(isFrames=false) {
    document.title=`${isFrames?'智能相框市场分析':'市场横向观察'} · Roman`;
    const inline = text => esc(text).replace(/\[([^\]]+)\]\(hardware\/([a-z0-9-]+)\.md\)/g,'<a href="#hardware/product/$2">$1 ↗</a>').replace(/\[([^\]]+)\]\((https:\/\/[^)\s]+)\)/g,(_,label,href)=>`<a href="${url(href.replaceAll('&amp;','&'))}" target="_blank" rel="noopener noreferrer">${label} ↗</a>`).replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>').replace('[返回项目首页](../README.md)','<a href="#home">返回项目首页</a>');
    const content=(isFrames?data.frameInsightsMarkdown:data.insightsMarkdown).split('\n').filter(line=>line.trim()&&!line.startsWith('# ')).map(line=>{
      if(line.startsWith('## ')) return `<h2>${inline(line.slice(3))}</h2>`;
      if(line.startsWith('### ')) return `<h3>${inline(line.slice(4))}</h3>`;
      if(line.startsWith('> ')) return `<blockquote>${inline(line.slice(2))}</blockquote>`;
      return `<p>${inline(line.replace(/^- /,'• '))}</p>`;
    }).join('');
    main.innerHTML=`<div class="page hw-page">${isFrames?intro('智能相框市场分析','比较产品形态、照片分享、定价与持续使用条件。'):intro('从产品目录，回到市场问题。','一组跨产品的观察，以及需要继续用真实用户验证的判断。')}${tabs(isFrames?'frames':'insights')}${isFrames?'<a class="back-link" href="#hardware/smart-frames">← 返回智能相框目录</a>':''}<article class="hw-insights">${content}</article></div>`;
  }
  async function exportFiltered() {
    const selected=getFiltered().map(p=>p.id),filters={...state};
    const button=document.querySelector('[data-hw-action="export"]');if(button){button.disabled=true;button.textContent='正在准备完整研究…';}
    try{
      if(!fullCatalogLoading)fullCatalogLoading=fetch('content/hardware/catalog.json',{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error('读取失败');return r.json();}).catch(e=>{fullCatalogLoading=null;throw e;});
      const full=await fullCatalogLoading,map=new Map(full.products.map(p=>[p.id,p]));const products=selected.map(id=>map.get(id));if(products.some(p=>!p))throw Error('目录版本已更新');
      const isFrames=filters.collection==='frames';
      const scope=isFrames?{scope:full.frameScope,frameKinds:full.frameKinds,coverage:full.frameCoverage}
        :filters.collection==='toys'?{scope:full.toyScope,toyKinds:full.toyKinds,coverage:full.toyCoverage}
        :{scope:full.scope};
      const blob=new Blob([JSON.stringify({checkedAt:full.checkedAt,...scope,filters,products},null,2)],{type:'application/json;charset=utf-8'});
      const objectURL=URL.createObjectURL(blob),link=document.createElement('a');link.href=objectURL;link.download=`roman-${isFrames?'smart-frames':'ai-hardware'}-${full.checkedAt}.json`;link.click();setTimeout(()=>URL.revokeObjectURL(objectURL),1000);
    }catch{const result=document.querySelector('#hw-results-count');if(result)result.textContent='完整研究暂时无法导出，请稍后重试或刷新目录。';}
    finally{if(button?.isConnected){button.disabled=false;button.textContent='导出筛选结果 ↓';}}
  }
  function setCollection(collection, status=collection==='frames'?'all':'available') {
    Object.assign(state, defaultFilters, {collection,status});
  }
  function reset() {
    setCollection(state.collection);
    renderMarket();
    main.querySelector('#hw-search')?.focus();
  }
  function toggleCompare(id,wanted) {
    if(wanted&&compared.size>=3&&!compared.has(id)) return false;
    if(wanted)compared.add(id);else compared.delete(id);
    return true;
  }
  main.addEventListener('error',event=>{
    const img=event.target;
    if(!img.matches?.('[data-frame-image]')) return;
    const thumb=img.closest('.hw-product-thumb-link');
    if(thumb){
      thumb.parentElement.classList.add('hw-no-thumbnail');
      thumb.remove();
    }else img.hidden=true;
  },true);
  main.addEventListener('input',event=>{if(event.target.id==='hw-scene-search'){const q=event.target.value.trim().toLowerCase();let count=0;document.querySelectorAll('[data-scene-text]').forEach(el=>{el.hidden=!el.dataset.sceneText.includes(q);if(!el.hidden)count++;});document.getElementById('hw-scene-empty').hidden=count>0;}if(event.target.id==='hw-search'){state.search=event.target.value;state.page=1;renderList();}});
  main.addEventListener('change',event=>{
    const target=event.target;
    if(target.dataset.hwFilter){state[target.dataset.hwFilter]=target.value;state.page=1;renderList();}
    if(target.dataset.hwPage){state.page=Number(target.value);renderList();document.querySelector('.hw-results').scrollIntoView({behavior:'instant',block:'start'});}
    if(target.dataset.hwCompare){if(!toggleCompare(target.dataset.hwCompare,target.checked)){target.checked=false;const notice=document.querySelector('#hw-compare-notice');if(notice)notice.textContent='最多比较 3 款，请先移除一款。';}else renderTray();}
  });
  main.addEventListener('click',event=>{
    const show=event.target.closest('[data-hw-open-image]');
    if(show)openImage(show.dataset.hwOpenImage,Number(show.dataset.imageIndex));
    const choose=event.target.closest('[data-hw-select-image]');
    if(choose)selectImage(choose.dataset.hwSelectImage,Number(choose.dataset.imageIndex));
    const toyKind=event.target.closest('[data-hw-toykind]');if(toyKind){state.toyKind=toyKind.dataset.hwToykind;state.page=1;renderList();}
    const frameKind=event.target.closest('[data-hw-framekind]');
    if(frameKind){state.frameKind=frameKind.dataset.hwFramekind;state.page=1;renderList();}
    const category=event.target.closest('[data-hw-category]');
    if(category){if(category.dataset.hwCategory==='smart-frames'&&state.collection!=='frames'){location.hash=directoryRoute('frames');return;}if(category.dataset.hwCategory==='ai-toys'&&state.collection!=='toys'){location.hash='#hardware/toys';return;}state.category=category.dataset.hwCategory;state.page=1;renderList();}
    const action=event.target.closest('[data-hw-action]')?.dataset.hwAction;
    if(action==='reset')reset();
    if(action==='export')exportFiltered();
    if(action==='previous-page'||action==='next-page'){state.page+=action==='next-page'?1:-1;renderList();document.querySelector('.hw-results').scrollIntoView({behavior:'instant',block:'start'});}
    if(action==='clear-compare'){compared.clear();document.querySelectorAll('[data-hw-compare]').forEach(e=>e.checked=false);renderTray();}
    const remove=event.target.closest('[data-hw-remove]');
    if(remove){compared.delete(remove.dataset.hwRemove);renderCompare();}
    const toggle=event.target.closest('[data-hw-toggle-compare]');
    if(toggle){const id=toggle.dataset.hwToggleCompare;if(toggleCompare(id,!compared.has(id))){toggle.textContent=compared.has(id)?'从对比中移除':'加入产品对比';document.querySelectorAll('[data-compare-count]').forEach(e=>e.textContent=compared.size);}else{toggle.textContent='已选满 3 款 · 请到对比页移除';}}
  });
  async function render(section,id) {
    const version=++renderVersion;
    main.innerHTML='<div class="page hw-empty" role="status">正在载入市场研究目录…</div>';
    try {
      await load();
      if(version!==renderVersion||!location.hash.startsWith('#hardware'))return;
      if(section==='product'){const p=await loadProduct(id);if(p?.deepDive?.supplierLinks?.length)await window.SupplyChainApp.load();if(version!==renderVersion||!location.hash.startsWith('#hardware'))return;renderProduct(id);}
      else if(section==='compare'){await Promise.all([...compared].map(loadProduct));if(version!==renderVersion||!location.hash.startsWith('#hardware'))return;renderCompare();}
      else if(section==='methodology')renderMethodology();
      else if(section==='insights')renderInsights();
      else if(section==='scenes')renderScenes();
      else if(section==='smart-frames'){
        if(state.collection!=='frames')setCollection('frames');
        if(id==='insights')renderInsights(true);
        else renderMarket();
      }
      else if(section==='status'){setCollection('all',id in statusLabels?id:'available');renderMarket();}
      else {
        const collection=section==='toys'?'toys':section==='innovations'?'innovation':'all';
        if(state.collection!==collection)setCollection(collection);
        renderMarket();
      }
    }catch{if(version===renderVersion&&location.hash.startsWith('#hardware'))main.innerHTML='<div class="page hw-empty"><h1>目录暂时无法加载</h1><p>请稍后刷新，或前往 GitHub 阅读。</p><a href="https://github.com/RomanAgent/Roman/blob/main/docs/hardware-market.md">打开 GitHub 阅读版 ↗</a></div>';}
  }
  return {render};
})();
