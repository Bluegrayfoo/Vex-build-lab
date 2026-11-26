import { useState } from 'react'
import { answerTesterInteraction } from './testersFirebase'

export default function TesterInteraction({ item, now, online }) {
  const [answer, setAnswer] = useState(''), [sending, setSending] = useState(false), [error, setError] = useState('')
  const expired = item.state === 'expired' || item.expiresAt?.toMillis() <= now
  const answered = ['answered', 'resolved'].includes(item.state)
  const disabled = sending || answered || expired || !online
  const approval = item.kind === 'approval'
  const submit = async value => {
    if (disabled || !value.trim()) return
    setSending(true); setError('')
    try { await answerTesterInteraction(item.id, value) } catch (e) { setError(e.message) } finally { setSending(false) }
  }
  return <section className="tester-interaction" aria-label={approval ? 'Approval request' : 'Codex question'}>
    <span className="testers-kicker">{approval ? 'PERMISSION REQUIRED' : 'CODEX HAS A QUESTION'}</span>
    <h3>{item.title}</h3>
    {item.detail && <pre>{item.detail}</pre>}
    {answered ? <p role="status">{approval ? item.answer === 'sandbox_only' ? 'Blocked: approval prompts are off. Codex must stay within the project sandbox.' : item.answer === 'approve_once' ? 'Approved once.' : 'Denied.' : `Your answer: ${item.answer}`}{item.state === 'answered' && ' Sending to Codex…'}</p>
      : expired ? <p role="status">This request expired. {approval ? 'Review the pending approval in the Codex app. No permission was granted here.' : 'Continue in Codex or send a new message.'}</p>
      : approval ? <><p>Applies only to this action. Your choice does not change future permissions.</p><div className="tester-interaction-actions"><button className="testers-primary" disabled={disabled} onClick={() => submit('approve_once')}>Approve once</button><button disabled={disabled} onClick={() => submit('deny')}>Deny</button></div></>
      : <form onSubmit={e => { e.preventDefault(); submit(answer) }}><div className="tester-interaction-options">{item.options?.map(option => <button type="button" key={option} disabled={disabled} aria-pressed={answer === option} onClick={() => setAnswer(option)}>{option}</button>)}</div><textarea aria-label="Answer Codex" value={answer} maxLength={12000} disabled={disabled} placeholder="Type your answer…" rows={2} onChange={e => setAnswer(e.target.value)} /><button className="testers-primary" disabled={disabled || !answer.trim()}>{sending ? 'Sending…' : 'Send answer'}</button></form>}
    {!online && !answered && !expired && <p>The local worker is offline. Answers will be enabled when it reconnects.</p>}
    {error && <p role="alert">{error}</p>}
  </section>
}
