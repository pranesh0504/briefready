import { useCallback, useEffect, useState } from 'react'
import { changePassword, fetchSettings, updateProfile } from '../api/settingsApi'
import { extractErrorMessage } from '../api/client'
import { useAuth } from '../context/AuthContext'
import { ErrorBanner } from '../components/ErrorBanner'

export function SettingsPage() {
  const { user, refreshUser } = useAuth()
  const [name, setName] = useState(user?.name || '')
  const [system, setSystem] = useState(null)
  const [profileSaving, setProfileSaving] = useState(false)
  const [profileMsg, setProfileMsg] = useState('')
  const [profileErr, setProfileErr] = useState('')

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [pwdSaving, setPwdSaving] = useState(false)
  const [pwdMsg, setPwdMsg] = useState('')
  const [pwdErr, setPwdErr] = useState('')

  const loadSettings = useCallback(async () => {
    try {
      const data = await fetchSettings()
      setName(data.user.name)
      setSystem(data.system)
    } catch {
      // ignore if user state already populated
    }
  }, [])

  useEffect(() => {
    loadSettings()
  }, [loadSettings])

  const handleSaveProfile = async (e) => {
    e.preventDefault()
    setProfileMsg('')
    setProfileErr('')
    if (name.trim().length < 2) {
      setProfileErr('Display name must be at least 2 characters.')
      return
    }
    setProfileSaving(true)
    try {
      const updated = await updateProfile({ name: name.trim() })
      refreshUser(updated)
      setProfileMsg('Profile updated.')
    } catch (err) {
      setProfileErr(extractErrorMessage(err, 'Failed to update profile.'))
    } finally {
      setProfileSaving(false)
    }
  }

  const handleChangePassword = async (e) => {
    e.preventDefault()
    setPwdMsg('')
    setPwdErr('')
    if (newPassword.length < 8) {
      setPwdErr('New password must be at least 8 characters.')
      return
    }
    setPwdSaving(true)
    try {
      await changePassword({
        current_password: currentPassword,
        new_password: newPassword,
      })
      setCurrentPassword('')
      setNewPassword('')
      setPwdMsg('Password updated successfully.')
    } catch (err) {
      setPwdErr(extractErrorMessage(err, 'Failed to change password.'))
    } finally {
      setPwdSaving(false)
    }
  }

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-gray-900 tracking-tight">Settings</h1>
        <p className="text-sm text-gray-500 mt-0.5">
          Manage your account and inspect live backend connection status.
        </p>
      </div>

      {/* Account profile */}
      <form
        onSubmit={handleSaveProfile}
        className="bg-white border border-gray-200 rounded-md divide-y divide-gray-200"
      >
        <div className="px-4 py-3">
          <h2 className="text-sm font-semibold text-gray-900">Account</h2>
        </div>
        <div className="p-4 space-y-4">
          {profileErr && <ErrorBanner title="Update failed" message={profileErr} />}
          {profileMsg && (
            <p className="text-sm text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-2 rounded-md">
              {profileMsg}
            </p>
          )}
          <div>
            <label htmlFor="settings-name" className="block text-xs font-medium text-gray-700 mb-1">
              Display name
            </label>
            <input
              id="settings-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:border-blue-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Email address</label>
            <input
              type="email"
              readOnly
              disabled
              value={user?.email || ''}
              className="w-full px-3 py-2 text-sm bg-gray-50 text-gray-500 border border-gray-200 rounded-md"
            />
          </div>
        </div>
        <div className="px-4 py-3 bg-gray-50 flex justify-end rounded-b-md">
          <button
            type="submit"
            disabled={profileSaving}
            className="px-3.5 py-1.5 text-sm font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 disabled:opacity-60"
          >
            {profileSaving ? 'Saving...' : 'Save profile'}
          </button>
        </div>
      </form>

      {/* Password */}
      <form
        onSubmit={handleChangePassword}
        className="bg-white border border-gray-200 rounded-md divide-y divide-gray-200"
      >
        <div className="px-4 py-3">
          <h2 className="text-sm font-semibold text-gray-900">Change Password</h2>
        </div>
        <div className="p-4 space-y-4">
          {pwdErr && <ErrorBanner title="Password change failed" message={pwdErr} />}
          {pwdMsg && (
            <p className="text-sm text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-2 rounded-md">
              {pwdMsg}
            </p>
          )}
          <div>
            <label htmlFor="cur-pwd" className="block text-xs font-medium text-gray-700 mb-1">
              Current password
            </label>
            <input
              id="cur-pwd"
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:border-blue-600 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="new-pwd" className="block text-xs font-medium text-gray-700 mb-1">
              New password
            </label>
            <input
              id="new-pwd"
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Minimum 8 characters"
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:border-blue-600 focus:outline-none"
            />
          </div>
        </div>
        <div className="px-4 py-3 bg-gray-50 flex justify-end rounded-b-md">
          <button
            type="submit"
            disabled={pwdSaving}
            className="px-3.5 py-1.5 text-sm font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 disabled:opacity-60"
          >
            {pwdSaving ? 'Updating...' : 'Update password'}
          </button>
        </div>
      </form>

      {/* Live system status */}
      <div className="bg-white border border-gray-200 rounded-md">
        <div className="px-4 py-3 border-b border-gray-200">
          <h2 className="text-sm font-semibold text-gray-900">Application Status</h2>
          <p className="text-xs text-gray-500 mt-0.5">
            Live backend configuration checks. API keys are kept strictly server-side.
          </p>
        </div>
        <dl className="divide-y divide-gray-200 text-sm">
          <div className="px-4 py-3 flex items-center justify-between gap-2">
            <dt className="text-gray-600">MongoDB connection</dt>
            <dd>
              <span
                className={`text-xs font-medium px-2 py-0.5 rounded border ${
                  system?.databaseConnected
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-red-50 text-red-700 border-red-200'
                }`}
              >
                {system ? (system.databaseConnected ? 'Connected' : 'Disconnected') : 'Checking...'}
              </span>
            </dd>
          </div>
          <div className="px-4 py-3 flex items-center justify-between gap-2">
            <dt className="text-gray-600">Gemini API key</dt>
            <dd>
              <span
                className={`text-xs font-medium px-2 py-0.5 rounded border ${
                  system?.geminiConfigured
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-amber-50 text-amber-800 border-amber-200'
                }`}
              >
                {system
                  ? system.geminiConfigured
                    ? 'Configured'
                    : 'Not configured'
                  : 'Checking...'}
              </span>
            </dd>
          </div>
          <div className="px-4 py-3 flex items-center justify-between gap-2">
            <dt className="text-gray-600">Configured model</dt>
            <dd className="text-xs font-mono text-gray-800">{system?.geminiModel || '—'}</dd>
          </div>
          <div className="px-4 py-3 flex items-center justify-between gap-2">
            <dt className="text-gray-600">Max verification retries</dt>
            <dd className="text-xs font-mono text-gray-800">
              {system?.maxVerificationRetries ?? '—'}
            </dd>
          </div>
        </dl>
      </div>
    </div>
  )
}
