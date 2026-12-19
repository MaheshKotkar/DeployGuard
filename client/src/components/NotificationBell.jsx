import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Ban,
  Bell,
  CheckCheck,
  CheckCircle2,
  CircleX,
  ClipboardCheck,
  PlayCircle,
  RotateCcw,
  ShieldAlert
} from "lucide-react";
import { api } from "../services/api";
import { toast } from "sonner";

function formatRelative(dateString) {
  const date = new Date(dateString);
  const diffSec = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (diffSec < 60) return "Just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function getNotificationMeta(item) {
  switch (item.type) {
    case "APPROVAL_REQUEST":
      return { icon: ShieldAlert, tone: "violet" };
    case "APPROVED":
      return { icon: CheckCircle2, tone: "green" };
    case "REJECTED":
      return { icon: CircleX, tone: "red" };
    case "CANCELLED":
      return { icon: Ban, tone: "muted" };
    case "STATUS_UPDATE":
      return { icon: PlayCircle, tone: "violet" };
    case "ROLLED_BACK":
      return { icon: RotateCcw, tone: "amber" };
    case "OUTCOME": {
      const failed = /fail/i.test(item.title || "");
      return { icon: failed ? CircleX : ClipboardCheck, tone: failed ? "red" : "green" };
    }
    default:
      return { icon: Bell, tone: "violet" };
  }
}

export default function NotificationBell() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState("all");
  const containerRef = useRef(null);

  const { data: items = [], isLoading, isError, refetch } = useQuery({
    queryKey: ["notifications"],
    queryFn: () => api.get("/notifications").then((res) => res.data.data || []),
    refetchInterval: 15000,
    staleTime: 5000
  });

  const markRead = useMutation({
    mutationFn: (id) => api.patch(`/notifications/${id}/read`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["notifications"] })
  });

  const markAllRead = useMutation({
    mutationFn: () => api.patch("/notifications/read-all"),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      toast.success("All notifications marked as read");
    },
    onError: () => toast.error("Unable to mark notifications read")
  });

  const unreadCount = useMemo(() => items.filter((n) => !n.read).length, [items]);
  const visibleItems = useMemo(
    () => (tab === "unread" ? items.filter((n) => !n.read) : items),
    [items, tab]
  );

  useEffect(() => {
    if (!open) return;
    refetch();
    const onPointerDown = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, refetch]);

  const handleSelect = (item) => {
    if (!item.read) markRead.mutate(item._id);
    if (item.deployment) {
      setOpen(false);
      navigate(`/deployments/${item.deployment}`);
    }
  };

  return (
    <div className="notification-wrap" ref={containerRef}>
      <button
        type="button"
        className={`icon-button notification-trigger ${open ? "active" : ""}`}
        aria-label={unreadCount > 0 ? `Notifications (${unreadCount} unread)` : "Notifications"}
        aria-expanded={open}
        aria-haspopup="menu"
        title="Notifications"
        onClick={() => setOpen((prev) => !prev)}
      >
        <Bell size={17} />
        {unreadCount > 0 && (
          <span className="notification-badge" aria-hidden="true">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="notification-popover card" role="menu" aria-label="Notifications">
          <div className="notification-head">
            <div className="notification-title">
              <b>Notifications</b>
              {unreadCount > 0 && <span className="notification-pill">{unreadCount} new</span>}
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                className="notification-mark-all"
                onClick={() => markAllRead.mutate()}
                disabled={markAllRead.isPending}
              >
                <CheckCheck size={13} />
                <span>Mark all read</span>
              </button>
            )}
          </div>

          <div className="notification-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={tab === "all"}
              className={tab === "all" ? "active" : ""}
              onClick={() => setTab("all")}
            >
              All ({items.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "unread"}
              className={tab === "unread" ? "active" : ""}
              onClick={() => setTab("unread")}
            >
              Unread ({unreadCount})
            </button>
          </div>

          <div className="notification-list">
            {isLoading ? (
              <div className="notification-empty">Loading notifications...</div>
            ) : isError ? (
              <div className="notification-empty">Unable to load notifications.</div>
            ) : visibleItems.length === 0 ? (
              <div className="notification-empty">
                <Bell size={22} />
                <b>{tab === "unread" ? "You're all caught up" : "No notifications yet"}</b>
                <span>{tab === "unread" ? "No unread deployment updates right now." : "Updates for approvals, decisions, and outcomes will appear here."}</span>
              </div>
            ) : (
              visibleItems.map((item) => {
                const { icon: Icon, tone } = getNotificationMeta(item);
                return (
                  <button
                    key={item._id}
                    type="button"
                    role="menuitem"
                    className={`notification-item ${item.read ? "read" : "unread"}`}
                    onClick={() => handleSelect(item)}
                  >
                    <span className={`notification-icon ${tone}`}>
                      <Icon size={15} />
                    </span>
                    <span className="notification-copy">
                      <span className="notification-row-top">
                        <b>{item.title}</b>
                        <time dateTime={item.createdAt}>{formatRelative(item.createdAt)}</time>
                      </span>
                      <span className="notification-message">{item.message}</span>
                    </span>
                    {!item.read && <span className="notification-unread-dot" aria-label="Unread" />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
