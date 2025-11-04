import React, { useEffect, useMemo, useState } from 'react'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'

export default function ExpenseTracer() {
  // Expense shape: { id, title, amount (number), category, date: ISO string }
  const [expenses, setExpenses] = useState([])
  const [editing, setEditing] = useState(null)
  const [filterMonth, setFilterMonth] = useState('all')
  const [filterCategory, setFilterCategory] = useState('all')

  useEffect(() => {
    try {
      const raw = localStorage.getItem('expense-tracer-data')
      if (raw) setExpenses(JSON.parse(raw))
    } catch (e) {
      console.error('Failed to load expenses', e)
    }
  }, [])

  useEffect(() => {
    try {
      localStorage.setItem('expense-tracer-data', JSON.stringify(expenses))
    } catch (e) {
      console.error('Failed to save expenses', e)
    }
  }, [expenses])

  function upsertExpense(exp) {
    if (!exp.title || !exp.amount || isNaN(Number(exp.amount))) return
    if (exp.id) {
      setExpenses(prev => prev.map(p => (p.id === exp.id ? { ...exp, amount: Number(exp.amount) } : p)))
    } else {
      const id = String(Date.now()) + Math.floor(Math.random() * 1000)
      setExpenses(prev => [{ ...exp, id, amount: Number(exp.amount) }, ...prev])
    }
    setEditing(null)
  }

  function removeExpense(id) {
    if (!confirm('Delete this expense?')) return
    setExpenses(prev => prev.filter(p => p.id !== id))
  }

  const categories = useMemo(() => {
    const set = new Set(expenses.map(e => e.category || 'Uncategorized'))
    return ['All', ...Array.from(set)]
  }, [expenses])

  const visible = useMemo(() => {
    return expenses.filter(e => {
      if (filterCategory !== 'all' && (e.category || 'Uncategorized') !== filterCategory) return false
      if (filterMonth !== 'all') {
        const ym = new Date(e.date).toISOString().slice(0, 7) // YYYY-MM
        if (ym !== filterMonth) return false
      }
      return true
    })
  }, [expenses, filterCategory, filterMonth])

  const total = useMemo(() => visible.reduce((s, x) => s + Number(x.amount || 0), 0), [visible])

  // Prepare chart data grouped by day for selected month
  const chartData = useMemo(() => {
    if (filterMonth === 'all') return []
    const days = {}
    visible.forEach(e => {
      const d = new Date(e.date).getDate()
      days[d] = (days[d] || 0) + Number(e.amount || 0)
    })
    const arr = Object.keys(days)
      .map(k => ({ day: k, amount: days[k] }))
      .sort((a, b) => Number(a.day) - Number(b.day))
    return arr
  }, [visible, filterMonth])

  function downloadCSV() {
    const header = ['Title,Amount,Category,Date']
    const body = expenses.map(e => `${escapeCsv(e.title)},${e.amount},${escapeCsv(e.category)},${e.date}`).join('\n')
    const blob = new Blob([header.concat(body).join('\n')], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'expenses.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  function escapeCsv(s) {
    if (!s) return ''
    if (String(s).includes(',') || String(s).includes('\n')) return `"${String(s).replace(/"/g, '""')}"`
    return String(s)
  }

  // Recent months list for filter
  const months = useMemo(() => {
    const set = new Set(expenses.map(e => new Date(e.date).toISOString().slice(0, 7)))
    return ['all', ...Array.from(set).sort((a, b) => b.localeCompare(a))]
  }, [expenses])

  return (
    <div className="min-h-screen bg-gray-50 p-6 md:p-12 font-sans text-gray-800">
      <div className="max-w-5xl mx-auto">
        <header className="flex items-center justify-between mb-6">
          <h1 className="text-2xl md:text-3xl font-bold">ExpenseTracer</h1>
          <div className="flex items-center gap-3">
            <button
              onClick={() => { setEditing({ title: '', amount: '', category: '', date: new Date().toISOString().slice(0, 10) }) }}
              className="px-3 py-2 bg-indigo-600 text-white rounded-md shadow-sm hover:bg-indigo-700"
            >+ Add</button>
            <button onClick={downloadCSV} className="px-3 py-2 border rounded-md">Export CSV</button>
          </div>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="md:col-span-2 bg-white rounded-2xl shadow p-4">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-4">
              <div className="flex gap-2 items-center">
                <label className="text-sm">Month</label>
                <select className="ml-2 p-2 border rounded" value={filterMonth} onChange={e => setFilterMonth(e.target.value)}>
                  {months.map(m => (
                    <option key={m} value={m === 'all' ? 'all' : m}>{m === 'all' ? 'All months' : m}</option>
                  ))}
                </select>

                <label className="ml-4 text-sm">Category</label>
                <select className="ml-2 p-2 border rounded" value={filterCategory} onChange={e => setFilterCategory(e.target.value)}>
                  <option value="all">All</option>
                  {Array.from(new Set(expenses.map(e => e.category || 'Uncategorized'))).map(c => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>

              <div className="text-right">
                <div className="text-sm text-gray-500">Showing</div>
                <div className="text-lg font-semibold">{visible.length} items • KES {total.toFixed(2)}</div>
              </div>
            </div>

            <div className="divide-y">
              {visible.length === 0 && (
                <div className="p-6 text-center text-gray-500">No expenses match the selected filters.</div>
              )}

              {visible.map(exp => (
                <div key={exp.id} className="p-4 flex items-center justify-between">
                  <div>
                    <div className="font-medium">{exp.title}</div>
                    <div className="text-sm text-gray-500">{exp.category || 'Uncategorized'} • {new Date(exp.date).toLocaleDateString()}</div>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="text-lg font-semibold">KES {Number(exp.amount).toFixed(2)}</div>
                    <div className="flex gap-2">
                      <button onClick={() => setEditing(exp)} className="px-2 py-1 text-sm border rounded">Edit</button>
                      <button onClick={() => removeExpense(exp.id)} className="px-2 py-1 text-sm border rounded text-red-600">Delete</button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <aside className="bg-white rounded-2xl shadow p-4 flex flex-col gap-4">
            <div>
              <div className="text-sm text-gray-500">Summary</div>
              <div className="text-2xl font-bold">KES {total.toFixed(2)}</div>
            </div>

            <div>
              <div className="text-sm text-gray-500 mb-2">By category</div>
              <CategoryBreakdown expenses={visible} />
            </div>

            {filterMonth !== 'all' && (
              <div className="h-48">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <XAxis dataKey="day" />
                    <YAxis />
                    <Tooltip />
                    <Bar dataKey="amount" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}

            <div className="text-xs text-gray-400 mt-auto">Data stored locally in your browser.</div>
          </aside>
        </div>

        {editing && (
          <Modal onClose={() => setEditing(null)}>
            <ExpenseForm initial={editing} onCancel={() => setEditing(null)} onSave={upsertExpense} />
          </Modal>
        )}

      </div>
    </div>
  )
}

function CategoryBreakdown({ expenses }) {
  const map = {}
  expenses.forEach(e => {
    const c = e.category || 'Uncategorized'
    map[c] = (map[c] || 0) + Number(e.amount || 0)
  })
  const rows = Object.keys(map).map(k => ({ category: k, amount: map[k] })).sort((a, b) => b.amount - a.amount)
  return (
    <div className="flex flex-col gap-2">
      {rows.length === 0 && <div className="text-sm text-gray-500">No data</div>}
      {rows.map(r => (
        <div key={r.category} className="flex items-center justify-between">
          <div className="text-sm">{r.category}</div>
          <div className="font-semibold">KES {r.amount.toFixed(2)}</div>
        </div>
      ))}
    </div>
  )
}

function Modal({ children, onClose }) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative bg-white rounded-xl shadow-lg w-full max-w-2xl p-6 z-50">{children}</div>
    </div>
  )
}

function ExpenseForm({ initial, onCancel, onSave }) {
  const [title, setTitle] = useState(initial.title || '')
  const [amount, setAmount] = useState(initial.amount ?? '')
  const [category, setCategory] = useState(initial.category || '')
  const [date, setDate] = useState(initial.date ? new Date(initial.date).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10))

  function submit(e) {
    e.preventDefault()
    if (!title.trim()) return alert('Please add a title')
    if (!amount || isNaN(Number(amount))) return alert('Please add a valid amount')
    onSave({ id: initial.id, title: title.trim(), amount: Number(amount), category: category.trim(), date: new Date(date).toISOString() })
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <h2 className="text-lg font-semibold">{initial.id ? 'Edit expense' : 'New expense'}</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div>
          <label className="block text-sm text-gray-600">Title</label>
          <input value={title} onChange={e => setTitle(e.target.value)} className="mt-1 w-full p-2 border rounded" />
        </div>
        <div>
          <label className="block text-sm text-gray-600">Amount (KES)</label>
          <input value={amount} onChange={e => setAmount(e.target.value)} type="number" step="0.01" className="mt-1 w-full p-2 border rounded" />
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div>
          <label className="block text-sm text-gray-600">Category</label>
          <input value={category} onChange={e => setCategory(e.target.value)} className="mt-1 w-full p-2 border rounded" placeholder="e.g. Food, Transport" />
        </div>
        <div>
          <label className="block text-sm text-gray-600">Date</label>
          <input value={date} onChange={e => setDate(e.target.value)} type="date" className="mt-1 w-full p-2 border rounded" />
        </div>
      </div>
      <div className="flex justify-end gap-3">
        <button type="button" onClick={onCancel} className="px-4 py-2 border rounded">Cancel</button>
        <button type="submit" className="px-4 py-2 bg-indigo-600 text-white rounded">Save</button>
      </div>
    </form>
  )
}
