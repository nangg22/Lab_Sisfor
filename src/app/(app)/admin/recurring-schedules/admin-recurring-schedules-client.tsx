'use client'

import { useState, useEffect, useCallback } from 'react'
import { createPortal } from 'react-dom'
import {
  Plus,
  Edit2,
  Trash2,
  Calendar,
  Clock,
  RotateCcw,
  X,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  CheckCircle,
} from 'lucide-react'

interface Lab {
  id: string
  name: string
}

type RepeatType = 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'SEMESTER'

interface RecurringSchedule {
  id: string
  laboratoryId: string
  dayOfWeek: number | null
  startTime: string
  endTime: string
  repeatType: RepeatType
  endDate: string | null
  isActive: boolean
  createdAt: string
  createdBy: string
  updatedAt: string
}

interface Props {
  labs: Lab[]
}

const DAY_NAMES = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']
const REPEAT_TYPES = [
  { value: 'DAILY', label: 'Harian', requiresDay: false },
  { value: 'WEEKLY', label: 'Mingguan', requiresDay: true },
  { value: 'MONTHLY', label: 'Bulanan', requiresDay: true },
  { value: 'SEMESTER', label: 'Per Semester', requiresDay: true },
] as const

export function AdminRecurringSchedulesClient({ labs: initialLabs }: Props) {
  const [selectedLabId, setSelectedLabId] = useState<string>('')
  const [schedules, setSchedules] = useState<RecurringSchedule[]>([])
  const [loading, setLoading] = useState(false)
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null)

  // Form state
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [formData, setFormData] = useState({
    dayOfWeek: '' as string,
    startTime: '08:00',
    endTime: '10:00',
    repeatType: 'WEEKLY' as 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'SEMESTER',
    endDate: '',
    isActive: true,
  })
  const [formErrors, setFormErrors] = useState<Record<string, string>>({})
  const [submitting, setSubmitting] = useState(false)

  // Delete confirmation
  const [confirmDelete, setConfirmDelete] = useState<RecurringSchedule | null>(null)

  // Fetch schedules when lab changes
  const fetchSchedules = useCallback(async () => {
    if (!selectedLabId) {
      setSchedules([])
      return
    }
    setLoading(true)
    try {
      const res = await fetch(`/api/admin/labs/${selectedLabId}/recurring-schedules`)
      if (res.ok) {
        const data = await res.json()
        setSchedules(data.schedules)
      }
    } catch {
      setFeedback({ type: 'error', message: 'Gagal memuat jadwal rutin.' })
    } finally {
      setLoading(false)
    }
  }, [selectedLabId])

  useEffect(() => {
    let cancelled = false
    async function load() {
      if (cancelled) return
      await fetchSchedules()
    }
    load()
    return () => { cancelled = true }
  }, [fetchSchedules])

  // Reset form
  const resetForm = () => {
    setFormData({
      dayOfWeek: '',
      startTime: '08:00',
      endTime: '10:00',
      repeatType: 'WEEKLY',
      endDate: '',
      isActive: true,
    })
    setFormErrors({})
    setEditingId(null)
    setShowForm(false)
  }

  // Open form for create
  const handleCreate = () => {
    if (!selectedLabId) {
      setFeedback({ type: 'error', message: 'Pilih laboratorium terlebih dahulu.' })
      return
    }
    resetForm()
    setShowForm(true)
  }

  // Open form for edit
  const handleEdit = (schedule: RecurringSchedule) => {
    setEditingId(schedule.id)
    setFormData({
      dayOfWeek: schedule.dayOfWeek?.toString() ?? '',
      startTime: schedule.startTime,
      endTime: schedule.endTime,
      repeatType: schedule.repeatType,
      endDate: schedule.endDate ?? '',
      isActive: schedule.isActive,
    })
    setShowForm(true)
  }

  // Validate form
  const validateForm = () => {
    const errors: Record<string, string> = {}
    if (!formData.startTime || !formData.endTime) {
      errors.time = 'Waktu mulai dan selesai wajib diisi.'
    } else if (formData.endTime <= formData.startTime) {
      errors.time = 'Waktu selesai harus setelah waktu mulai.'
    }
    const repeatType = formData.repeatType
    if ((repeatType === 'WEEKLY' || repeatType === 'MONTHLY' || repeatType === 'SEMESTER') &&
        (formData.dayOfWeek === '' || formData.dayOfWeek === null)) {
      errors.dayOfWeek = 'Hari dalam minggu wajib diisi untuk tipe ini.'
    }
    if (formData.endDate && isNaN(Date.parse(formData.endDate))) {
      errors.endDate = 'Format tanggal tidak valid.'
    }
    setFormErrors(errors)
    return Object.keys(errors).length === 0
  }

  // Submit form
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validateForm()) return
    if (!selectedLabId) return

    setSubmitting(true)
    try {
      const url = editingId
        ? `/api/admin/labs/${selectedLabId}/recurring-schedules/${editingId}`
        : `/api/admin/labs/${selectedLabId}/recurring-schedules`
      const method = editingId ? 'PATCH' : 'POST'

      const payload = {
        dayOfWeek: formData.repeatType === 'DAILY' ? null : Number(formData.dayOfWeek),
        startTime: formData.startTime,
        endTime: formData.endTime,
        repeatType: formData.repeatType,
        endDate: formData.endDate || null,
        isActive: formData.isActive,
      }

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })

      if (res.ok) {
        setFeedback({ type: 'success', message: editingId ? 'Jadwal rutin diperbarui.' : 'Jadwal rutin ditambahkan.' })
        resetForm()
        fetchSchedules()
      } else {
        const data = await res.json()
        setFeedback({ type: 'error', message: data.error || 'Gagal menyimpan jadwal rutin.' })
      }
    } catch {
      setFeedback({ type: 'error', message: 'Terjadi kesalahan jaringan.' })
    } finally {
      setSubmitting(false)
    }
  }

  // Delete schedule
  const handleDelete = async (schedule: RecurringSchedule) => {
    setConfirmDelete(schedule)
  }

  const confirmDeleteSchedule = async () => {
    if (!confirmDelete || !selectedLabId) return
    try {
      const res = await fetch(`/api/admin/labs/${selectedLabId}/recurring-schedules/${confirmDelete.id}`, {
        method: 'DELETE',
      })
      if (res.ok) {
        setFeedback({ type: 'success', message: 'Jadwal rutin dihapus.' })
        fetchSchedules()
      } else {
        setFeedback({ type: 'error', message: 'Gagal menghapus jadwal rutin.' })
      }
    } catch {
      setFeedback({ type: 'error', message: 'Terjadi kesalahan jaringan.' })
    } finally {
      setConfirmDelete(null)
    }
  }

  // Format schedule for display
  const formatSchedule = (schedule: RecurringSchedule) => {
    const dayLabel = schedule.dayOfWeek !== null ? DAY_NAMES[schedule.dayOfWeek] : 'Setiap hari'
    const repeatLabel = REPEAT_TYPES.find(r => r.value === schedule.repeatType)?.label ?? schedule.repeatType
    return `${dayLabel} ${schedule.startTime}–${schedule.endTime} (${repeatLabel})`
  }

  const selectedLab = initialLabs.find(l => l.id === selectedLabId)

  return (
    <div className="space-y-6">
      {feedback && (
        <div
          role="alert"
          className={`rounded-lg border px-3 py-2 text-xs font-bold ${
            feedback.type === 'success'
              ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
              : 'border-rose-300 bg-rose-50 text-rose-800'
          }`}
        >
          {feedback.message}
        </div>
      )}

      {/* Page heading */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-black tracking-tight text-[#1F1A17]">Manajemen Jadwal Rutin</h1>
          <p className="text-xs sm:text-sm font-bold mt-0.5" style={{ color: '#574E48' }}>
            Atur jadwal kuliah/praktikum rutin agar tidak terisi oleh peminjaman umum.
          </p>
        </div>
      </div>

      {/* Lab Selector */}
      <div className="neo-card p-4">
        <label className="block text-sm font-bold mb-2" style={{ color: '#1F1A17' }}>Pilih Laboratorium</label>
        <select
          value={selectedLabId}
          onChange={(e) => setSelectedLabId(e.target.value)}
          className="w-full sm:w-64 rounded-lg border-2 border-[#1F1A17] bg-white px-3 py-2 text-sm font-bold text-[#1F1A17] shadow-[2px_2px_0px_0px_#1F1A17] focus:outline-none focus:ring-2 focus:ring-[#D4952A]"
        >
          <option value="">-- Pilih Laboratorium --</option>
          {initialLabs.map((lab) => (
            <option key={lab.id} value={lab.id}>{lab.name}</option>
          ))}
        </select>
      </div>

      {selectedLabId && (
        <>
          {/* Add button */}
          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleCreate}
              className="neo-btn neo-btn-primary px-4 py-2 text-xs font-black"
            >
              <Plus className="h-4 w-4" strokeWidth={2.5} />
              <span>Tambah Jadwal Rutin</span>
            </button>
          </div>

          {/* Schedule list */}
          <div className="neo-card p-4">
            {loading ? (
              <div className="flex items-center justify-center py-12">
                <div className="h-6 w-6 animate-spin rounded-full border-2 border-[#D4952A] border-t-transparent" />
              </div>
            ) : schedules.length === 0 ? (
              <div className="text-center py-12">
                <Calendar className="h-12 w-12 mx-auto mb-3" style={{ color: '#CFC5B2' }} strokeWidth={1.5} />
                <p className="text-sm font-bold mb-2" style={{ color: '#1F1A17' }}>
                  Belum ada jadwal rutin untuk {selectedLab?.name}
                </p>
                <button
                  type="button"
                  onClick={handleCreate}
                  className="neo-btn neo-btn-primary px-4 py-2 text-xs font-black"
                >
                  <Plus className="h-4 w-4" strokeWidth={2.5} />
                  <span>Tambah Jadwal Pertama</span>
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {schedules.map((schedule) => (
                  <div
                    key={schedule.id}
                    className="neo-card p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                    style={{
                      backgroundColor: schedule.isActive ? '#F6F1E7' : '#EDE6D8',
                      borderColor: schedule.isActive ? '#1F1A17' : '#CFC5B2',
                    }}
                  >
                    <div className="flex items-center gap-4 flex-1 min-w-0">
                      {/* Repeat type badge */}
                      <div
                        className="flex shrink-0 items-center justify-center rounded-xl border-2 border-[#1F1A17] px-3 py-1.5 text-xs font-black"
                        style={{
                          backgroundColor:
                            schedule.repeatType === 'DAILY' ? '#D4952A' :
                            schedule.repeatType === 'WEEKLY' ? '#1B4332' :
                            schedule.repeatType === 'MONTHLY' ? '#784F08' : '#5C1624',
                          color: '#F6F1E7',
                        }}
                      >
                        {REPEAT_TYPES.find(r => r.value === schedule.repeatType)?.label}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 text-sm font-bold text-[#1F1A17]">
                          <Clock className="h-4 w-4 shrink-0" style={{ color: '#574E48' }} />
                          <span>{schedule.startTime} – {schedule.endTime}</span>
                        </div>
                        <div className="flex items-center gap-2 text-xs font-bold mt-1" style={{ color: '#574E48' }}>
                          <RotateCcw className="h-3.5 w-3.5 shrink-0" />
                          <span>
                            {schedule.dayOfWeek !== null ? DAY_NAMES[schedule.dayOfWeek] : 'Setiap hari'}
                            {schedule.endDate && ` • Sampai ${new Date(schedule.endDate).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}`}
                          </span>
                        </div>
                        {!schedule.isActive && (
                          <span className="inline-flex items-center gap-1 mt-1.5 text-[11px] font-bold px-2 py-0.5 rounded-full border border-[#C43127] bg-[#FADFD9] text-[#8A1E16]">
                            <X className="h-3 w-3" />
                            Nonaktif
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 sm:ml-4">
                      <button
                        type="button"
                        onClick={() => handleEdit(schedule)}
                        className="neo-btn neo-btn-white p-2"
                        title="Edit"
                      >
                        <Edit2 className="h-4 w-4" strokeWidth={2.5} style={{ color: '#574E48' }} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(schedule)}
                        className="neo-btn neo-btn-white p-2"
                        title="Hapus"
                        style={{ color: '#C43127' }}
                      >
                        <Trash2 className="h-4 w-4" strokeWidth={2.5} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {/* Create/Edit Modal */}
      {showForm && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center p-4 animate-fade-in"
          style={{ backgroundColor: 'rgba(31,26,23,0.5)', backdropFilter: 'blur(2px)' }}
          onClick={(e) => { if (e.target === e.currentTarget) { resetForm() }}}
        >
          <div
            className="w-full max-w-md overflow-hidden rounded-2xl border-2 border-[#1F1A17] animate-neo-pop"
            style={{ backgroundColor: '#F6F1E7', boxShadow: '4px 4px 0px 0px #1F1A17' }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Stripe */}
            <div
              aria-hidden="true"
              style={{ height: '5px', background: 'repeating-linear-gradient(90deg,#D4952A 0px,#D4952A 12px,#1F1A17 12px,#1F1A17 14px)' }}
            />

            {/* Header */}
            <div className="flex items-center justify-between border-b-2 border-[#1F1A17] px-5 py-4" style={{ backgroundColor: '#FADFD9' }}>
              <h2 className="text-sm font-black uppercase tracking-tight text-[#1F1A17]">
                {editingId ? 'Edit Jadwal Rutin' : 'Tambah Jadwal Rutin'}
              </h2>
              <button
                type="button"
                onClick={resetForm}
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-colors text-[#574E48]"
                aria-label="Tutup"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              {/* Repeat Type */}
              <div>
                <label className="block text-xs font-bold mb-1.5 text-[#1F1A17]">Pola Ulang</label>
                <select
                  value={formData.repeatType}
                  onChange={(e) => setFormData(prev => ({ ...prev, repeatType: e.target.value as RepeatType }))}
                  className="w-full rounded-lg border-2 border-[#1F1A17] bg-white px-3 py-2 text-sm font-bold text-[#1F1A17] shadow-[2px_2px_0px_0px_#1F1A17] focus:outline-none focus:ring-2 focus:ring-[#D4952A]"
                >
                  {REPEAT_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>{t.label}</option>
                  ))}
                </select>
              </div>

              {/* Day of Week */}
              {(formData.repeatType !== 'DAILY') && (
                <div>
                  <label className="block text-xs font-bold mb-1.5 text-[#1F1A17]">Hari</label>
                  <select
                    value={formData.dayOfWeek}
                    onChange={(e) => setFormData(prev => ({ ...prev, dayOfWeek: e.target.value }))}
                    className="w-full rounded-lg border-2 border-[#1F1A17] bg-white px-3 py-2 text-sm font-bold text-[#1F1A17] shadow-[2px_2px_0px_0px_#1F1A17] focus:outline-none focus:ring-2 focus:ring-[#D4952A]"
                  >
                    <option value="">-- Pilih Hari --</option>
                    {DAY_NAMES.map((name, idx) => (
                      <option key={idx} value={idx.toString()}>{name}</option>
                    ))}
                  </select>
                  {formErrors.dayOfWeek && (
                    <p className="mt-1 text-[11px] font-bold text-[#C43127]">{formErrors.dayOfWeek}</p>
                  )}
                </div>
              )}

              {/* Time Range */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1.5 text-[#1F1A17]">Mulai</label>
                  <input
                    type="time"
                    value={formData.startTime}
                    onChange={(e) => setFormData(prev => ({ ...prev, startTime: e.target.value }))}
                    className="w-full rounded-lg border-2 border-[#1F1A17] bg-white px-3 py-2 text-sm font-bold text-[#1F1A17] shadow-[2px_2px_0px_0px_#1F1A17] focus:outline-none focus:ring-2 focus:ring-[#D4952A]"
                    min="07:00"
                    max="21:00"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1.5 text-[#1F1A17]">Selesai</label>
                  <input
                    type="time"
                    value={formData.endTime}
                    onChange={(e) => setFormData(prev => ({ ...prev, endTime: e.target.value }))}
                    className="w-full rounded-lg border-2 border-[#1F1A17] bg-white px-3 py-2 text-sm font-bold text-[#1F1A17] shadow-[2px_2px_0px_0px_#1F1A17] focus:outline-none focus:ring-2 focus:ring-[#D4952A]"
                    min="07:00"
                    max="21:00"
                  />
                </div>
              </div>
              {formErrors.time && (
                <p className="text-[11px] font-bold text-[#C43127]">{formErrors.time}</p>
              )}

              {/* End Date */}
              <div>
                <label className="block text-xs font-bold mb-1.5 text-[#1F1A17]">Tanggal Berakhir (Opsional)</label>
                <input
                  type="date"
                  value={formData.endDate}
                  onChange={(e) => setFormData(prev => ({ ...prev, endDate: e.target.value }))}
                  className="w-full rounded-lg border-2 border-[#1F1A17] bg-white px-3 py-2 text-sm font-bold text-[#1F1A17] shadow-[2px_2px_0px_0px_#1F1A17] focus:outline-none focus:ring-2 focus:ring-[#D4952A]"
                />
                <p className="mt-1 text-[11px] font-bold" style={{ color: '#857A73' }}>
                  Kosongkan jika jadwal berlaku selamanya.
                </p>
                {formErrors.endDate && (
                  <p className="mt-1 text-[11px] font-bold text-[#C43127]">{formErrors.endDate}</p>
                )}
              </div>

              {/* Active Toggle */}
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.isActive}
                    onChange={(e) => setFormData(prev => ({ ...prev, isActive: e.target.checked }))}
                    className="h-4 w-4 rounded border-2 border-[#1F1A17] bg-white text-[#D4952A] focus:ring-2 focus:ring-[#D4952A]"
                  />
                  <span className="text-sm font-bold text-[#1F1A17]">Jadwal Aktif</span>
                </label>
              </div>

              {/* Submit Buttons */}
              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={resetForm}
                  className="neo-btn neo-btn-white px-4 py-2 text-xs font-black"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="neo-btn neo-btn-primary px-4 py-2 text-xs font-black disabled:opacity-50"
                >
                  {submitting ? 'Menyimpan...' : (editingId ? 'Simpan Perubahan' : 'Tambah Jadwal')}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* Delete Confirmation Modal */}
      {confirmDelete && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center p-4 animate-fade-in"
          style={{ backgroundColor: 'rgba(31,26,23,0.5)', backdropFilter: 'blur(2px)' }}
          onClick={(e) => { if (e.target === e.currentTarget) setConfirmDelete(null) }}
        >
          <div
            className="w-full max-w-sm overflow-hidden rounded-2xl border-2 border-[#1F1A17] animate-neo-pop"
            style={{ backgroundColor: '#F6F1E7', boxShadow: '4px 4px 0px 0px #1F1A17' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              aria-hidden="true"
              style={{ height: '5px', background: 'repeating-linear-gradient(90deg,#C43127 0px,#C43127 12px,#1F1A17 12px,#1F1A17 14px)' }}
            />
            <div className="flex items-center gap-3 border-b-2 border-[#1F1A17] px-5 py-4" style={{ backgroundColor: '#FADFD9' }}>
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 border-[#1F1A17] animate-neo-shake" style={{ backgroundColor: '#FADFD9' }}>
                <Trash2 className="h-4 w-4" style={{ color: '#C43127' }} strokeWidth={2.5} />
              </div>
              <div>
                <h2 className="text-sm font-black uppercase tracking-tight text-[#1F1A17]">Hapus Jadwal Rutin</h2>
                <p className="mt-0.5 text-[11px] font-bold text-[#8A1E16]">Aksi ini tidak dapat dibatalkan</p>
              </div>
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="ml-auto flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-colors text-[#574E48]"
                aria-label="Tutup"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-5 space-y-3">
              <p className="text-sm font-bold text-[#1F1A17]">
                Hapus jadwal <span className="font-black">&quot;{formatSchedule(confirmDelete)}&quot;</span>?
              </p>
              <div className="flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setConfirmDelete(null)}
                  className="neo-btn neo-btn-white px-4 py-2 text-xs font-black"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={confirmDeleteSchedule}
                  className="neo-btn neo-btn-danger px-4 py-2 text-xs font-black"
                >
                  <Trash2 className="h-3.5 w-3.5" strokeWidth={2.5} />
                  Hapus Permanen
                </button>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  )
}