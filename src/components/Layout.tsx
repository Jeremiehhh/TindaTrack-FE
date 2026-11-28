import { NavLink, Outlet } from 'react-router'
import type { Role } from '../api/types'
import { useAuth } from '../auth/auth-context'
import { Icon, type IconName } from './Icon'

interface NavItem {
  to: string
  label: string
  icon: IconName
  /** Only these roles see the link (all roles when not set). */
  roles?: Role[]
}

const sections: { title: string; items: NavItem[] }[] = [
  {
    title: 'Overview',
    items: [
      { to: '/', label: 'Dashboard', icon: 'dashboard' },
      { to: '/pos', label: 'New sale', icon: 'cart' },
    ],
  },
  {
    title: 'Store',
    items: [
      { to: '/products', label: 'Products', icon: 'box' },
      { to: '/customers', label: 'Customers', icon: 'users' },
      { to: '/sales', label: 'Sales', icon: 'receipt' },
      { to: '/utang', label: 'Utang', icon: 'wallet' },
    ],
  },
  {
    title: 'Owner',
    items: [
      { to: '/reports', label: 'Reports', icon: 'chart', roles: ['Owner'] },
      { to: '/users', label: 'Users', icon: 'userCog', roles: ['Owner'] },
    ],
  },
]

/** App shell: sidebar navigation on the left, page content on the right. */
export default function Layout() {
  const { user, logout } = useAuth()
  const initials = (user?.fullName ?? '?')
    .split(' ')
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <img src="/favicon.svg" alt="" width={34} height={34} />
          <div>
            <strong>TindaTrack</strong>
            <span>Sari-Sari Store</span>
          </div>
        </div>

        <nav className="sidebar-nav">
          {sections.map((section) => {
            const items = section.items.filter(
              (item) => !item.roles || (user && item.roles.includes(user.role)),
            )
            if (items.length === 0) return null
            return (
              <div key={section.title} className="nav-section">
                <span className="nav-title">{section.title}</span>
                {items.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/'}
                    className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
                  >
                    <Icon name={item.icon} />
                    <span>{item.label}</span>
                  </NavLink>
                ))}
              </div>
            )
          })}
        </nav>

        <div className="sidebar-user">
          <div className="avatar">{initials}</div>
          <div className="sidebar-user-info">
            <strong>{user?.fullName}</strong>
            <span>{user?.role}</span>
          </div>
          <button
            className="btn btn-ghost btn-icon sidebar-logout"
            onClick={logout}
            title="Log out"
            aria-label="Log out"
          >
            <Icon name="logout" />
          </button>
        </div>
      </aside>

      <main className="content">
        <Outlet />
      </main>
    </div>
  )
}
