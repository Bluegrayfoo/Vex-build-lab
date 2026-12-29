// Shared policy for the local moderation worker and admin UI. No automatic removals.
export const MODERATION_ROOTS=['users','organizations','gallery','exercises','featureCards','changelog','rateFormResponses','issues','testerMessages','roboCoachRequests','storeHolds','storePrices','accessRequests']
const userCollections=new Set(['projects','notebooks','notebookResponses','sharedProjects'])
const classCollections=new Set(['messages','whiteboard','meetings','featureCards','classFiles','classPosts','classResources','classTasks','classWork','notebooks','members'])
export function moderationTarget(path){
 const p=path.split('/');if(p.length%2||p.some(v=>!v||v==='.'||v==='..'))return null
 if(p[0]==='users'){
  if(p.length===2)return {kind:'Profile',removable:false}
  if(!userCollections.has(p[2]))return null
  if(p.length!==4)return null
  return {kind:{projects:'Project',notebooks:p[3].startsWith('doc-')?'Document':'Notebook',notebookResponses:'Notebook response',sharedProjects:'Project share'}[p[2]],removable:p[2]!=='sharedProjects'}
 }
 if(p[0]==='organizations'){
  if(p.length===2)return {kind:'Classroom',removable:false}
  if(!classCollections.has(p[2]))return null
  if(p.length===6&&p[2]==='classPosts'&&p[4]==='replies')return {kind:'Reply',removable:true}
  if(p.length===6&&p[2]==='classWork'&&p[4]==='submissions')return {kind:'Work submission',removable:true}
  if(p.length===6&&p[2]==='meetings'&&p[4]==='messages')return {kind:'Call chat',removable:true}
  if(p.length!==4)return null
  return {kind:{messages:'Chat',whiteboard:'Board',meetings:'Call',featureCards:'Feature card',classFiles:'File',classPosts:'Post',classResources:'Resource',classTasks:'Plan',classWork:'Assignment',notebooks:p[3].startsWith('doc-')?'Document':'Notebook',members:'Member profile'}[p[2]],removable:!['members','meetings'].includes(p[2])}
 }
 if(p.length!==2||!MODERATION_ROOTS.includes(p[0]))return null
 return {kind:{gallery:'Gallery project',exercises:'Exercise',featureCards:'Feature card',changelog:'Changelog',rateFormResponses:'Form response',issues:'Issue report',testerMessages:'Tester chat',roboCoachRequests:'RoboCoach request',storeHolds:'Store request',storePrices:'Store listing',accessRequests:'Sign-in request'}[p[0]],removable:!['storeHolds','storePrices','accessRequests'].includes(p[0])}
}
const textKeys=/^(name|title|text|body|content|description|message|rawMessage|note|notes|quickNote|label|caption|instructions|answer|feedback|today|nextTime|prompt|code|source|script|python|username|authorName|ownerUsername|projectName|reason|error|response|result|comment|html|value|input|output|markdown|goal|subject|filename|summary|task|fileContent)$/i
const privateKeys=/password|token|secret|credential|inviteHash|email|phone/i
export function moderationSummary(data){
 const texts=[],seen=new Set(),media=new Set();let truncated=false,chars=0
 function walk(value,key='',depth=0){
  if(depth>22||privateKeys.test(key))return
  if(typeof value==='string'){
   if(/^data:(image|video|audio)\//i.test(value)){media.add('image/audio/video');return}
   if(/^https?:\/\//i.test(value)&&/url|src|image|video|audio|preview|background/i.test(key)){media.add('linked media');return}
   if(['data','build','projectData'].includes(key)&&value.startsWith('{')){try{walk(JSON.parse(value),'',depth+1)}catch{media.add('encoded project data')};return}
   if(textKeys.test(key)&&value.trim()){
    const unique=`${key}: ${value}`;if(seen.has(unique))return;seen.add(unique)
    if(chars>=24000){truncated=true;return}
    const text=value.slice(0,24000-chars);chars+=text.length;texts.push(`${key}: ${text}`);if(text.length<value.length)truncated=true
   }
  }else if(Array.isArray(value)){if(key==='placed'||key==='items')media.add('3D build');for(const v of value)walk(v,key,depth+1)}
  else if(value&&typeof value==='object')for(const [k,v]of Object.entries(value).sort(([a],[b])=>Number(['placed','items'].includes(a))-Number(['placed','items'].includes(b))))walk(v,k,depth+1)
 }
 walk(data)
 const excerpt=texts.join('\n').slice(0,24000)
 const flags=[]
 if(/\b(kill yourself|kys|i will kill you|i'll kill you)\b/i.test(excerpt))flags.push('Threat or harassment phrase — review context')
 if(/\b(porn|nudes|naked photos|sexual|suck my dick|suck my cock)\b/i.test(excerpt))flags.push('Sexual-content wording — review context')
 if(/\b(fuck|shit|bitch|asshole)\b/i.test(excerpt))flags.push('Strong language — review context')
 return {excerpt,flags,media:[...media],truncated}
}
export function canonical(value){if(Array.isArray(value))return value.map(canonical);if(value&&typeof value==='object')return Object.fromEntries(Object.keys(value).sort().map(k=>[k,canonical(value[k])]));return value}
