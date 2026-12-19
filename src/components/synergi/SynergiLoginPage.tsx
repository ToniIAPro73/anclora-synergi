'use client'

import { useEffect, useState, type FormEvent } from 'react'
import Link from 'next/link'
import { ArrowLeft, KeyRound, Mail, ShieldCheck } from 'lucide-react'
import { SynergiBrandMark } from '@/components/synergi/SynergiBrandMark'
import { SynergiUiToggles } from '@/components/synergi/SynergiUiToggles'
import { useI18n } from '@/lib/i18n'

export function SynergiLoginPage({
  prefillEmail = '',
}: {
  prefillEmail?: string
}) {
  const { language, t } = useI18n()
  const en = language === 'en'
  const [form, setForm] = useState({ email: prefillEmail, secret: '', remember: true })
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [identityEnabled, setIdentityEnabled] = useState(false)
  const [identityErr, setIdentityErr] = useState('')
  const [flagOpen, setFlagOpen] = useState(false)
  const [showLegacy, setShowLegacy] = useState(false)

  useEffect(() => {
    const err = new URLSearchParams(window.location.search).get('identity_error') || ''
    if (err) {
      setIdentityErr(err)
      setFlagOpen(true)
    }
    fetch('/api/auth/anclora-identity/status')
      .then((r) => r.json())
      .then((d) => setIdentityEnabled(Boolean(d?.enabled)))
      .catch(() => {})
  }, [])

  const identityMessage =
    identityErr === 'membership_required'
      ? en
        ? 'This Anclora Identity session has no Synergi access yet. Switch account or request partner admission.'
        : 'Esta sesión de Anclora Identity aún no tiene acceso a Synergi. Cambia de cuenta o solicita admisión.'
      : identityErr
        ? en
          ? 'Could not complete Anclora Identity sign-in.'
          : 'No se pudo completar el acceso con Anclora Identity.'
        : ''

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitting(true)
    setError(null)
    setNotice(null)
    try {
      const response = await fetch('/api/partner/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: form.email, secret: form.secret, remember: form.remember }),
      })
      const body = (await response.json().catch(() => null)) as { error?: string; status?: string; next_url?: string } | null
      if (!response.ok) throw new Error(body?.error || t('loginError'))
      setNotice(body?.status === 'invited' ? t('loginNoticeInvited') : t('loginNoticeActive'))
      window.location.assign(body?.next_url || '/workspace')
    } catch (err) {
      setError(err instanceof Error ? err.message : t('loginError'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="synergi-auth-shell">
      <div className="synergi-auth-top">
        <Link href="/" className="inline-flex items-center gap-2 text-xs opacity-80 hover:opacity-100">
          <ArrowLeft className="h-4 w-4" />
          <span>{en ? 'Back to site' : 'Volver al sitio'}</span>
        </Link>
        <SynergiUiToggles />
      </div>

      <section className="synergi-auth-card">
        <header className="synergi-auth-header">
          <SynergiBrandMark size={50} />
          <div className="synergi-auth-divider" />
          <p className="text-sm font-bold tracking-tight">Anclora Synergi</p>
          <span className="text-xs opacity-70">{en ? 'Partner Portal' : 'Portal de Partners'}</span>
        </header>

        {identityEnabled && (
          <div className="flex flex-col gap-2">
            <div className="ac-status-flag-anchor">
              <a
                href={`/api/auth/anclora-identity/login${identityErr ? '?prompt=login' : ''}`}
                data-testid="anclora-identity-login-link"
                className="synergi-auth-cta"
              >
                <ShieldCheck className="h-4 w-4" />
                <span>{en ? 'Continue with Anclora Identity' : 'Continuar con Anclora Identity'}</span>
              </a>
              {identityMessage && (
                <div className="ac-status-flag">
                  <button
                    type="button"
                    className="ac-status-flag__trigger"
                    aria-label={en ? 'Anclora Identity notice' : 'Aviso de Anclora Identity'}
                    aria-expanded={flagOpen}
                    onClick={() => setFlagOpen((v) => !v)}
                  >
                    !
                  </button>
                  {flagOpen && (
                    <div role="status" className="ac-status-flag__bubble">
                      {identityMessage}
                    </div>
                  )}
                </div>
              )}
            </div>
            <a
              href="/api/auth/anclora-identity/login?prompt=login"
              data-testid="anclora-identity-switch-link"
              className="synergi-auth-switch"
            >
              {en ? 'Switch Anclora Identity account' : 'Cambiar cuenta de Anclora Identity'}
            </a>
            <a
              href="https://anclora-identity.anclora.com/password/recover?client_id=synergi"
              data-testid="anclora-identity-recover-link"
              className="synergi-auth-switch"
            >
              {en ? 'Recover your Anclora Identity password' : 'Recuperar contraseña de Anclora Identity'}
            </a>
          </div>
        )}

        {(!identityEnabled || showLegacy) && (
          <form onSubmit={handleSubmit} className="flex flex-col gap-2.5 pt-1">
            <label className="text-xs opacity-80">
              <span className="mb-1 inline-flex items-center gap-1.5">
                <Mail className="h-3.5 w-3.5" />
                {t('loginEmail')}
              </span>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
                className="w-full rounded-lg border border-white/15 bg-black/20 px-3 py-2 text-sm outline-none"
              />
            </label>
            <label className="text-xs opacity-80">
              <span className="mb-1 inline-flex items-center gap-1.5">
                <KeyRound className="h-3.5 w-3.5" />
                {t('loginSecret')}
              </span>
              <input
                type="password"
                required
                value={form.secret}
                onChange={(e) => setForm((prev) => ({ ...prev, secret: e.target.value }))}
                className="w-full rounded-lg border border-white/15 bg-black/20 px-3 py-2 text-sm outline-none"
              />
            </label>
            {error && <p role="alert" className="text-xs text-red-400">{error}</p>}
            {notice && <p role="status" className="text-xs text-emerald-400">{notice}</p>}
            <button type="submit" disabled={submitting} className="synergi-auth-cta border-0 cursor-pointer">
              {submitting ? t('loginSubmitting') : t('loginSubmit')}
            </button>
          </form>
        )}

        {identityEnabled && (
          <button
            type="button"
            onClick={() => setShowLegacy((v) => !v)}
            className="text-[11px] opacity-65 hover:opacity-100 underline bg-transparent border-0 cursor-pointer"
          >
            {showLegacy
              ? (en ? 'Hide legacy partner login' : 'Ocultar acceso con clave anterior')
              : (en ? 'Legacy partner credentials' : 'Acceso con clave de partner anterior')}
          </button>
        )}

        <p className="text-center text-xs opacity-75 pt-1">
          {en ? 'Need partner access? ' : '¿Necesitas acceso como partner? '}
          <Link href="/#partner-admission" className="underline font-semibold">
            {en ? 'Request admission' : 'Solicitar acceso'}
          </Link>
        </p>
      </section>
    </main>
  )
}
