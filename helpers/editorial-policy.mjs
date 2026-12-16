import { internalLinkDestination } from './internal-link-destinations.mjs';
import inserts from './editorial-inserts.json' with {type:'json'};
// Explicit September 24 author approvals and presentation decisions. Apply after
// CMS composition so an older published snapshot cannot undo these corrections.
export function applyEditorialPolicy(html, pathname, records = inserts) {
 if(!html)return html;
 // Public contributions are retired in both preview and production, including old CMS snapshots.
 html=html.replace(/<div\b[^>]*class="[^"]*\bshare-card\b[^"]*"[^>]*>[\s\S]*?<\/form>\s*<\/div>/gi,'');
 html=html.replace(/<form\b[^>]*data-share-form[\s\S]*?<\/form>/gi,'');
 html=html.replace(/<div\b[^>]*class="[^"]*\bshare-card\b[^"]*"[^>]*>(?:(?!<\/div>)[\s\S])*?<\/div>/gi,'');

 // October 3 approved title cleanup, including navigation and related cards
 // retained inside older Story Room page snapshots. Body headings are unchanged.
 html=html.replaceAll('Letting Go: Caring Without Carrying','Letting Go')
  .replaceAll('Boundaries: Reclaiming Your Life','Setting Boundaries')
  .replaceAll('Surrendering the Unwinnable Battle','Surrender')
  .replace(/Who Am I Behind the Mask(?!\?)/g,'Who Am I Behind the Mask?');
 // The imported CMS card label predates the shorter, unchanged article title.
 // Match the old label above instead of overriding future CMS title decisions.

 const path=pathname||html.match(/<link\b[^>]*rel="canonical"[^>]*href="https?:\/\/[^/]+([^"?]+)/i)?.[1];
 // Do not advertise legacy topic essays that are awaiting a 2.0 rewrite.
 // The old Topics hub loses those cards; prose links use published alternatives.
 if(path==='/topics/')html=html.replace(/<a\b[^>]*class="[^"]*theme-index-card[^"]*"[^>]*>[\s\S]*?<\/a>/gi,card=>/href="\/(?:topics|themes)\/(?:higher-power|focus-on-yourself|the-disease)\/"/.test(card)?'':card);
 html=html.replace(/<a\b([^>]*?)href=(["'])([^"']+)\2([^>]*)>([\s\S]*?)<\/a>/gi,(all,before,quote,href,after,label)=>{
  let url;try{url=new URL(href,'https://dailypaths.org');}catch{return all;}
  if(!['dailypaths.org','www.dailypaths.org','daily-paths-soft-daylight.nealw98.chatgpt.site'].includes(url.hostname))return all;
  const replacement=internalLinkDestination(url.pathname,'',path);
  if(replacement===undefined)return all;
  if(replacement===null)return label;
  // A different page cannot inherit an anchor from the legacy essay.
  if(url.pathname.startsWith('/october-31'))label=label.replace(/The Intimacy of Transparency/gi,'Afraid I Did It Wrong');
  return '<a'+before+'href='+quote+replacement+url.search+quote+after+'>'+label+'</a>';
 });
 // Story Room text replaced an inherited member-insight grid in this article.
 // Keep approved prose and inserts, but discard the old card/truncation behavior.
 if(['/articles/who-am-i-behind-the-mask/','/topics/self-worth/'].includes(path)){
  html=html.replace(/(<article\b[^>]*class="[^"]*rd-article[^"]*"[^>]*>)([\s\S]*?)(<\/article>)/i,(_,open,body,close)=>{
   if(body.includes('data-mask-prose'))return open+body+close;
   body=body.replace(/<button\b[^>]*data-insight-read-more[^>]*>[\s\S]*?<\/button>/gi,'');
   body=body.replace(/\sdata-insight-(?:grid|card-text|read-more)(?:="[^"]*")?/gi,'');
   body=body.replace(/\saria-label="Member insights[^"]*"/gi,'');
   body=body.replace(/<(p|h2|h3|div|section|aside)\b[^>]*>/gi,tag=>tag.replace(/\sclass="([^"]*)"/i,(_,classes)=>{
    const retired=new Set(['eyebrow','share-heading','share-prompt','sd-small','section--md','insight-grid','insight-card','insight-card-text','truncated','insight-card-attribution','panel-outlined','share-card']);
    const kept=classes.split(/\s+/).filter(c=>!retired.has(c)&&!(c==='pull-quote'&&/^<p\b/i.test(tag)&&/data-cms-block=/.test(tag)));
    return kept.length?' class="'+kept.join(' ')+'"':'';
   }));
   return open+'<div class="prose-reading" data-mask-prose>'+body+'</div>'+close;
  });
 }
 // October 1 approved Worry Loop artwork: keep the imported transcript in sync.
 if(['/articles/letting-go/','/topics/letting-go/'].includes(path)){
  html=html.replace(/(<div class="visually-hidden">)([\s\S]*?)(<\/div>)/g,(all,open,text,close)=>
   text.includes('The Worry Loop.')?open+text.replaceAll('Scanning the future','Scanning for problems').replaceAll('Reviewing the past','Regretting the past').replaceAll('Taking responsibility','Creating expectations')+close:all);
 }
 // Story Room's saved copies carry two heading/spacing flaws that search engines read literally: a missing space in the
 // app band ("yourself,<br>" reads as "yourself,every"), and h5 labels that skip heading levels. Fix them wherever they appear.
 html=html.replace(/Make room for yourself,<br>/g,'Make room for yourself, <br>').replace(/<h5>([\s\S]*?)<\/h5>/g,'<p class="rope-row-title">$1</p>');
 // The Power of Saying No is not written yet. Story Room's saved copy of The Line I Kept Moving still lists it as a
 // "Coming soon" recommendation, so take the card out wherever it appears; this does nothing once the saved copy is edited.
 html=html.replace(/<article\b[^>]*>(?:(?!<\/article>)[\s\S])*?The Power of Saying No(?:(?!<\/article>)[\s\S])*?<\/article>/gi,'');
 // Published CMS snapshots also receive the current shared Home navigation.
 if(path && path !== '/') {
  html=html.replace(/(<nav\b[^>]*(?:class="site-nav"|aria-label="Mobile navigation")[^>]*>)([\s\S]*?)(<\/nav>)/gi, (all,open,links,close)=>{
   if(/>Home<\//.test(links))return all;
   const home=open.includes('Mobile navigation')
    ? '<a href="/" class="mobile-menu-row"><span class="mobile-menu-label">Home</span></a>'
    : '<a href="/" class="nav-link">Home</a>';
   return open+home+links+close;
  });
 }
 // Retire app overview links and top-level app navigation in older CMS snapshots.
 html=html.replace(/<p>\s*<a\b[^>]*data-app-overview-link[^>]*>[\s\S]*?<\/a>\s*<\/p>/gi,'');
 html=html.replace(/<a\b[^>]*(?:class="[^"]*(?:header-cta|mobile-menu-cta)[^"]*"|href="\/app\/")[^>]*>[\s\S]*?<\/a>/gi,'');
 // Restore the live February 27 address in older CMS links, without a redirect.
 html=html.replaceAll('/february-27-i-cannot-do-everything/','/february-27-i-cant-do-everything/');
 html=html.replaceAll('/september-25-vision-and-improvement/','/september-25/');
 const authorPaths=['/articles/voices-from-the-grave/','/articles/the-line-i-kept-moving/'];
 const description='Finding help when someone else’s drinking is affecting your life.';
 if(authorPaths.includes(path)){
  html=html.replaceAll('Jeff J.','Lance W').replaceAll('Jeff’s story','Lance’s story');
  if(!/class="story-byline"/.test(html))html=html.replace(/(<article\b[^>]*class="[^"]*rd-article[^\"]*"[^>]*>)/i,'$1<p class="story-byline">By Lance W</p>');
  html=html.replace(/<meta\b(?=[^>]*(?:name|property)="(?:author|article:author)")[^>]*>/gi,'');
  html=html.replace('</head>','<meta name="author" content="Lance W">\n</head>');
 }
 if(path==='/guides/finding-help/'){
  html=html.replace(/(<p\b[^>]*class="photo-hero-sub"[^>]*>)[\s\S]*?<\/p>/i,'$1'+description+'</p>');
  html=html.replace(/<meta\b(?=[^>]*(?:name|property)="(?:description|og:description|twitter:description)")[^>]*>/gi,tag=>tag.replace(/content="[^"]*"/,`content="${description}"`));
 }
 if(authorPaths.includes(path)||path==='/guides/finding-help/')html=html.replace(/(<script\b[^>]*type="application\/ld\+json"[^>]*>)([\s\S]*?)(<\/script>)/gi,(all,open,json,close)=>{
  try{const data=JSON.parse(json);const walk=value=>{if(!value||typeof value!=='object')return;if(['Article','BlogPosting','WebPage'].some(t=>[].concat(value['@type']||[]).includes(t))){if(authorPaths.includes(path))value.author={'@type':'Person',name:'Lance W'};if(path==='/guides/finding-help/')value.description=description;}Object.values(value).forEach(v=>Array.isArray(v)?v.forEach(walk):walk(v));};walk(data);return open+JSON.stringify(data).replaceAll('<','\\u003c')+close;}catch{return all;}
 });
 const plain=s=>s.replace(/<[^>]+>/g,' ').replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(+n)).replace(/&(amp|lt|gt|quot|apos|nbsp);/g,(_,n)=>({amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' '})[n]).replace(/\s+/g,' ').trim();
 html=html.replace(/<(aside|section)\b[^>]*class="[^"]*(?:boundary-insert--preparation|voices-practice|dp-text-panel--story)[^"]*"[^>]*>[\s\S]*?<\/\1>/gi,block=>{
  const item=records.find(item=>item.key===plain(block));if(!item)return block;
  const alt=item.alt.replaceAll('&','&amp;').replaceAll('"','&quot;');
  return `<figure class="story-insert editorial-vector"><button type="button" data-story-insert aria-label="Enlarge ${alt}"><img src="/assets/inserts/${item.name}.svg" alt="${alt}" width="${item.width}" height="${item.height}" loading="lazy"></button><div class="story-insert-transcript">${block}</div></figure>`;
 });
 html=html.replace(/<details\b[^>]*class="story-insert-text"[^>]*>[\s\S]*?<\/details>/gi,block=>block.replace(/<details[^>]*>/,'<div class="story-insert-transcript">').replace(/<summary>[\s\S]*?<\/summary>/,'').replace('</details>','</div>'));
 html=html.replaceAll('Four reflections on boundaries and self-worth. Complete text follows.','Four reflections on boundaries and self-worth.');
 // Retire older per-page handlers; one dialog now handles all informational art.
 html=html.replace(/<script\b[^>]*src="[^\"]*\/js\/(?:boundaries|surrender)\.js[^\"]*"[^>]*><\/script>/gi,'');
 if(!html.includes('src="/js/inserts.js'))html=html.replace('</body>','<script src="/js/inserts.js?v=20260924" defer></script>\n</body>');
 if(!html.includes('href="/css/inserts.css'))html=html.replace('</head>','<link rel="stylesheet" href="/css/inserts.css?v=20260924">\n</head>');
 // Keep "Al-Anon" on one line in headings and titles (no "Al- / Anon" breaks).
 html=keepAlAnonTogether(html);
 return html;
}

