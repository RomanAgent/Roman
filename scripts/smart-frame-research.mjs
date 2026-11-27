import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';

const inputs = new URL('../content/hardware/research/', import.meta.url);

const profiles = {
  wifi: {
    demand: '让异地家庭持续共享近况，降低收件人操作频率',
    user: '送礼人和负责传照片的家人，以及主要看照片的收件人',
    competition: '同价位联网相框、家庭共享相册和闲置平板',
    supply: '显示模组、主板、无线模组、电源与边框，加上应用维护和网络服务。',
    risk: '核对首次配网、邀请撤销、误传删除和断网后已缓存照片能否播放。',
    test: '比较收件人首次开机时长、第二位家人加入的成功率和 30 天持续上传率。',
    niche: 'crowded',
  },
  offline: {
    demand: '在无网络环境播放少量精选图片，避开账号与家庭配网',
    user: '由家人代为挑选照片的用户，以及不方便联网的家庭',
    competition: '低价插卡相框、打印照片和可离线播放的联网相框',
    supply: '显示模组、读卡与媒体解码电路、按键或遥控及电源。',
    risk: '核对存储卡文件系统、手机导出格式、文件数量限制和断电后播放能否恢复。',
    test: '让家人自行完成一次备份、导入和换图，记录误操作及维护用时。',
    niche: 'crowded',
  },
  'e-paper': {
    demand: '以较低更新频率展示照片或艺术，减少常亮屏幕和布线对室内的影响',
    user: '看重纸感、固定构图或挂墙效果，并愿意慢速换图的家庭',
    competition: '高质量打印、其他彩色电子纸设备和哑光 LCD',
    supply: '电子纸模组、对应驱动与色彩映射；供电、充电和外框需按具体尺寸评估。',
    risk: '现场比较自然光与夜间可读性、肤色、换图耗时和供电条件。',
    test: '用人像、暗部和高饱和照片，在实际摆放位置与纸质照片并排测试。',
    niche: 'emerging',
  },
  'art-display': {
    demand: '将大幅艺术或照片常态化展示，并融入墙面布置',
    user: '愿意为装饰、视觉尺寸或电视与相框合用付费的用户',
    competition: '画框电视、独立艺术屏、投影及大型实体装裱',
    supply: '大尺寸显示、表面处理、外框和挂装系统；带作品库的型号另有版权运营。',
    risk: '核对挂架与线缆随附情况，比较长时间艺术模式耗电和作品使用条款。',
    test: '在计划墙面比较反光、线材暴露、站位视角及图片尺寸校对。',
    niche: 'specialist',
  },
  'smart-display': {
    demand: '为已经需要家庭中控、音箱或日历的用户复用一块屏幕',
    user: '使用家庭语音助手或共享日历，也会浏览家庭相册的用户',
    competition: '专用联网相框、闲置平板、其他同生态家庭助手',
    supply: '显示、音频与网络模组；摄像头和隐私开关按型号确定。',
    risk: '检查照片模式持续时间、通知和广告插入、账号授权以及地区服务范围。',
    test: '连续观察一周空闲屏幕，记录照片展示占比和非照片内容出现频率。',
    niche: 'crowded',
  },
  spatial: {
    demand: '给已有二维照片增加可共同观看的立体感',
    user: '愿意尝试空间照片并接受额外导入步骤的家庭和创作者',
    competition: '高端平面相框、立体打印及头显中的空间照片',
    supply: '高像素显示与多视点光学，另需内容转换和相框端播放工具。',
    risk: '检查多人不同站位的重影、观看距离和照片深度转换错误。',
    test: '比较人物、宠物、风景转换效果与多人观看体验，观察新鲜感过后的使用频率。',
    niche: 'specialist',
  },
};

const channelStates = new Set(['on_sale', 'preorder', 'needs_check', 'discontinued', 'reservation']);
const requiredText = value => typeof value === 'string' && value.trim().length > 0;
const httpsUrl = value => URL.canParse(value) && new URL(value).protocol === 'https:';

