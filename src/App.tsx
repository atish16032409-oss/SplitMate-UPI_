import { useEffect, useId, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { balances, categories, equalSplit, money, parseRupees, simplify, upiLink, validateExpense, validateMember,
  type AppState, type Category, type Expense } from './domain'
import { loadState, readBackup, saveState } from './storage'

type Page = 'Overview' | 'Expenses' | 'Members' | 'Settle up'
type Modal = 'member' | 'expense' | 'group' | null
const pages: Page[] = ['Overview', 'Expenses', 'Members', 'Settle up']
const symbols: Record<Page, string> = { Overview: '◫', Expenses: '▤', Members: '♧', 'Settle up': '⇄' }
const today = () => {
  const d = new Date()
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-')
}
const id = () => crypto.randomUUID()
const message = (e: unknown) => e instanceof Error ? e.message : 'Something went wrong.'
function ModalBox({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])
  return <dialog ref={ref} onCancel={close} aria-labelledby={titleId} className="modal">
    <div className="flex items-center justify-between gap-4"><h2 id={titleId}>{title}</h2>
      <button type="button" className="icon-button" aria-label="Close dialog" onClick={close}>×</button></div>
    {children}
  </dialog>
}
export default function App() {
  const [state, setState] = useState<AppState>(loadState)
  const [page, setPage] = useState<Page>('Overview')
  const [modal, setModal] = useState<Modal>(null)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [split, setSplit] = useState<'equal' | 'custom'>('equal')
  const [selected, setSelected] = useState<string[]>([])
  const fileRef = useRef<HTMLInputElement>(null)
  const net = useMemo(() => balances(state.members, state.expenses), [state.members, state.expenses])
  const transfers = useMemo(() => simplify(net), [net])
  const name = (memberId: string) => state.members.find(m => m.id === memberId)?.name ?? 'Unknown'
  useEffect(() => {
    if (!saveState(state)) setNotice('Browser storage is unavailable. Export a backup to keep your changes.')
    document.documentElement.classList.toggle('dark', state.theme === 'dark')
  }, [state])
  function open(kind: Modal) {
    setError('')
    setSplit('equal')
    setSelected(state.members.map(m => m.id))
    setModal(kind)
  }
  function submitMember(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const memberName = String(f.get('name')).trim()
    const upiId = String(f.get('upi') ?? '').trim()
    try {
      validateMember(memberName, upiId, state.members)
      const member = { id: id(), name: memberName, ...(upiId ? { upiId } : {}) }
      setState(s => ({ ...s, members: [...s.members, member] }))
      setModal(null); setNotice('Member added.')
    } catch (err) { setError(message(err)) }
  }
  function submitExpense(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    try {
      const total = parseRupees(String(f.get('total')))
      const shares = split === 'equal' ? equalSplit(total, selected) :
        selected.map(memberId => ({ memberId, amount: parseRupees(String(f.get('share-' + memberId))) }))
      const expense: Expense = { id: id(), description: String(f.get('description')).trim(),
        category: String(f.get('category')) as Category, date: String(f.get('date')),
        payerId: String(f.get('payer')), total, shares }
      validateExpense(expense, state.members)
      setState(s => ({ ...s, expenses: [expense, ...s.expenses] }))
      setModal(null); setNotice('Expense added.')
    } catch (err) { setError(message(err)) }
  }
  function exportData() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' }))
    const a = document.createElement('a'); a.href = url; a.download = 'splitmate-backup.json'; a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    setNotice('Backup exported.')
  }
  async function importData(file?: File) {
    if (!file) return
    try {
      if (file.size > 10_000_000) throw new Error('Backup is too large.')
      const data = readBackup(JSON.parse(await file.text()))
      if (window.confirm('Replace this browser’s current group with the backup?')) {
        setState(data); setPage('Overview'); setNotice('Backup imported.')
      }
    } catch (err) { setNotice('Import failed: ' + message(err)) }
    if (fileRef.current) fileRef.current.value = ''
  }
  async function copySummary() {
    const summary = [state.groupName + ' — settlement', ...transfers.map(t =>
      name(t.from) + ' pays ' + name(t.to) + ' ' + money(t.amount))].join('\n')
    try { await navigator.clipboard.writeText(summary); setNotice('Settlement summary copied.') }
    catch { setNotice('Clipboard unavailable in this browser.') }
  }
  function demo() {
    const members = ['Alex', 'Sam', 'Jo'].map(n => ({ id: id(), name: n }))
    const total = 18000
    setState(s => ({ ...s, groupName: 'Flat 204', members, expenses: [{
      id: id(), description: 'Weekly groceries', category: 'Groceries', date: today(),
      payerId: members[0].id, total, shares: equalSplit(total, members.map(m => m.id)),
    }] }))
    setNotice('Example group loaded.')
  }
  const expenseRows = (items: Expense[]) => items.length ? <div className="rows">{items.map(e =>
    <div className="expense-row" key={e.id}>
      <span className="category-icon">{e.category.slice(0, 1)}</span>
      <div className="min-w-0 flex-1"><strong>{e.description}</strong><p className="muted">{e.category} · {name(e.payerId)} paid · {e.date}</p></div>
      <strong>{money(e.total)}</strong>
      {page === 'Expenses' && <button className="text-button" onClick={() => {
        if (window.confirm('Delete this expense?')) setState(s => ({ ...s, expenses: s.expenses.filter(x => x.id !== e.id) }))
      }}>Delete</button>}
    </div>)}</div> : <div className="empty">No expenses yet. Add an expense to get started.</div>
  const settlementRows = () => transfers.length ? <div className="rows">{transfers.map((t, i) => {
    const recipient = state.members.find(m => m.id === t.to)!
    const link = upiLink(recipient, t.amount)
    return <div className="expense-row" key={i}><span className="category-icon">⇄</span>
      <div className="flex-1"><strong>{name(t.from)} → {name(t.to)}</strong><p className="muted">{money(t.amount)}</p></div>
      {link ? <a className="text-button" href={link}>Pay via UPI</a> : <span className="muted">No UPI ID</span>}
    </div>
  })}</div> : <div className="empty">Everyone is settled up.</div>
  return <div className="shell">
    <aside className="sidebar">
      <div className="brand"><span className="logo">S</span><div><strong>SplitMate</strong><small>UPI workspace</small></div></div>
      <div className="nav-caption">WORKSPACE</div>
      <nav aria-label="Main navigation">{pages.map(p => <button key={p} className={'nav-item ' + (p === page ? 'active' : '')}
        aria-current={p === page ? 'page' : undefined} onClick={() => setPage(p)}><span aria-hidden="true">{symbols[p]}</span>{p}</button>)}</nav>
      <div className="side-bottom"><span className="status-dot" /> Local storage enabled</div>
    </aside>
    <main className="main">
      <header className="topbar"><span className="breadcrumb">Workspace <span> / </span> {page}</span>
        <div className="flex items-center gap-2">
          <button className="icon-button" aria-label="Toggle light and dark mode" onClick={() => setState(s => ({ ...s, theme: s.theme === 'light' ? 'dark' : 'light' }))}>{state.theme === 'light' ? '☾' : '☀'}</button>
          <button className="secondary" onClick={exportData}>Export</button>
          <button className="secondary" onClick={() => fileRef.current?.click()}>Import</button>
          <input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={e => void importData(e.target.files?.[0])} />
        </div>
      </header>
      <div className="content">
        {notice && <div role="status" className="notice">{notice}<button aria-label="Dismiss message" onClick={() => setNotice('')}>×</button></div>}
        <div className="page-heading"><div><div className="eyebrow">SPLITMATE WORKSPACE</div><h1>{page === 'Overview' ? 'Group overview' : page}</h1>
          <p className="muted">{page === 'Overview' ? 'Your shared expenses, all in one place.' : 'Manage your group’s shared finances.'}</p></div>
          <button className="primary" onClick={() => open(page === 'Members' || !state.members.length ? 'member' : 'expense')}>
            + {page === 'Members' || !state.members.length ? 'Add member' : 'Add expense'}</button></div>
        {page === 'Overview' && <>
          <section className="hero"><div><div className="hero-label">● &nbsp; YOUR GROUP</div><h2>{state.groupName}</h2>
            <p>{state.members.length} members · {state.expenses.length} expenses</p>
            <button className="hero-button" onClick={() => open('group')}>Edit group</button></div>
            <div className="hero-art" aria-hidden="true"><span>₹</span><i>⇄</i></div></section>
          <div className="stats">
            <div className="stat"><span> Total spending</span><strong>{money(state.expenses.reduce((sum, e) => sum + e.total, 0))}</strong><small>Across all expenses</small></div>
            <div className="stat"><span>Group members</span><strong>{state.members.length}</strong><small>People in your group</small></div>
            <div className="stat"><span>Settlements</span><strong>{transfers.length}</strong><small>Suggested transfers</small></div>
          </div>
          <section className="panel"><div className="section-heading"><h2>Recent expenses</h2><button className="text-button" onClick={() => setPage('Expenses')}>View all →</button></div>
            {expenseRows(state.expenses.slice(0, 5))}
            {!state.members.length && <button className="text-button" onClick={demo}>Load example group →</button>}</section>
          <section className="panel"><div className="section-heading"><h2>Settlement preview</h2><button className="text-button" onClick={() => setPage('Settle up')}>View settlements →</button></div>{settlementRows()}</section>
        </>}
        {page === 'Expenses' && <section className="panel"><h2>Expense history</h2>{expenseRows(state.expenses)}</section>}
        {page === 'Members' && <section className="panel"><div className="section-heading"><h2>{state.groupName}</h2><button className="text-button" onClick={() => open('group')}>Edit group</button></div>
          {state.members.length ? state.members.map(m => <div className="expense-row" key={m.id}><span className="category-icon">{m.name[0]}</span>
            <div className="flex-1"><strong>{m.name}</strong><p className="muted">{m.upiId ?? 'No UPI ID'}</p></div>
            <button className="text-button" onClick={() => {
              if (state.expenses.some(e => e.payerId === m.id || e.shares.some(x => x.memberId === m.id))) {
                setNotice('This member has expense history. Delete related expenses first.'); return
              }
              if (window.confirm('Remove this member?')) setState(s => ({ ...s, members: s.members.filter(x => x.id !== m.id) }))
            }}>Remove</button></div>) : <div className="empty">Add your first member to start.</div>}</section>}
        {page === 'Settle up' && <section className="panel"><div className="section-heading"><h2>Suggested transfers</h2>
          <button className="secondary" disabled={!transfers.length} onClick={() => void copySummary()}>Copy summary</button></div>
          {settlementRows()}<h2 className="mt-6">Net balances</h2>
          {net.map(b => <div className="expense-row" key={b.memberId}><strong className="flex-1">{name(b.memberId)}</strong>
            <span>{b.amount > 0 ? 'Receives ' : b.amount < 0 ? 'Owes ' : ''}{money(Math.abs(b.amount))}</span></div>)}</section>}
      </div>
    </main>
    {modal === 'member' && <ModalBox title="Add member" close={() => setModal(null)}><form onSubmit={submitMember}>
      <label>Name<input name="name" maxLength={60} required autoFocus /></label>
      <label>UPI ID (optional)<input name="upi" placeholder="name@bank" /></label>
      {error && <p role="alert" className="error">{error}</p>}<button className="primary" type="submit">Add member</button>
    </form></ModalBox>}
    {modal === 'group' && <ModalBox title="Edit group" close={() => setModal(null)}><form onSubmit={e => {
      e.preventDefault(); const groupName = String(new FormData(e.currentTarget).get('group')).trim()
      if (!groupName) { setError('Enter a group name.'); return }
      setState(s => ({ ...s, groupName })); setModal(null)
    }}><label>Group name<input name="group" defaultValue={state.groupName} maxLength={80} required /></label>
      {error && <p role="alert" className="error">{error}</p>}<button className="primary">Save group</button></form></ModalBox>}
    {modal === 'expense' && <ModalBox title="Add expense" close={() => setModal(null)}><form onSubmit={submitExpense}>
      <label>Description<input name="description" required maxLength={120} autoFocus /></label>
      <div className="form-grid"><label>Amount (₹)<input name="total" inputMode="decimal" required placeholder="0.00" /></label>
      <label>Date<input name="date" type="date" defaultValue={today()} required /></label></div>
      <div className="form-grid"><label>Category<select name="category">{categories.map(c => <option key={c}>{c}</option>)}</select></label>
      <label>Paid by<select name="payer">{state.members.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}</select></label></div>
      <label>Split type<select value={split} onChange={e => setSplit(e.target.value as 'equal' | 'custom')}><option value="equal">Equal</option><option value="custom">Exact amounts</option></select></label>
      <fieldset><legend>Participants</legend>{state.members.map(m => <div className="participant" key={m.id}>
        <label className="check"><input type="checkbox" checked={selected.includes(m.id)} onChange={e =>
          setSelected(old => e.target.checked ? [...old, m.id] : old.filter(x => x !== m.id))} />{m.name}</label>
        {split === 'custom' && selected.includes(m.id) && <input aria-label={m.name + ' share in rupees'} name={'share-' + m.id} inputMode="decimal" required placeholder="₹ 0.00" />}
      </div>)}</fieldset>
      {error && <p role="alert" className="error">{error}</p>}<button className="primary">Save expense</button>
    </form></ModalBox>}
  </div>
}
