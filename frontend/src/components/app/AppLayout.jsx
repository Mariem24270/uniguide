import { AnimatePresence, motion } from 'framer-motion'
import { Bell, ChevronRight, ChevronsUpDown, Lock, LogOut, Menu, PanelLeft, Smartphone, UserRound, X } from 'lucide-react'
import { Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import { useEnrollmentWatch } from '../../hooks/useEnrollmentWatch'
import { useAuth } from '../../auth/useAuth'
import { notificationsLink, spaces } from '../../data/spaces'
import { useApi } from '../../hooks/useApi'
import { apiFetch } from '../../lib/api'
import { classLink, classTheme } from '../../lib/classTheme'
import { promptInstall, useInstallMode } from '../../lib/install'
import { easeOutExpo } from '../../lib/motion'
import AppleInstallDialog from './AppleInstallDialog'
import Avatar from './Avatar'
import NotificationRow from './NotificationRow'
import LogoutDialog from './LogoutDialog'
import { PageSkeleton } from './ui'

const roleLabels = {
  student: 'Étudiant',
  teacher: 'Enseignant',
  admin: 'Administrateur',
  superadmin: 'Super-administrateur',
}

/**
 * Nombre de notifications non lues : rafraîchi à chaque navigation, toutes les 20 s
 * tant que l'onglet est visible, et dès que l'utilisateur revient sur l'onglet.
 */
function useUnreadCount(enabled) {
  const location = useLocation()
  const [count, setCount] = useState(0)

  const refresh = useCallback(() => {
    if (!enabled) return
    apiFetch('/notifications/?unread=1')
      .then((data) => setCount(data.unread))
      .catch(() => {})
  }, [enabled])

  useEffect(() => {
    refresh()
    const id = setInterval(() => document.visibilityState === 'visible' && refresh(), 20_000)
    const onFocus = () => refresh()
    window.addEventListener('focus', onFocus)
    return () => {
      clearInterval(id)
      window.removeEventListener('focus', onFocus)
    }
  }, [refresh, location.pathname])

  return [count, refresh]
}

/** Cloche de l'en-tête : panneau des dernières notifications, sans quitter la page. */
function NotificationBell({ to, unread, refreshUnread }) {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState(null)
  const [failed, setFailed] = useState(false)
  const ref = useDismiss(open, setOpen)

  const load = useCallback(() => {
    setFailed(false)
    apiFetch('/notifications/')
      .then((data) => setItems(data.results.slice(0, 8)))
      .catch(() => setFailed(true))
  }, [])

  const toggle = () => {
    if (!open) load()
    setOpen((o) => !o)
  }

  const openItem = async (n) => {
    setOpen(false)
    if (!n.is_read) {
      setItems((list) => list?.map((x) => (x.id === n.id ? { ...x, is_read: true } : x)))
      await apiFetch(`/notifications/${n.id}/`, { method: 'PATCH', body: { is_read: true } }).catch(() => {})
      refreshUnread()
    }
    if (n.link) navigate(n.link)
  }

  const readAll = async () => {
    await apiFetch('/notifications/read-all/', { method: 'POST' }).catch(() => {})
    setItems((list) => list?.map((x) => ({ ...x, is_read: true })))
    refreshUnread()
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={unread ? `Notifications : ${unread} non lue${unread > 1 ? 's' : ''}` : 'Notifications'}
        className="icon-btn relative"
      >
        <Bell className="size-4" strokeWidth={1.8} />
        {unread > 0 && (
          <span className="tabular absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-danger px-1 text-[10px] font-semibold leading-none text-white ring-2 ring-white">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            role="dialog"
            aria-label="Notifications récentes"
            initial={{ opacity: 0, y: -4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.14 }}
            className="absolute right-0 top-full z-50 mt-2 w-[min(24rem,calc(100vw-2rem))] origin-top-right overflow-hidden rounded-xl bg-white shadow-pop ring-1 ring-line"
          >
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <p className="text-[13.5px] font-medium text-ink">
                Notifications
                {unread > 0 && <span className="tabular ml-1.5 text-muted">· {unread} non lue{unread > 1 ? 's' : ''}</span>}
              </p>
              {unread > 0 && (
                <button type="button" onClick={readAll} className="text-[12.5px] text-brand hover:underline">
                  Tout marquer comme lu
                </button>
              )}
            </div>
            <div className="max-h-[26rem] divide-y divide-line overflow-y-auto">
              {failed ? (
                <p className="px-4 py-8 text-center text-[13px] text-muted">
                  Impossible de charger les notifications.{' '}
                  <button type="button" onClick={load} className="text-brand hover:underline">Réessayer</button>
                </p>
              ) : items == null ? (
                <div className="space-y-3 p-4">
                  {[0, 1, 2].map((i) => <div key={i} className="shimmer h-12 rounded-lg" />)}
                </div>
              ) : items.length === 0 ? (
                <p className="px-4 py-10 text-center text-[13px] text-muted">Aucune notification pour l’instant.</p>
              ) : (
                items.map((n) => <NotificationRow key={n.id} n={n} onOpen={openItem} compact />)
              )}
            </div>
            <Link
              to={to}
              onClick={() => setOpen(false)}
              className="block border-t border-line px-4 py-2.5 text-center text-[13px] font-medium text-ink hover:bg-canvas"
            >
              Voir toutes les notifications
            </Link>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

/** Ferme un menu au clic extérieur ou sur Échap. */
function useDismiss(open, setOpen) {
  const ref = useRef(null)
  useEffect(() => {
    if (!open) return
    const close = (e) => !ref.current?.contains(e.target) && setOpen(false)
    const onKey = (e) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', close)
    window.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', close)
      window.removeEventListener('keydown', onKey)
    }
  }, [open, setOpen])
  return ref
}

/* ---------------------------------------------------------------- Barre latérale */

const rowBase = 'group relative flex h-8 items-center gap-2.5 rounded-md px-2 text-[13px] transition-colors'

function NavItem({ item, collapsed, onNavigate, badge = 0, locked = false }) {
  const { label, to, icon: Icon, ready, end } = item
  if (ready && locked) {
    return (
      <span
        aria-disabled="true"
        title={`${label} — disponible dès que ton inscription sera validée`}
        className={`${rowBase} cursor-not-allowed text-subtle/80 ${collapsed ? 'justify-center' : ''}`}
      >
        <Icon className="size-4 shrink-0" strokeWidth={1.8} />
        {!collapsed && (
          <>
            <span className="truncate">{label}</span>
            <Lock className="ml-auto size-3.5 text-subtle" aria-label="Verrouillé" />
          </>
        )}
      </span>
    )
  }
  if (!ready) {
    return (
      <span
        aria-disabled="true"
        title={collapsed ? `${label} — bientôt` : undefined}
        className={`${rowBase} cursor-not-allowed text-subtle/80 ${collapsed ? 'justify-center' : ''}`}
      >
        <Icon className="size-4 shrink-0" strokeWidth={1.8} />
        {!collapsed && (
          <>
            <span className="truncate">{label}</span>
            <span className="ml-auto text-[10.5px] font-medium text-subtle">Bientôt</span>
          </>
        )}
      </span>
    )
  }
  return (
    <NavLink
      to={to}
      end={end}
      onClick={onNavigate}
      title={collapsed ? label : undefined}
      aria-label={collapsed ? label : undefined}
      className={({ isActive }) =>
        `${rowBase} ${collapsed ? 'justify-center' : ''} ${
          isActive ? 'bg-white font-medium text-ink shadow-xs ring-1 ring-line' : 'text-muted hover:bg-ink/[0.045] hover:text-ink'
        }`
      }
    >
      {({ isActive }) => (
        <>
          <span className="relative">
            <Icon className={`size-4 shrink-0 ${isActive ? 'text-sage-600' : ''}`} strokeWidth={isActive ? 2.1 : 1.8} />
            {collapsed && badge > 0 && <span className="absolute -right-1 -top-1 size-2 rounded-full bg-danger ring-2 ring-canvas" />}
          </span>
          {!collapsed && <span className="truncate">{label}</span>}
          {!collapsed && badge > 0 && (
            <span className="tabular ml-auto grid h-[18px] min-w-[18px] place-items-center rounded-full bg-danger px-1 text-[10.5px] font-medium text-white">
              {badge > 99 ? '99+' : badge}
            </span>
          )}
        </>
      )}
    </NavLink>
  )
}

function ClassItem({ cls, collapsed, onNavigate }) {
  const theme = classTheme(cls.id)
  return (
    <NavLink
      to={classLink(cls.role, cls.id)}
      onClick={onNavigate}
      title={collapsed ? cls.name : `${cls.name} · ${cls.semester}`}
      className={({ isActive }) =>
        `${rowBase} ${collapsed ? 'justify-center' : ''} ${
          isActive ? 'bg-white font-medium text-ink shadow-xs ring-1 ring-line' : 'text-muted hover:bg-ink/[0.045] hover:text-ink'
        }`
      }
    >
      <span
        aria-hidden="true"
        className="grid size-4 shrink-0 place-items-center rounded-[4px] text-[9.5px] font-semibold text-white"
        style={{ backgroundColor: theme.base }}
      >
        {cls.name.trim()[0]?.toUpperCase()}
      </span>
      {!collapsed && <span className="truncate">{cls.name}</span>}
      {!collapsed && <span className="ml-auto shrink-0 text-[11px] text-subtle">{cls.semester}</span>}
    </NavLink>
  )
}

function Section({ title, collapsed, children }) {
  return (
    <div className="mt-5 first:mt-0">
      {collapsed ? (
        <div className="mx-2 mb-2 h-px bg-line" />
      ) : (
        title && <p className="mb-1 px-2 text-[11px] font-medium text-subtle">{title}</p>
      )}
      <ul className="space-y-px">{children}</ul>
    </div>
  )
}

function Brand({ config, user, collapsed }) {
  return (
    <Link to={config.home} className={`flex items-center gap-2.5 rounded-md p-1.5 hover:bg-ink/[0.045] ${collapsed ? 'justify-center' : ''}`}>
      <span className="relative grid size-7 shrink-0 place-items-center rounded-md bg-brand text-[13px] font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.15)]">
        U<span className="absolute -right-0.5 -top-0.5 size-2 rounded-full bg-sun ring-2 ring-canvas" />
      </span>
      {!collapsed && (
        <span className="min-w-0 leading-tight">
          <span className="block text-[13.5px] font-semibold tracking-tight text-ink">UniGuide</span>
          <span className="block truncate text-[11.5px] text-subtle">{user.institution?.name ?? config.label}</span>
        </span>
      )}
    </Link>
  )
}

function UserMenu({ user, config, collapsed, onLogout }) {
  const [open, setOpen] = useState(false)
  const ref = useDismiss(open, setOpen)
  const name = [user.first_name, user.last_name].filter(Boolean).join(' ') || user.email
  const installMode = useInstallMode()
  const [appleHelp, setAppleHelp] = useState(false)
  return (
    <div ref={ref} className="relative">
      <AppleInstallDialog open={appleHelp} onClose={() => setAppleHelp(false)} />
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Mon compte"
        className={`flex w-full items-center gap-2.5 rounded-md p-1.5 text-left transition-colors hover:bg-ink/[0.045] ${collapsed ? 'justify-center' : ''}`}
      >
        <Avatar user={user} size="xs" />
        {!collapsed && (
          <>
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block truncate text-[13px] font-medium text-ink">{name}</span>
              <span className="block truncate text-[11.5px] text-subtle">{roleLabels[user.role] ?? config.label}</span>
            </span>
            <ChevronsUpDown className="size-3.5 shrink-0 text-subtle" />
          </>
        )}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            initial={{ opacity: 0, y: 4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.98 }}
            transition={{ duration: 0.14 }}
            className="absolute bottom-full left-0 z-50 mb-2 w-60 origin-bottom-left rounded-lg bg-white p-1 shadow-pop ring-1 ring-line"
          >
            <div className="px-2.5 pb-2 pt-1.5">
              <p className="truncate text-[13px] font-medium">{name}</p>
              <p className="truncate text-[12px] text-subtle">{user.email}</p>
            </div>
            <div className="my-1 h-px bg-line" />
            <Link
              role="menuitem"
              to={config.account.at(-1).to}
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[13px] hover:bg-ink/5"
            >
              <UserRound className="size-3.5 text-muted" /> Mon profil
            </Link>
            {installMode && (
              <button
                role="menuitem"
                type="button"
                onClick={() => {
                  setOpen(false)
                  if (installMode === 'prompt') promptInstall()
                  else setAppleHelp(true)
                }}
                className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-left text-[13px] hover:bg-ink/5"
              >
                <Smartphone className="size-3.5 text-muted" /> Installer l’application
              </button>
            )}
            <button
              role="menuitem"
              type="button"
              onClick={() => {
                setOpen(false)
                onLogout()
              }}
              className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-left text-[13px] text-danger hover:bg-rose"
            >
              <LogOut className="size-3.5" /> Se déconnecter
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

/** Liens toujours ouverts à un étudiant dont l'inscription n'est pas encore validée. */
const openWhileLocked = ['/etudiant', '/etudiant/notifications', '/etudiant/profil']

function Sidebar({ config, user, classes, unread, collapsed = false, onNavigate, onLogout }) {
  const notif = notificationsLink(config)
  const pending = user.role === 'student' && !user.student?.is_enrolled
  const isLocked = (item) => pending && !openWhileLocked.includes(item.to)
  return (
    <div className="flex h-full flex-col">
      <div className="px-2 pt-2">
        <Brand config={config} user={user} collapsed={collapsed} />
      </div>
      <nav aria-label={config.label} className="mt-4 flex-1 overflow-y-auto overflow-x-hidden px-2 pb-4">
        <Section collapsed={collapsed}>
          {config.nav.map((item) => (
            <li key={item.to}>
              <NavItem item={item} collapsed={collapsed} onNavigate={onNavigate} locked={isLocked(item)} />
            </li>
          ))}
        </Section>

        {pending && !collapsed && (
          <p className="mx-2 mt-3 flex items-start gap-2 rounded-md bg-honey/45 px-2.5 py-2 text-[12px] leading-snug text-ink">
            <Lock className="mt-0.5 size-3.5 shrink-0 text-honey-600" />
            Ton espace s’ouvrira dès que ton établissement aura validé ton inscription.
          </p>
        )}

        {config.classes && classes?.length > 0 && (
          <Section title={user.role === 'teacher' ? 'Mes classes' : 'Mes matières'} collapsed={collapsed}>
            {classes.map((c) => (
              <li key={c.id}>
                <ClassItem cls={c} collapsed={collapsed} onNavigate={onNavigate} />
              </li>
            ))}
          </Section>
        )}

        {config.tools && (
          <Section title={config.tools.title} collapsed={collapsed}>
            {config.tools.items.map((item) => (
              <li key={item.to}>
                <NavItem item={item} collapsed={collapsed} onNavigate={onNavigate} locked={isLocked(item)} />
              </li>
            ))}
          </Section>
        )}

        <Section title="Compte" collapsed={collapsed}>
          {config.account.map((item) => (
            <li key={item.to}>
              <NavItem item={item} collapsed={collapsed} onNavigate={onNavigate} badge={item.to === notif ? unread : 0} />
            </li>
          ))}
        </Section>
      </nav>
      <div className="border-t border-line p-2">
        <UserMenu user={user} config={config} collapsed={collapsed} onLogout={onLogout} />
      </div>
    </div>
  )
}

/* ---------------------------------------------------------------- Fil d'Ariane */

function useCrumb(config, classes) {
  const { pathname } = useLocation()
  const match = pathname.match(/\/classes\/(\d+)/)
  if (match) {
    const cls = classes?.find((c) => String(c.id) === match[1])
    return { section: 'Mes classes', page: cls?.name ?? 'Classe' }
  }
  const items = [...config.nav, ...(config.tools?.items ?? []), ...config.account]
  const best = items
    .filter((i) => (i.end ? pathname === i.to : pathname === i.to || pathname.startsWith(`${i.to}/`)))
    .sort((a, b) => b.to.length - a.to.length)[0]
  return { section: config.label, page: best?.label }
}

/* ---------------------------------------------------------------- Mise en page */

/** Coquille des espaces connectés : barre latérale sur fond papier + panneau de travail. */
export default function AppLayout({ space = 'student' }) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const config = spaces[space]
  const notif = notificationsLink(config)
  const [unread, refreshUnread] = useUnreadCount(Boolean(notif))
  const enrolled = useEnrollmentWatch()
  // La liste des classes est rechargée dès que l'inscription est validée.
  const classes = useApi(config.classes ? `/classes/${space === 'student' && enrolled ? '?inscrit=1' : ''}` : null)
  const classList = classes.data?.classes
  const [drawer, setDrawer] = useState(false)
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('uniguide.sidebar') === 'collapsed')
  const [confirmLogout, setConfirmLogout] = useState(false)
  const crumb = useCrumb(config, classList)

  const toggleSidebar = () => {
    if (window.matchMedia('(min-width: 1024px)').matches) {
      setCollapsed((c) => {
        localStorage.setItem('uniguide.sidebar', c ? 'open' : 'collapsed')
        return !c
      })
    } else {
      setDrawer(true)
    }
  }

  // Raccourci clavier « [ » pour replier la barre latérale (hors champs de saisie).
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== '[' || e.metaKey || e.ctrlKey || e.altKey) return
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) || document.activeElement?.isContentEditable) return
      setCollapsed((c) => {
        localStorage.setItem('uniguide.sidebar', c ? 'open' : 'collapsed')
        return !c
      })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const askLogout = () => {
    setDrawer(false)
    setConfirmLogout(true)
  }
  const closeLogout = useCallback(() => setConfirmLogout(false), [])
  const doLogout = () => {
    setConfirmLogout(false)
    logout()
    navigate('/', { replace: true })
  }

  return (
    <div className="app min-h-svh bg-canvas lg:flex">
      {/* Barre latérale (ordinateur) */}
      <aside
        className={`sticky top-0 hidden h-svh shrink-0 transition-[width] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] lg:block ${
          collapsed ? 'w-[60px]' : 'w-64'
        }`}
      >
        <Sidebar config={config} user={user} classes={classList} unread={unread} collapsed={collapsed} onLogout={askLogout} />
      </aside>

      {/* Panneau de travail */}
      <div className="min-w-0 flex-1 lg:py-2 lg:pr-2">
        <div
          id="app-scroll"
          className="relative flex min-h-svh flex-col bg-white lg:h-[calc(100svh-1rem)] lg:min-h-0 lg:overflow-y-auto lg:rounded-xl lg:shadow-xs lg:ring-1 lg:ring-line"
        >
          <header className="sticky top-0 z-30 flex h-12 shrink-0 items-center gap-2 border-b border-line bg-white px-3 sm:px-4">
            <button
              type="button"
              onClick={toggleSidebar}
              aria-label={collapsed ? 'Déplier la barre latérale' : 'Replier la barre latérale'}
              title="Barre latérale  [ "
              className="icon-btn"
            >
              <PanelLeft className="hidden size-4 lg:block" strokeWidth={1.8} />
              <Menu className="size-4 lg:hidden" strokeWidth={1.8} />
            </button>
            <div className="h-4 w-px bg-line" aria-hidden="true" />
            <nav aria-label="Fil d’Ariane" className="flex min-w-0 items-center gap-1.5 pl-1 text-[13px]">
              <Link to={config.home} className="hidden truncate text-muted hover:text-ink sm:block">
                {crumb.section}
              </Link>
              {crumb.page && (
                <>
                  <ChevronRight className="hidden size-3.5 shrink-0 text-subtle sm:block" />
                  <span className="truncate font-medium text-ink">{crumb.page}</span>
                </>
              )}
            </nav>
            <div className="ml-auto flex items-center gap-1">
              {notif && <NotificationBell to={notif} unread={unread} refreshUnread={refreshUnread} />}
              <Link to={config.account.at(-1).to} aria-label="Mon profil" className="rounded-full p-1 lg:hidden">
                <Avatar user={user} size="xs" />
              </Link>
            </div>
          </header>

          <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-7">
            <Suspense fallback={<PageSkeleton />}>
              <motion.div
                key={location.pathname}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, ease: easeOutExpo }}
              >
                <Outlet context={{ refreshUnread, classes }} />
              </motion.div>
            </Suspense>
          </main>
        </div>
      </div>

      {/* Tiroir mobile et tablette */}
      <AnimatePresence>
        {drawer && (
          <motion.div className="fixed inset-0 z-50 lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <button type="button" aria-label="Fermer le menu" className="absolute inset-0 bg-[#0c1611]/40" onClick={() => setDrawer(false)} />
            <motion.div
              className="absolute inset-y-0 left-0 w-72 max-w-[85vw] bg-canvas shadow-2xl"
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.3, ease: easeOutExpo }}
            >
              <button type="button" onClick={() => setDrawer(false)} aria-label="Fermer le menu" className="icon-btn absolute right-2 top-2.5 z-10">
                <X className="size-4" />
              </button>
              <Sidebar config={config} user={user} classes={classList} unread={unread} onNavigate={() => setDrawer(false)} onLogout={askLogout} />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <LogoutDialog open={confirmLogout} onClose={closeLogout} onConfirm={doLogout} />
    </div>
  )
}