function verifiedLinks(row, sourceRecords, links, checkedAt) {
  const {official = [], channels = [], oem = [], image} = links || {};
  for (const entries of [official, channels, oem]) {
    assert(Array.isArray(entries) && entries.every(({title, url, note}) =>
      requiredText(title) && httpsUrl(url) && requiredText(note)), `${row.id} 相框渠道资料不完整`);
  }
  assert(official.every(link => ['model', 'brand'].includes(link.scope)), `${row.id} 官网类型无效`);
  assert(channels.every(link => requiredText(link.market) && channelStates.has(link.status)), `${row.id} 零售地区或状态无效`);
  assert(!image || (httpsUrl(image.url) && httpsUrl(image.sourceUrl) && requiredText(image.credit) && requiredText(image.note)), `${row.id} 缺少产品图出处`);

  const previousImage = sourceRecords.find(source => source.imageUrl);
  const photo = links ? image : previousImage && {
    url: previousImage.imageUrl, sourceUrl: previousImage.url, credit: previousImage.title,
    note: '来自对应型号的产品资料。',
  };
  const linkPriority = {on_sale: 0, preorder: 1, reservation: 2, needs_check: 3, discontinued: 4};
  const orderedChannels = [...channels].sort((a,b) => linkPriority[a.status] - linkPriority[b.status]);
  const orderedSites = [...official].sort((a,b) => Number(a.scope==='brand') - Number(b.scope==='brand'));
  return {checkedAt, official: orderedSites, channels: orderedChannels, oem, ...(photo ? {image: photo} : {})};
}

