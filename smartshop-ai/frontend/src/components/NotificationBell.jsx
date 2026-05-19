import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { IconBell, IconTag, IconSparkle, IconClock } from './Icons.jsx';
import { useNotifications } from './NotificationContext.jsx';

const ICONS = {
  tag: IconTag,
  sparkle: IconSparkle,
  clock: IconClock,
};

function timeAgo(iso) {
  if (!iso) return '';
  const ms = Date.now() - new Date(iso).getTime();
  const min = Math.round(ms / 60000);
  if (min < 1) return 'ora';
  if (min < 60) return `${min} min fa`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} h fa`;
  const d = Math.round(h / 24);
  return `${d} g fa`;
}

export default function NotificationBell() {
  const navigate = useNavigate();
  const { notifications, unread, open, setOpen, markRead, markAllRead, pulses } = useNotifications();
  const wrapRef = useRef(null);

  // Chiusura al click fuori
  useEffect(() => {
    if (!open) return;
    const onDown = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open, setOpen]);

  const handleNotificationClick = (n) => {
    markRead([n.id]);
    setOpen(false);
    if (n.cta_link) navigate(n.cta_link);
  };

  // Trigger di animazione (shake) sulla campanella quando arriva un pulse
  const bellPulse = pulses?.bell || 0;

  return (
    <div className="notification-wrap" ref={wrapRef}>
      <button
        className={`icon-btn notification-bell ${bellPulse ? 'bell-pulse' : ''} ${unread > 0 ? 'has-unread' : ''}`}
        aria-label="Notifiche"
        onClick={() => setOpen(o => !o)}
        key={bellPulse}
      >
        <IconBell />
        {unread > 0 && (
          <span className="notification-badge">{unread > 9 ? '9+' : unread}</span>
        )}
      </button>

      {open && (
        <div className="notification-panel" role="dialog" aria-label="Centro notifiche">
          <div className="notification-panel-head">
            <span className="eyebrow">Notifiche</span>
            {unread > 0 && (
              <button className="notification-mark-all" onClick={markAllRead}>
                Segna tutte come lette
              </button>
            )}
          </div>

          {notifications.length === 0 ? (
            <div className="notification-empty">
              <IconSparkle width={20} height={20} />
              <p>Nessuna notifica al momento.</p>
              <small>Ti avviseremo qui appena ci saranno sconti o aggiornamenti sui tuoi profumi.</small>
            </div>
          ) : (
            <ul className="notification-list">
              {notifications.map(n => {
                const Icon = ICONS[n.icon] || IconSparkle;
                return (
                  <li
                    key={n.id}
                    className={`notification-item ${n.read ? '' : 'unread'} ${n.urgent ? 'urgent' : ''}`}
                    onClick={() => handleNotificationClick(n)}
                  >
                    <span className={`notification-icon type-${n.type}`}>
                      <Icon width={16} height={16} />
                    </span>
                    <div className="notification-body">
                      <div className="notification-title-row">
                        <strong className="notification-title">{n.title}</strong>
                        {!n.read && <span className="notification-dot" />}
                      </div>
                      <p className="notification-message">{n.message}</p>
                      <div className="notification-foot">
                        <span className="notification-time">{timeAgo(n.created_at)}</span>
                        {n.cta_label && (
                          <span className="notification-cta">{n.cta_label} →</span>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
