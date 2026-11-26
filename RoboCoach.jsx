import {useRef,useState,useEffect} from 'react'
import './RoboCoach.css'

// Preserve the exact sentence order; part references are structured tokens, not a separate attachment list.
export function readCoachPrompt(root){
 const tokens=[]
 const text=value=>{if(!value)return;const last=tokens.at(-1);if(last?.type==='text')last.text+=value;else tokens.push({type:'text',text:value})}
 function visit(node){
  if(node.nodeType===3){text(node.textContent);return}
  if(node.dataset?.partId){tokens.push({type:'part',partId:node.dataset.partId});return}
  if(node.nodeName==='BR'){text('\n');return}
  for(const child of node.childNodes)visit(child)
  if(['DIV','P'].includes(node.nodeName)&&node!==root)text('\n')
 }
 visit(root);return tokens
}

export default function RoboCoach({parts,selectedIds,onClose,onRequest,disabled=false}){
 const editor=useRef(null),caret=useRef(null),cancel=useRef(null)
 const [picker,setPicker]=useState(false),[query,setQuery]=useState(''),[messages,setMessages]=useState([]),[busy,setBusy]=useState(false)
 useEffect(()=>()=>cancel.current?.abort(),[])
 const log=useRef(null)
 useEffect(()=>{if(log.current)log.current.scrollTop=log.current.scrollHeight},[messages,busy])
 const saveCaret=()=>{const selection=window.getSelection();if(selection.rangeCount&&editor.current?.contains(selection.anchorNode))caret.current=selection.getRangeAt(0).cloneRange()}
 const insert=part=>{
  const root=editor.current;root.focus()
  let range=caret.current
  if(!range||!root.contains(range.commonAncestorContainer)){range=document.createRange();range.selectNodeContents(root);range.collapse(false)}
  const chip=document.createElement('span');chip.className='robocoach-part';chip.contentEditable='false';chip.dataset.partId=part.id;chip.textContent=part.name;chip.title=`Part ${part.id}`
  range.deleteContents();range.insertNode(chip);range.setStartAfter(chip);range.collapse(true)
  const space=document.createTextNode(' ');range.insertNode(space);range.setStartAfter(space);range.collapse(true)
  const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);caret.current=range.cloneRange();setPicker(false)
 }
 const send=async()=>{
  const tokens=readCoachPrompt(editor.current)
  if(!tokens.some(t=>t.type==='part'||t.text.trim())||busy||cancel.current)return
  const missing=tokens.find(t=>t.type==='part'&&!parts.some(p=>p.id===t.partId))
  if(missing){setMessages(m=>[...m,{role:'coach',text:'Stopped: a referenced part was removed. Replace its reference before sending.'}]);return}
  if(JSON.stringify(tokens).length>12000){setMessages(m=>[...m,{role:'coach',text:'Please shorten your prompt.'}]);return}
  const text=tokens.map(t=>t.type==='text'?t.text:`[${parts.find(p=>p.id===t.partId)?.name}]`).join('')
  const conversation=messages.slice(-20).map(m=>({role:m.role==='you'?'user':'assistant',text:m.text,...(m.tokens?{tokens:m.tokens}:{})}))
  setMessages(m=>[...m,{role:'you',text,tokens}]);setBusy(true);cancel.current=new AbortController()
  try{const response=await onRequest(tokens,cancel.current.signal,conversation);setMessages(m=>[...m,{role:'coach',text:response}]);editor.current.replaceChildren();caret.current=null}
  catch(error){setMessages(m=>[...m,{role:'coach',text:error.name==='AbortError'?'Stopped. No pending actions will be applied.':`Stopped: ${error.message}`}])}
  finally{setBusy(false);cancel.current=null}
 }
 const available=parts.filter(p=>!p.ghost&&p.name.toLowerCase().includes(query.toLowerCase())).sort((a,b)=>Number(selectedIds.includes(b.id))-Number(selectedIds.includes(a.id)))
 return <section className="robocoach" role="dialog" aria-label="RoboCoach" onKeyDown={e=>e.stopPropagation()} onPointerDown={e=>e.stopPropagation()}><header><strong>RoboCoach</strong><button aria-label="Close RoboCoach" disabled={busy} onClick={onClose}>×</button></header><div ref={log} className="robocoach-messages" role="log" aria-live="polite">{!messages.length&&<p>Describe what to build or change. Insert a part reference exactly where you mean it in your sentence. Build mechanisms with measured holes, pins, shafts, beams, and gears using the workspace tools. Changes are checked together before applying; an impossible connection stops the request.</p>}{messages.map((m,i)=><p key={i}><b>{m.role==='you'?'You':'RoboCoach'}</b><br/>{m.text}</p>)}{busy&&<p>Planning and checking the assembly…</p>}</div><div ref={editor} className="robocoach-editor" contentEditable={!busy} suppressContentEditableWarning role="textbox" aria-label="Message RoboCoach" aria-multiline="true" onKeyUp={saveCaret} onMouseUp={saveCaret} onBlur={saveCaret} onPaste={e=>{e.preventDefault();document.execCommand('insertText',false,e.clipboardData.getData('text/plain'))}}/><footer><button disabled={busy} onMouseDown={e=>e.preventDefault()} onClick={()=>{saveCaret();setPicker(!picker)}}>Insert part</button>{busy?<button onClick={()=>cancel.current?.abort()}>Stop</button>:<button disabled={disabled} onClick={send}>Send</button>}</footer>{picker&&<div className="robocoach-picker"><input aria-label="Find part to reference" placeholder="Find a part in this build…" value={query} onChange={e=>setQuery(e.target.value)}/>{available.map(p=><button key={p.id} onClick={()=>insert(p)}>{p.name}<small>{selectedIds.includes(p.id)?'Selected · ':''}{p.id.slice(0,8)}</small></button>)}{!available.length&&<p>No matching parts in this build.</p>}</div>}</section>
}
