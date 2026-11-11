import { CircleAlert, CircleCheck, Lock, Users } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useAuth } from '../auth/AuthContext'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { EmptyState } from '../components/EmptyState'
import { PageHeader } from '../components/PageHeader'
import { RoleBadge } from '../components/RoleBadge'
import { isLastAdmin, sortForAccounts } from '../lib/accounts'
import { fetchProfiles, setUserRole, type Profile } from '../lib/api'
import { formatDate } from '../lib/format'
import { isRole, PENDING_LABEL, ROLE_LABELS, ROLES, roleLabel, type Role } from '../lib/roles'

interface RoleChange {
  target: Profile
  role: Role | null
}

type Message = { kind: 'success' | 'error'; text: string }

function displayName(profile: Profile): string {
  return profile.full_name || profile.email
}

export function AccountsPage() {
  const { profile: me, refreshProfile } = useAuth()
  const [profiles, setProfiles] = useState<Profile[] | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [change, setChange] = useState<RoleChange | null>(null)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<Message | null>(null)

  const load = useCallback(async () => {
    try {
      setProfiles(await fetchProfiles())
      setLoadError(null)
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Không tải được danh sách tài khoản.')
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const sorted = useMemo(() => sortForAccounts(profiles ?? []), [profiles])
  const pendingCount = sorted.filter((p) => p.role === null).length

  const confirmChange = async () => {
    if (!change) return
    setSaving(true)
    try {
      await setUserRole(change.target.id, change.role)
      setMessage({
        kind: 'success',
        text: `Đã đổi vai trò của ${displayName(change.target)} thành "${roleLabel(change.role)}".`,
      })
      setChange(null)
      await load()
      if (change.target.id === me?.id) await refreshProfile()
    } catch (error) {
      setMessage({ kind: 'error', text: error instanceof Error ? error.message : 'Không đổi được vai trò.' })
      setChange(null)
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <PageHeader
        title="Quản lý tài khoản"
        description={
          profiles
            ? `${sorted.length} tài khoản${pendingCount > 0 ? `, ${pendingCount} đang chờ cấp quyền` : ''}.`
            : 'Cấp và đổi vai trò cho người dùng đã đăng ký.'
        }
      />

      {message && (
        <div
          role={message.kind === 'error' ? 'alert' : 'status'}
          className={`mb-4 flex items-start gap-2 rounded-md px-3 py-2 text-sm ${
            message.kind === 'error' ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-700'
          }`}
        >
          {message.kind === 'error' ? (
            <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          ) : (
            <CircleCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
          )}
          {message.text}
        </div>
      )}

      {loadError ? (
        <EmptyState
          icon={CircleAlert}
          title="Không tải được danh sách tài khoản"
          action={
            <button type="button" onClick={() => void load()} className="text-sm font-medium text-blue-700 hover:underline">
              Thử lại
            </button>
          }
        >
          {loadError}
        </EmptyState>
      ) : profiles === null ? (
        <p className="text-sm text-slate-500" role="status">
          Đang tải danh sách tài khoản...
        </p>
      ) : (
        <>
          <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-2 font-medium">Email</th>
                  <th className="px-4 py-2 font-medium">Họ tên</th>
                  <th className="px-4 py-2 font-medium">Công ty</th>
                  <th className="px-4 py-2 font-medium">Vai trò</th>
                  <th className="px-4 py-2 font-medium">Ngày đăng ký</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sorted.map((profile) => {
                  const isMe = profile.id === me?.id
                  const locked = isMe && isLastAdmin(sorted, profile.id)
                  return (
                    <tr key={profile.id} className={profile.role === null ? 'bg-amber-50/50' : undefined}>
                      <td className="px-4 py-2 text-slate-800">
                        {profile.email}
                        {isMe && <span className="ml-1 text-xs text-slate-400">(bạn)</span>}
                      </td>
                      <td className="px-4 py-2 text-slate-700">{profile.full_name}</td>
                      <td className="px-4 py-2 text-slate-700">{profile.organization}</td>
                      <td className="px-4 py-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            aria-label={`Vai trò của ${profile.email}`}
                            className="rounded-md border border-slate-300 bg-white px-2 py-1 text-sm disabled:bg-slate-100 disabled:text-slate-500"
                            value={profile.role ?? ''}
                            disabled={locked || saving}
                            onChange={(e) => {
                              const next = isRole(e.target.value) ? e.target.value : null
                              if (next !== profile.role) setChange({ target: profile, role: next })
                            }}
                          >
                            <option value="">{PENDING_LABEL}</option>
                            {ROLES.map((role) => (
                              <option key={role} value={role}>
                                {ROLE_LABELS[role]}
                              </option>
                            ))}
                          </select>
                          {profile.role === null && <RoleBadge role={null} />}
                          {locked && (
                            <span className="flex items-center gap-1 text-xs text-slate-500">
                              <Lock className="size-3.5" aria-hidden />
                              Bạn là quản trị viên duy nhất nên không tự hạ quyền được
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-2 whitespace-nowrap text-slate-600">{formatDate(profile.created_at)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          {sorted.length <= 1 && (
            <div className="mt-4">
              <EmptyState icon={Users} title="Chưa có tài khoản nào khác">
                Người mới đăng ký sẽ hiện ở đầu danh sách để bạn chọn vai trò nhân viên MTO hoặc khách hàng.
              </EmptyState>
            </div>
          )}
        </>
      )}

      <ConfirmDialog
        open={change !== null}
        title="Đổi vai trò"
        confirmLabel="Đổi vai trò"
        busy={saving}
        onCancel={() => setChange(null)}
        onConfirm={() => void confirmChange()}
      >
        {change && (
          <>
            Đổi vai trò của <span className="font-medium text-slate-800">{displayName(change.target)}</span> từ "
            {roleLabel(change.target.role)}" sang "{roleLabel(change.role)}"? Thao tác này được ghi vào sổ cái.
          </>
        )}
      </ConfirmDialog>
    </>
  )
}