function frameProduct(row, existing, metadata, links) {
  const {id, brand, name, model, market, kind, status, statusNote, price, screen, design, sharing, subscription, insight, sources} = row;
  const profile = profiles[kind];
  const checkedAt = row.checkedAt || metadata.frameCheckedAt;
  assert(profile && Object.hasOwn(metadata.frameKinds, kind), `${id} 相框形态无效`);
  assert([brand, name, statusNote, screen, design, sharing, insight].every(value => typeof value === 'string' && value.trim()), `${id} 缺少相框资料`);
  assert(Array.isArray(market) && market.length && market.every(region => typeof region === 'string' && region.trim()), `${id} 缺少销售地区`);
  assert(/^\d{4}-\d{2}-\d{2}$/.test(checkedAt), `${id} 缺少核查日期`);
  if (price) assert(Number.isFinite(price.amount) && price.amount > 0 && /^[A-Z]{3}$/.test(price.currency) && price.note, `${id} 缺少价格依据`);
  assert(Array.isArray(sources) && sources.length && sources.every(source =>
    source.title && source.note && new URL(source.url).protocol === 'https:' &&
    (!source.imageUrl || new URL(source.imageUrl).protocol === 'https:')), `${id} 缺少有效来源`);

  const sourceRecords = sources.map(({title, url, note, kind: sourceKind, imageUrl}, index) => ({
    title, url, note, kind: sourceKind || 'product-source', ...(imageUrl ? {imageUrl} : {}),
    supports: index === 0 ? ['status', 'technology'] : ['technology'],
  }));
  const frame = {
    kind, ...(model ? {model} : {}), screen, design, sharing,
    subscription: subscription || '基础功能与增值服务的收费条件以所列型号资料为准。',
    insight,
    ...(price ? {priceAmount: price.amount, currency: price.currency} : {}),
  };
  const frameLinks = verifiedLinks(row, sourceRecords, links, metadata.frameEvidenceCheckedAt || checkedAt);
  const chinaAvailable = market.includes('中国大陆') && ['on_sale', 'preorder'].includes(status);
  const ai = row.ai || existing?.ai || {
    type: 'undisclosed', description: '所列资料中的 AI 能力待核实。', dependency: sharing,
  };
  const analysis = {
    demand: `需求假设。主要任务是${profile.demand}。本型号的取舍是${insight}`,
    userProfile: `潜在用户包括${profile.user}。实际适配度取决于以下内容入口及维护方式。${sharing}`,
    competition: `可与${profile.competition}比较。主要差异可从显示规格与内容入口观察。${screen} ${sharing}`,
    supplyChain: `按功能推断涉及${profile.supply} 本型号实际供应商及 BOM 成本未披露。`,
    technology: `显示规格为${screen} 内容路径为${sharing}`,
    aesthetics: `外观与摆放。${design} 展示效果可沿所列屏幕规格对照实际观看位置。`,
    risks: `本型号销售证据显示，${statusNote} 使用上可优先核验以下事项。${profile.risk}`,
    opportunity: `差异化判断。${insight} 可用以下方式验证。${profile.test}`,
    ...existing?.analysis,
    ...row.analysis,
  };
  const priceText = price
    ? price.text || `${price.currency} ${new Intl.NumberFormat('en-US', {maximumFractionDigits: 2}).format(price.amount)}`
    : '暂无可核价格';
  return {
    ...existing, id, brand, name,
    category: existing && ['smart-display', 'spatial'].includes(kind) ? existing.category : 'smart-frames',
    frame, frameLinks, tagline: row.tagline || existing?.tagline || insight,
    officialUrl: frameLinks.official.find(link=>link.scope==='model')?.url || frameLinks.channels[0]?.url || sources[0].url,
    status, statusEvidence: statusNote, regions: market,
    china: existing?.china || {
      availability: chinaAvailable ? 'domestic' : 'unclear',
      note: chinaAvailable ? statusNote : market.includes('中国大陆') ? '有中国大陆型号线索，付款和交付情况待复核。' : '已核查所列市场，中国大陆购买和服务条件待确认。',
    },
    price: {text: priceText, note: price?.note || '所列来源未提供本轮可核实的整机价格。'},
    ai, highlights: [...(existing?.highlights || []), metadata.frameKinds[kind], model, screen, design].filter(Boolean),
    analysis,
    niche: existing?.niche || {level: profile.niche, reason: `可对照${profile.competition}。 ${insight}`},
    architecture: existing?.architecture || [
      {name: '显示', detail: screen, evidence: 'source'},
      {name: '内容入口', detail: sharing, evidence: 'source'},
      {name: '机身及摆放', detail: design, evidence: 'source'},
    ],
    sources: [...sourceRecords, ...(existing?.sources || []).filter(old => !sources.some(source => source.url === old.url))],
    checkedAt, audience: existing?.audience || 'consumer',
    saleMode: status === 'reservation' ? 'reservation' : status === 'preorder' ? 'preorder' : 'retail',
  };
}

export function addSmartFrames(products, metadata) {
  const files = readdirSync(inputs).sort();
  const readRows = pattern => files.filter(name => pattern.test(name)).flatMap(name => JSON.parse(readFileSync(new URL(name, inputs), 'utf8')));
  const frames = readRows(/^smart-frames-.+\.json$/);
  const linkRows = readRows(/^smart-frame-links-.+\.json$/);
  const linkMap = new Map(linkRows.map(row => [row.id, row]));
  assert(linkMap.size === linkRows.length, '重复智能相框渠道 ID');
  const base = new Map(products.map(product => [product.id, product]));
  assert(base.size === products.length, '重复硬件产品 ID');
  const ids = new Set();
  for (const row of frames) {
    assert(row.id && !ids.has(row.id), `重复相框产品 ID ${row.id}`);
    ids.add(row.id);
    base.set(row.id, frameProduct(row, base.get(row.id), metadata, linkMap.get(row.id)));
  }
  assert(linkRows.every(row => ids.has(row.id)), '相框渠道资料对应未知型号');
  return [...base.values()];
}