// Small corrections Neal asked for in approved Story Room prose. They run after
// the approved article is restored, so they reach the published text itself.
// Each one is a no-op once the same fix is made in the Story Room.
export const TEXT_CORRECTIONS = {
  '/articles/the-line-i-kept-moving/': [['alongside Jeff’s story', 'alongside Lance’s story']],
  '/articles/understanding-the-disease/': [['<p>of us grew up thinking', '<p>Many of us grew up thinking']],
  // Dec 16 review: the Step essay already opens with the Step's wording as a quote,
  // so the first paragraph doesn't repeat it.
  '/steps/al-anon-step-2-hope/': [[' Step Two states that we <strong>Came to believe that a Power greater than ourselves could restore us to sanity</strong>.', '']],
  '/steps/al-anon-step-10-growth/': [[' Step Ten states that we <strong>"Continued to take personal inventory and when we were wrong promptly admitted it"</strong>.', '']],
  // Dec 16 review: the guide's own "Step 1-5" read like the Twelve Steps; number them plainly.
  '/guides/boundaries/': [
    [/(<h3\b[^>]*>)Step ([1-5]): /g, '$1$2. '],
    // Dec 16: the Story Room edit of Dec 15 left the checklist and the safety note as
    // plain text; set them back in their boxes (only when they are not boxed already).
    [/(<h3 id="before-you-state-your-boundary">[\s\S]*?<\/h3>\s*<ul>[\s\S]*?<\/ul>)/, '<aside class="boundary-insert boundary-insert--preparation" aria-labelledby="before-you-state-your-boundary">$1</aside>'],
    [/(<h3 id="when-safety-is-at-risk">[\s\S]*?<\/h3>[\s\S]*?)(?=<h3\b)/, '<aside class="dp-text-panel dp-text-panel--safety" aria-labelledby="when-safety-is-at-risk">$1</aside>\n'],
  ],
};
export function correctPublishedText(html, pathname, corrections = TEXT_CORRECTIONS) {
  for (const [from, to] of corrections[pathname] || []) html = from instanceof RegExp ? html.replace(from, to) : html.replaceAll(from, to);
  return html;
}

export function keepAlAnonTogether(html){
 const body=html.search(/<body\b/i);if(body<0)return html;
 const head=html.slice(0,body),rest=html.slice(body);
 // Text nodes only, never inside script/style/textarea or tag attributes.
 const parts=rest.split(/(<script\b[\s\S]*?<\/script>|<style\b[\s\S]*?<\/style>|<textarea\b[\s\S]*?<\/textarea>|<[^>]+>)/i);
 for(let i=0;i<parts.length;i++){if(i%2===0&&parts[i].includes('Al-Anon')&&parts[i-1]!=='<span class="dp-nw">')parts[i]=parts[i].replace(/Al-Anon/g,'<span class="dp-nw">Al-Anon</span>');}
 return head+parts.join('');
}
